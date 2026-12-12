"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { dbError, emptyToNull, fail, guard, ok, zodFail, type ActionResult } from "@/lib/action";

const text = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());
const slotSchema = z.object({
  id: z.string().uuid().optional(),
  group_key: z.string().regex(/^[a-z0-9_]{2,40}$/, "Use lowercase letters, numbers and _"),
  slot_key: z.string().trim().regex(/^[A-Za-z0-9_.-]{1,80}$/, "Use letters, numbers, _ . -"),
  title: text(200),
  description: text(1000),
  media_path: text(500),
  media_type: z.enum(["image", "video"]).default("image"),
  is_active: z.boolean().default(true),
});
export type HomeSlotInput = z.input<typeof slotSchema>;

export async function saveHomeSlot(input: HomeSlotInput): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = slotSchema.safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const { id, ...v } = parsed.data;
    const db = adminClient();
    const row = { ...v, title: v.title ?? null, description: v.description ?? null, media_path: v.media_path ?? null };
    if (id) {
      const { error } = await db.from("home_slots").update(row).eq("id", id);
      if (error) return dbError(error);
    } else {
      const { data: last } = await db.from("home_slots").select("sort_order").eq("group_key", v.group_key).order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("home_slots").insert({ ...row, sort_order: (last?.sort_order ?? -1) + 1 });
      if (error) return dbError(error);
    }
    await audit(session, { action: id ? "update" : "create", entity: "home_slot", entityId: id ?? `${v.group_key}/${v.slot_key}`, summary: `${id ? "Updated" : "Created"} home content "${v.title ?? v.slot_key}"` });
    revalidatePath("/home-screen");
    return ok();
  });
}

export async function reorderHomeSlots(ids: string[]): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = z.array(z.string().uuid()).min(1).safeParse(ids);
    if (!parsed.success) return zodFail(parsed.error);
    const { error } = await adminClient().rpc("reorder_rows", { p_table: "home_slots", p_ids: parsed.data });
    if (error) return dbError(error);
    await audit(session, { action: "reorder", entity: "home_slot", summary: `Reordered ${ids.length} home items` });
    revalidatePath("/home-screen");
    return ok();
  });
}

export async function deleteHomeSlot(id: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:delete");
    const { data: row } = await adminClient().from("home_slots").select("*").eq("id", id).maybeSingle();
    if (!row) return fail("Item not found.");
    const { error } = await adminClient().from("home_slots").delete().eq("id", id);
    if (error) return dbError(error);
    await audit(session, { action: "delete", entity: "home_slot", entityId: id, summary: `Deleted home content "${row.title ?? row.slot_key}"`, details: row });
    revalidatePath("/home-screen");
    return ok();
  });
}
