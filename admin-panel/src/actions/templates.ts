"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { dbError, emptyToNull, fail, guard, ok, slugRe, slugify, zodFail, type ActionResult } from "@/lib/action";
import { choiceOf, otherPlatform } from "@/lib/platforms";
import type { Platform, TemplateRow } from "@/lib/types";

const text = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());
const int = (min: number, max: number, dflt: number) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? dflt : v), z.coerce.number().int().min(min).max(max));

const templateSchema = z.object({
  id: z.string().uuid().optional(),
  category_id: z.string().uuid("Choose a category"),
  slug: z.preprocess(emptyToNull, z.string().regex(slugRe, "Use letters, numbers, _ and -").nullable().optional()),
  name: z.string().trim().min(1, "Name is required").max(160),
  description: text(2000),
  preview_path: text(500),
  before_path: text(500),
  gender: z.preprocess(emptyToNull, z.enum(["male", "female", "all"]).nullable().optional()),
  aspect_ratio: z.string().trim().regex(/^(auto|\d{1,2}:\d{1,2})$/, "Use a ratio like 9:16").default("9:16"),
  cost_coins: int(0, 100000, 10),
  num_inputs: int(0, 10, 1),
  min_people: int(0, 20, 1),
  prompt: text(8000),
  negative_prompt: text(4000),
  style_title_prompt: text(8000),
  style_desc_prompt: text(8000),
  value: text(200),
  color: text(100),
  sub_title: text(200),
  params: z.record(z.string(), z.unknown()).default({}),
  is_active: z.boolean().default(true),
  is_published: z.boolean().default(false),
  platforms: z.array(z.enum(["android", "ios"])).min(1, "Select at least one app").default(["android", "ios"]),
});

const platformList = z.array(z.enum(["android", "ios"])).min(1, "Select at least one app");

/** A template is only shown where its category is: refuse a choice that would show it nowhere. */
function overlapError(templatePlatforms: Platform[], categoryPlatforms: Platform[] | null | undefined) {
  const cat = categoryPlatforms?.length ? categoryPlatforms : ["android", "ios"];
  if (templatePlatforms.some((p) => cat.includes(p))) return null;
  const only = choiceOf(cat as Platform[]) === "ios" ? "iOS" : "Android";
  return `This category is shown only in the ${only} app, so the template must include ${only}.`;
}

export type TemplateInput = z.input<typeof templateSchema>;

export async function saveTemplate(input: TemplateInput): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = templateSchema.safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const { id, slug: slugIn, ...fields } = parsed.data;
    const db = adminClient();

    const { data: cat } = await db.from("categories").select("id,platforms").eq("id", fields.category_id).maybeSingle();
    if (!cat) return fail("The selected category does not exist.", { category_id: "Not found" });
    fields.platforms = [...new Set(fields.platforms)];
    const clash = overlapError(fields.platforms, cat.platforms as Platform[]);
    if (clash) return fail(clash, { platforms: clash });

    const row = { ...fields, description: fields.description ?? null, preview_path: fields.preview_path ?? null, before_path: fields.before_path ?? null };

    if (id) {
      const { data: before } = await db.from("templates").select("*").eq("id", id).maybeSingle();
      if (!before) return fail("Template no longer exists.");
      const { error } = await db.from("templates").update(row).eq("id", id);
      if (error) return dbError(error);
      await audit(session, { action: "update", entity: "template", entityId: id, summary: `Updated template "${fields.name}"`, details: { before, after: row } });
      revalidatePath("/", "layout");
      return ok({ id });
    }

    let slug = slugIn ?? slugify(fields.name).slice(0, 100);
    if (!slug) return fail("Could not build an id from the name.", { slug: "Required" });
    if (!slugIn) {
      const base = slug;
      let n = 1;
      while ((await db.from("templates").select("id").eq("category_id", fields.category_id).eq("slug", slug).maybeSingle()).data) slug = `${base}_${++n}`;
    }
    const { data: last } = await db
      .from("templates").select("sort_order").eq("category_id", fields.category_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await db.from("templates").insert({ ...row, slug, sort_order: (last?.sort_order ?? -1) + 1 }).select("id").single();
    if (error) return dbError(error);
    await audit(session, { action: "create", entity: "template", entityId: data.id, summary: `Created template "${fields.name}"`, details: row });
    revalidatePath("/", "layout");
    return ok({ id: data.id as string });
  });
}

export async function duplicateTemplate(id: string): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const db = adminClient();
    const { data: t } = await db.from("templates").select("*").eq("id", id).maybeSingle<TemplateRow>();
    if (!t) return fail("Template not found.");
    let slug = `${t.slug.slice(0, 90)}_copy`;
    let n = 1;
    while ((await db.from("templates").select("id").eq("category_id", t.category_id).eq("slug", slug).maybeSingle()).data) slug = `${t.slug.slice(0, 90)}_copy${++n}`;
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = t;
    void _id; void _c; void _u;
    const { data: last } = await db.from("templates").select("sort_order").eq("category_id", t.category_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await db
      .from("templates").insert({ ...rest, slug, name: `${t.name} (copy)`, is_published: false, sort_order: (last?.sort_order ?? -1) + 1 }).select("id").single();
    if (error) return dbError(error);
    await audit(session, { action: "create", entity: "template", entityId: data.id, summary: `Duplicated template "${t.name}"` });
    revalidatePath("/", "layout");
    return ok({ id: data.id as string });
  });
}

export async function setTemplatesFlag(ids: string[], flag: "is_active" | "is_published", value: boolean): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = z.array(z.string().uuid()).min(1).max(500).safeParse(ids);
    if (!parsed.success) return zodFail(parsed.error);
    const { error } = await adminClient().from("templates").update({ [flag]: value }).in("id", parsed.data);
    if (error) return dbError(error);
    await audit(session, { action: "update", entity: "template", summary: `${flag} -> ${value} for ${ids.length} template(s)`, details: { ids } });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function setTemplatesPlatforms(ids: string[], platforms: Platform[]): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsedIds = z.array(z.string().uuid()).min(1).max(500).safeParse(ids);
    const parsedP = platformList.safeParse(platforms);
    if (!parsedIds.success || !parsedP.success) return fail("Invalid selection.");
    const value = [...new Set(parsedP.data)];
    const db = adminClient();
    const { data: rows } = await db.from("templates").select("id,name,categories(platforms)").in("id", parsedIds.data);
    const clash = (rows ?? []).find((r) => overlapError(value, (r.categories as unknown as { platforms: Platform[] } | null)?.platforms));
    if (clash) return fail(`"${clash.name}": ${overlapError(value, (clash.categories as unknown as { platforms: Platform[] } | null)?.platforms)}`);
    const { error } = await db.from("templates").update({ platforms: value }).in("id", parsedIds.data);
    if (error) return dbError(error);
    await audit(session, { action: "update", entity: "template", summary: `Apps -> ${value.join("+")} for ${ids.length} template(s)`, details: { ids, platforms: value } });
    revalidatePath("/", "layout");
    return ok();
  });
}

/**
 * Separate copy of a template for one app, so the two apps can differ. The copy is shown only in `target`;
 * the original stops showing there (it keeps the other app). The original's id never changes; the copy's id
 * is given by the admin (iOS id policy is not decided yet).
 */
export async function copyTemplateForPlatform(id: string, target: Platform, newSlug: string): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    if (!z.enum(["android", "ios"]).safeParse(target).success) return fail("Pick Android or iOS.");
    const slug = newSlug.trim();
    if (!slugRe.test(slug)) return fail("Use letters, numbers, _ and - (max 64).", { slug: "Invalid id" });
    const db = adminClient();
    const { data: t } = await db.from("templates").select("*").eq("id", id).maybeSingle<TemplateRow>();
    if (!t) return fail("Template not found.");
    const { data: cat } = await db.from("categories").select("platforms").eq("id", t.category_id).maybeSingle();
    if (overlapError([target], cat?.platforms as Platform[])) return fail(overlapError([target], cat?.platforms as Platform[])!);
    const own = (t.platforms?.length ? t.platforms : ["android", "ios"]) as Platform[];
    const keep = own.filter((p) => p !== target);
    if (!keep.length) return fail(`This template is already only for ${target === "ios" ? "iOS" : "Android"}.`);
    if ((await db.from("templates").select("id").eq("category_id", t.category_id).eq("slug", slug).maybeSingle()).data) {
      return fail("That id is already used in this category.", { slug: "Already used" });
    }
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = t;
    void _id; void _c; void _u;
    // Same position as the original, so the target app keeps its order.
    const { data, error } = await db.from("templates").insert({ ...rest, slug, platforms: [target] }).select("id").single();
    if (error) return dbError(error);
    if (keep.length !== own.length) {
      const { error: e2 } = await db.from("templates").update({ platforms: keep }).eq("id", id);
      if (e2) {
        await db.from("templates").delete().eq("id", data.id);
        return dbError(e2);
      }
    }
    await audit(session, { action: "create", entity: "template", entityId: data.id, summary: `Separate ${target} copy of template "${t.name}" (${t.slug} -> ${slug}); original now ${keep.join("+") || otherPlatform(target)}` });
    revalidatePath("/", "layout");
    return ok({ id: data.id as string });
  });
}

export async function moveTemplates(ids: string[], categoryId: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = z.array(z.string().uuid()).min(1).max(500).safeParse(ids);
    if (!parsed.success || !z.string().uuid().safeParse(categoryId).success) return fail("Invalid selection.");
    const db = adminClient();
    const { data: cat } = await db.from("categories").select("id").eq("id", categoryId).maybeSingle();
    if (!cat) return fail("Pick a valid destination category.");
    const { error } = await db.from("templates").update({ category_id: categoryId }).in("id", parsed.data);
    if (error) return dbError(error);
    await audit(session, { action: "update", entity: "template", summary: `Moved ${ids.length} template(s) to another category`, details: { ids, categoryId } });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function reorderTemplates(ids: string[]): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = z.array(z.string().uuid()).min(1).max(2000).safeParse(ids);
    if (!parsed.success) return zodFail(parsed.error);
    const { error } = await adminClient().rpc("reorder_rows", { p_table: "templates", p_ids: parsed.data });
    if (error) return dbError(error);
    await audit(session, { action: "reorder", entity: "template", summary: `Reordered ${ids.length} templates` });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function deleteTemplates(ids: string[]): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:delete");
    const parsed = z.array(z.string().uuid()).min(1).max(500).safeParse(ids);
    if (!parsed.success) return zodFail(parsed.error);
    const db = adminClient();
    const { data: rows } = await db.from("templates").select("id,name,slug").in("id", parsed.data);
    const { error } = await db.from("templates").delete().in("id", parsed.data);
    if (error) return dbError(error);
    await audit(session, { action: "delete", entity: "template", summary: `Deleted ${rows?.length ?? ids.length} template(s)`, details: rows });
    revalidatePath("/", "layout");
    return ok();
  });
}
