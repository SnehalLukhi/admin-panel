"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { fail, guard, ok, type ActionResult } from "@/lib/action";

/** Where a storage path is referenced (so deleting a file cannot silently break content). */
export async function findMediaUsage(path: string) {
  await requirePermission("content:write");
  const db = adminClient();
  const [cats, tpls, slots] = await Promise.all([
    db.from("categories").select("id,name").or(`image_path.eq.${path},media_path.eq.${path}`),
    db.from("templates").select("id,name").or(`preview_path.eq.${path},before_path.eq.${path}`),
    db.from("home_slots").select("id,slot_key").eq("media_path", path),
  ]);
  return {
    categories: cats.data ?? [],
    templates: tpls.data ?? [],
    slots: slots.data ?? [],
    total: (cats.data?.length ?? 0) + (tpls.data?.length ?? 0) + (slots.data?.length ?? 0),
  };
}

export async function deleteMedia(id: string, force = false): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:delete");
    const db = adminClient();
    const { data: asset } = await db.from("media_assets").select("*").eq("id", id).maybeSingle();
    if (!asset) return fail("File not found.");
    const usage = await findMediaUsage(asset.path);
    if (usage.total > 0 && !force) {
      return fail(`This file is used by ${usage.total} item(s). Remove it from them first, or force delete.`);
    }
    const { error: rmError } = await db.storage.from(asset.bucket).remove([asset.path]);
    if (rmError) return fail(rmError.message);
    await db.from("media_assets").delete().eq("id", id);
    await audit(session, { action: "delete", entity: "media", entityId: id, summary: `Deleted file ${asset.path}`, details: usage });
    revalidatePath("/media");
    return ok();
  });
}
