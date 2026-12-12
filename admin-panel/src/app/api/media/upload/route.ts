import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PermissionError, requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { mediaUrl } from "@/lib/media";

export const runtime = "nodejs";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024;

function detect(buf: Uint8Array): string | null {
  const b = buf;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const s = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (s(0, 4) === "RIFF" && s(8, 12) === "WEBP") return "image/webp";
  if (s(0, 3) === "GIF") return "image/gif";
  if (s(4, 8) === "ftyp") return s(8, 12).startsWith("avif") ? "image/avif" : s(8, 12) === "qt  " ? "video/quicktime" : "video/mp4";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  return null;
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("content:write");
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file uploaded." }, { status: 400 });

    // Trust the file's real signature, not the client-supplied mime type.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = detect(bytes);
    if (!mime || (!IMAGE_TYPES.has(mime) && !VIDEO_TYPES.has(mime))) {
      return NextResponse.json({ error: "Unsupported file. Use JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV." }, { status: 415 });
    }
    const kind = VIDEO_TYPES.has(mime) ? "video" : "image";
    if (bytes.byteLength > (kind === "video" ? MAX_VIDEO : MAX_IMAGE)) {
      return NextResponse.json({ error: `File too large (max ${kind === "video" ? 50 : 10} MB).` }, { status: 413 });
    }

    const folder = String(form.get("folder") ?? "general").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "general";
    const base = file.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
    const ext = mime === "image/jpeg" ? "jpg" : mime === "video/quicktime" ? "mov" : mime.split("/")[1];
    const path = `${folder}/${randomUUID().slice(0, 8)}-${base}.${ext}`;

    const db = adminClient();
    const { error } = await db.storage.from("media").upload(path, bytes, { contentType: mime, cacheControl: "31536000", upsert: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const { data: asset, error: dbErr } = await db
      .from("media_assets")
      .insert({ path, name: file.name.slice(0, 200), kind, mime, size_bytes: bytes.byteLength, folder, uploaded_by: session.userId })
      .select("*")
      .single();
    if (dbErr) {
      await db.storage.from("media").remove([path]);
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }
    await audit(session, { action: "upload", entity: "media", entityId: asset.id, summary: `Uploaded ${path}` });
    return NextResponse.json({ asset, path, url: mediaUrl(path), kind });
  } catch (e) {
    if (e instanceof PermissionError) return NextResponse.json({ error: e.message }, { status: 403 });
    console.error(e);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
