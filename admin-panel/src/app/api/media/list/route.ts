import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getMedia } from "@/lib/data";
import { mediaUrl } from "@/lib/media";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const sp = new URL(request.url).searchParams;
  const { items, total } = await getMedia({ q: sp.get("q") ?? undefined, kind: sp.get("kind") ?? undefined, page: Number(sp.get("page") ?? 1) || 1, limit: 24 });
  return NextResponse.json({ total, items: items.map((a) => ({ ...a, url: mediaUrl(a.path) })) });
}
