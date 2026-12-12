"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { dbError, emptyToNull, fail, guard, ok, zodFail, type ActionResult } from "@/lib/action";

const text = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

// ---------------------------------------------------------------- AI features + credits
const featureSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]{2,40}$/, "Use lowercase letters, numbers and _"),
  name: z.string().trim().min(1).max(120),
  description: text(500),
  provider: z.string().trim().min(1).max(60).default("ailab"),
  endpoint: text(300),
  module_key: z.preprocess(emptyToNull, z.string().nullable().optional()),
  token_cost: z.coerce.number().int().min(0).max(100000),
  max_upload_mb: z.coerce.number().int().min(1).max(100),
  allowed_formats: z.array(z.enum(["jpeg", "png", "webp", "gif", "avif"])).min(1, "Pick at least one format"),
  is_enabled: z.boolean().default(true),
});
export type FeatureInput = z.input<typeof featureSchema>;

export async function saveAiFeature(input: FeatureInput, isNew = false): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const parsed = featureSchema.safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const v = parsed.data;
    const row = { ...v, description: v.description ?? null, endpoint: v.endpoint ?? null, module_key: v.module_key ?? null };
    const db = adminClient();
    const { error } = isNew ? await db.from("ai_features").insert(row) : await db.from("ai_features").update(row).eq("key", v.key);
    if (error) return dbError(error);
    await audit(session, { action: isNew ? "create" : "update", entity: "ai_feature", entityId: v.key, summary: `${isNew ? "Created" : "Updated"} AI feature "${v.name}" (cost ${v.token_cost})`, details: row });
    revalidatePath("/ai-config");
    revalidatePath("/credits");
    return ok();
  });
}

export async function saveAiOption(input: { feature_key: string; value: string; label?: string | null; id?: string; is_active?: boolean }): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const parsed = z
      .object({ id: z.string().uuid().optional(), feature_key: z.string().min(1), value: z.string().trim().min(1).max(120), label: text(120), is_active: z.boolean().default(true) })
      .safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const { id, ...v } = parsed.data;
    const db = adminClient();
    const row = { ...v, label: v.label ?? null };
    if (id) {
      const { error } = await db.from("ai_options").update(row).eq("id", id);
      if (error) return dbError(error);
    } else {
      const { data: last } = await db.from("ai_options").select("sort_order").eq("feature_key", v.feature_key).order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("ai_options").insert({ ...row, sort_order: (last?.sort_order ?? -1) + 1 });
      if (error) return dbError(error);
    }
    await audit(session, { action: id ? "update" : "create", entity: "ai_option", entityId: `${v.feature_key}/${v.value}`, summary: `${id ? "Updated" : "Added"} option "${v.value}" for ${v.feature_key}` });
    revalidatePath("/ai-config");
    return ok();
  });
}

export async function deleteAiOption(id: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const { data: row } = await adminClient().from("ai_options").select("*").eq("id", id).maybeSingle();
    const { error } = await adminClient().from("ai_options").delete().eq("id", id);
    if (error) return dbError(error);
    await audit(session, { action: "delete", entity: "ai_option", entityId: id, summary: `Deleted option "${row?.value}"`, details: row });
    revalidatePath("/ai-config");
    return ok();
  });
}

// ---------------------------------------------------------------- settings (JSON values)
export async function saveSetting(input: { key: string; value: unknown; group_key?: string; description?: string | null }): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const parsed = z
      .object({ key: z.string().regex(/^[a-z0-9_.]{2,80}$/, "Use lowercase letters, numbers, _ and ."), value: z.unknown(), group_key: z.string().regex(/^[a-z0-9_]{1,40}$/).default("general"), description: text(300) })
      .safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const v = parsed.data;
    const { error } = await adminClient()
      .from("app_settings")
      .upsert({ key: v.key, value: v.value ?? null, group_key: v.group_key, description: v.description ?? null, updated_by: session.userId }, { onConflict: "key" });
    if (error) return dbError(error);
    await audit(session, { action: "update", entity: "setting", entityId: v.key, summary: `Set ${v.key}`, details: { value: v.value } });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function saveSettings(entries: { key: string; value: unknown }[]): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const parsed = z.array(z.object({ key: z.string().regex(/^[a-z0-9_.]{2,80}$/), value: z.unknown() })).min(1).max(100).safeParse(entries);
    if (!parsed.success) return zodFail(parsed.error);
    const db = adminClient();
    const { data: existing } = await db.from("app_settings").select("key,group_key").in("key", parsed.data.map((e) => e.key));
    const groups = new Map((existing ?? []).map((r) => [r.key as string, r.group_key as string]));
    const { error } = await db.from("app_settings").upsert(
      parsed.data.map((e) => ({ key: e.key, value: e.value ?? null, group_key: groups.get(e.key) ?? e.key.split(".")[0], updated_by: session.userId })),
      { onConflict: "key" },
    );
    if (error) return dbError(error);
    await audit(session, { action: "update", entity: "setting", summary: `Updated ${parsed.data.length} setting(s)`, details: parsed.data });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function deleteSetting(key: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const { error } = await adminClient().from("app_settings").delete().eq("key", key);
    if (error) return dbError(error);
    await audit(session, { action: "delete", entity: "setting", entityId: key, summary: `Deleted setting ${key}` });
    revalidatePath("/settings");
    return ok();
  });
}

// ---------------------------------------------------------------- modules (content types)
const moduleSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]{2,40}$/, "Use lowercase letters, numbers and _"),
  name: z.string().trim().min(1).max(80),
  singular_label: z.string().trim().min(1).max(60).default("Template"),
  description: text(500),
  icon: z.string().min(1).default("layers"),
  is_active: z.boolean().default(true),
  category_fields: z.array(z.string()).default([]),
  template_fields: z.array(z.string()).default([]),
  default_cost: z.coerce.number().int().min(0).max(100000).default(10),
});
export type ModuleInput = z.input<typeof moduleSchema>;

export async function saveModule(input: ModuleInput, isNew = false): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const parsed = moduleSchema.safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const v = parsed.data;
    const db = adminClient();
    const row = { ...v, description: v.description ?? null };
    if (isNew) {
      const { data: last } = await db.from("modules").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("modules").insert({ ...row, sort_order: (last?.sort_order ?? 0) + 10 });
      if (error) return dbError(error);
    } else {
      const { error } = await db.from("modules").update(row).eq("key", v.key);
      if (error) return dbError(error);
    }
    await audit(session, { action: isNew ? "create" : "update", entity: "module", entityId: v.key, summary: `${isNew ? "Created" : "Updated"} module "${v.name}"`, details: row });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function deleteModule(key: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("config:write");
    const db = adminClient();
    const { count } = await db.from("categories").select("id", { count: "exact", head: true }).eq("module_key", key);
    if ((count ?? 0) > 0) return fail(`This module still has ${count} categories. Delete or move them first.`);
    const { error } = await db.from("modules").delete().eq("key", key);
    if (error) return dbError(error);
    await audit(session, { action: "delete", entity: "module", entityId: key, summary: `Deleted module ${key}` });
    revalidatePath("/", "layout");
    return ok();
  });
}
