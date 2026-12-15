"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { dbError, emptyToNull, fail, guard, ok, zodFail, type ActionResult } from "@/lib/action";
import type { HomeSlot, Platform } from "@/lib/types";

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
  platforms: z.array(z.enum(["android", "ios"])).min(1, "Select at least one app").default(["android", "ios"]),
});
const slotKeyRe = /^[A-Za-z0-9_.-]{1,80}$/;
export type HomeSlotInput = z.input<typeof slotSchema>;

export async function saveHomeSlot(input: HomeSlotInput): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = slotSchema.safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const { id, ...v } = parsed.data;
    const db = adminClient();
    const row = { ...v, title: v.title ?? null, description: v.description ?? null, media_path: v.media_path ?? null, platforms: [...new Set(v.platforms)] };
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

/**
 * Separate copy of a home item for one app (same group, same position). The copy is shown only in `target`;
 * the original stops showing there. The original's key never changes; the copy's key is given by the admin.
 */
export async function copyHomeSlotForPlatform(id: string, target: Platform, newKey: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    if (!z.enum(["android", "ios"]).safeParse(target).success) return fail("Pick Android or iOS.");
    const key = newKey.trim();
    if (!slotKeyRe.test(key)) return fail("Use letters, numbers, _ . - (max 80).", { slot_key: "Invalid key" });
    const db = adminClient();
    const { data: s } = await db.from("home_slots").select("*").eq("id", id).maybeSingle<HomeSlot & { created_at: string; updated_at: string }>();
    if (!s) return fail("Item not found.");
    const own = (s.platforms?.length ? s.platforms : ["android", "ios"]) as Platform[];
    const keep = own.filter((p) => p !== target);
    if (!keep.length) return fail(`This item is already only for ${target === "ios" ? "iOS" : "Android"}.`);
    if ((await db.from("home_slots").select("id").eq("group_key", s.group_key).eq("slot_key", key).maybeSingle()).data) {
      return fail("That key is already used in this group.", { slot_key: "Already used" });
    }
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = s;
    void _id; void _c; void _u;
    const { data, error } = await db.from("home_slots").insert({ ...rest, slot_key: key, platforms: [target] }).select("id").single();
    if (error) return dbError(error);
    if (keep.length !== own.length) {
      const { error: e2 } = await db.from("home_slots").update({ platforms: keep }).eq("id", id);
      if (e2) {
        await db.from("home_slots").delete().eq("id", data.id);
        return dbError(e2);
      }
    }
    await audit(session, { action: "create", entity: "home_slot", entityId: data.id, summary: `Separate ${target} copy of home item "${s.title ?? s.slot_key}" (${s.slot_key} -> ${key})` });
    revalidatePath("/home-screen");
    return ok();
  });
}
