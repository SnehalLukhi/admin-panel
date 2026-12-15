"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { dbError, emptyToNull, fail, guard, ok, slugRe, slugify, zodFail, type ActionResult } from "@/lib/action";
import type { CategoryRow, Platform, TemplateRow } from "@/lib/types";

const text = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

const categorySchema = z.object({
  id: z.string().uuid().optional(),
  module_key: z.string().min(1, "Choose a module"),
  parent_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  is_group: z.boolean().default(false),
  slug: z.preprocess(emptyToNull, z.string().regex(slugRe, "Use letters, numbers, _ and - (max 64)").nullable().optional()),
  name: z.string().trim().min(1, "Name is required").max(120),
  description: text(1000),
  subtitle: text(200),
  gender: z.preprocess(emptyToNull, z.enum(["male", "female", "all"]).nullable().optional()),
  image_path: text(500),
  media_path: text(500),
  media_type: z.preprocess(emptyToNull, z.enum(["image", "video"]).nullable().optional()),
  timing_seconds: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.number().min(0).max(3600).nullable().optional()),
  is_active: z.boolean().default(true),
  is_published: z.boolean().default(false),
  platforms: z.array(z.enum(["android", "ios"])).min(1, "Select at least one app").default(["android", "ios"]),
});

export type CategoryInput = z.input<typeof categorySchema>;

async function wouldCycle(id: string, parentId: string): Promise<boolean> {
  const db = adminClient();
  let cursor: string | null = parentId;
  for (let i = 0; i < 20 && cursor; i++) {
    if (cursor === id) return true;
    const res: { data: { parent_id: string | null } | null } = await db.from("categories").select("parent_id").eq("id", cursor).maybeSingle();
    cursor = res.data?.parent_id ?? null;
  }
  return false;
}

export async function saveCategory(input: CategoryInput): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const v = parsed.data;
    const db = adminClient();

    const { data: mod } = await db.from("modules").select("key").eq("key", v.module_key).maybeSingle();
    if (!mod) return fail("Unknown module.", { module_key: "Unknown module" });

    if (v.parent_id) {
      const { data: parent } = await db.from("categories").select("id,module_key").eq("id", v.parent_id).maybeSingle();
      if (!parent) return fail("Parent category not found.", { parent_id: "Not found" });
      if (v.id && (await wouldCycle(v.id, v.parent_id))) return fail("A category cannot be moved inside itself.", { parent_id: "Would create a loop" });
    }

    const fields = {
      module_key: v.module_key,
      parent_id: v.parent_id ?? null,
      is_group: v.is_group,
      name: v.name,
      description: v.description ?? null,
      subtitle: v.subtitle ?? null,
      gender: v.gender ?? null,
      image_path: v.image_path ?? null,
      media_path: v.media_path ?? null,
      media_type: v.media_path ? (v.media_type ?? (/\.(mp4|webm|mov|m4v)$/i.test(v.media_path) ? "video" : "image")) : null,
      timing_seconds: v.timing_seconds ?? null,
      is_active: v.is_active,
      is_published: v.is_published,
      platforms: [...new Set(v.platforms)],
    };

    if (v.id) {
      const { data: before } = await db.from("categories").select("*").eq("id", v.id).maybeSingle();
      if (!before) return fail("Category no longer exists.");
      const { error } = await db.from("categories").update(fields).eq("id", v.id);
      if (error) return dbError(error);
      await audit(session, { action: "update", entity: "category", entityId: v.id, summary: `Updated category "${v.name}"`, details: { before, after: fields } });
      revalidatePath("/", "layout");
      return ok({ id: v.id });
    }

    let slug = v.slug ?? slugify(v.name);
    if (!slug) return fail("Could not build a slug from the name.", { slug: "Required" });
    if (!v.slug) {
      // auto slug: add a numeric suffix until it is free
      let n = 1;
      const base = slug;
      while ((await db.from("categories").select("id").eq("slug", slug).maybeSingle()).data) slug = `${base.slice(0, 60)}_${++n}`;
    }
    const { data: last } = await db
      .from("categories").select("sort_order").eq("module_key", v.module_key).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await db
      .from("categories").insert({ ...fields, slug, sort_order: (last?.sort_order ?? -1) + 1 }).select("id").single();
    if (error) return dbError(error);
    await audit(session, { action: "create", entity: "category", entityId: data.id, summary: `Created category "${v.name}"`, details: fields });
    revalidatePath("/", "layout");
    return ok({ id: data.id as string });
  });
}

export async function setCategoryFlag(id: string, flag: "is_active" | "is_published", value: boolean): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const { error } = await adminClient().from("categories").update({ [flag]: value }).eq("id", id);
    if (error) return dbError(error);
    await audit(session, { action: "update", entity: "category", entityId: id, summary: `${flag} -> ${value}` });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function reorderCategories(ids: string[]): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    const parsed = z.array(z.string().uuid()).min(1).max(1000).safeParse(ids);
    if (!parsed.success) return zodFail(parsed.error);
    const { error } = await adminClient().rpc("reorder_rows", { p_table: "categories", p_ids: parsed.data });
    if (error) return dbError(error);
    await audit(session, { action: "reorder", entity: "category", summary: `Reordered ${ids.length} categories` });
    revalidatePath("/", "layout");
    return ok();
  });
}

export async function getCategoryDependencies(id: string) {
  await requirePermission("content:write");
  const db = adminClient();
  const [kids, tpls] = await Promise.all([
    db.from("categories").select("id", { count: "exact", head: true }).eq("parent_id", id),
    db.from("templates").select("id", { count: "exact", head: true }).eq("category_id", id),
  ]);
  return { childCategories: kids.count ?? 0, templates: tpls.count ?? 0 };
}

export async function deleteCategory(id: string, opts: { deleteTemplates?: boolean } = {}): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("content:delete");
    const db = adminClient();
    const { data: cat } = await db.from("categories").select("*").eq("id", id).maybeSingle<CategoryRow>();
    if (!cat) return fail("Category not found.");
    const deps = await getCategoryDependencies(id);
    if (deps.childCategories > 0) return fail(`This category has ${deps.childCategories} sub-categories. Move or delete them first.`);
    if (deps.templates > 0) {
      if (!opts.deleteTemplates) return fail(`This category still has ${deps.templates} templates.`);
      const { error } = await db.from("templates").delete().eq("category_id", id);
      if (error) return dbError(error);
    }
    const { error } = await db.from("categories").delete().eq("id", id);
    if (error) return dbError(error);
    await audit(session, { action: "delete", entity: "category", entityId: id, summary: `Deleted category "${cat.name}" (${deps.templates} templates)`, details: cat });
    revalidatePath("/", "layout");
    return ok();
  });
}

/**
 * Separate copy of a category (with its own templates) for one app, so the two apps can differ.
 * The copy is shown only in `target`; the original stops showing there. The original's id never changes;
 * the copy's id is given by the admin (iOS id policy is not decided yet). Groups with sub-categories are not copied.
 */
export async function copyCategoryForPlatform(id: string, target: Platform, newSlug: string): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const session = await requirePermission("content:write");
    if (!z.enum(["android", "ios"]).safeParse(target).success) return fail("Pick Android or iOS.");
    const slug = newSlug.trim();
    if (!slugRe.test(slug)) return fail("Use letters, numbers, _ and - (max 64).", { slug: "Invalid id" });
    const db = adminClient();
    const { data: c } = await db.from("categories").select("*").eq("id", id).maybeSingle<CategoryRow>();
    if (!c) return fail("Category not found.");
    const own = (c.platforms?.length ? c.platforms : ["android", "ios"]) as Platform[];
    const keep = own.filter((p) => p !== target);
    if (!keep.length) return fail(`This category is already only for ${target === "ios" ? "iOS" : "Android"}.`);
    const deps = await getCategoryDependencies(id);
    if (deps.childCategories > 0) return fail("This category has sub-categories. Make separate copies of the sub-categories instead.");
    if ((await db.from("categories").select("id").eq("slug", slug).maybeSingle()).data) return fail("That id is already used by another category.", { slug: "Already used" });

    const { id: _id, created_at: _c, updated_at: _u, slug: _s, ...rest } = c;
    void _id; void _c; void _u; void _s;
    const { data: copy, error } = await db.from("categories").insert({ ...rest, slug, platforms: [target] }).select("id").single();
    if (error) return dbError(error);
    const undo = async () => {
      await db.from("templates").delete().eq("category_id", copy.id);
      await db.from("categories").delete().eq("id", copy.id);
    };
    const { data: tpls, error: tErr } = await db.from("templates").select("*").eq("category_id", id);
    if (tErr) {
      await undo();
      return dbError(tErr);
    }
    if (tpls?.length) {
      const rows = (tpls as TemplateRow[]).map(({ id: _t, created_at: _tc, updated_at: _tu, ...t }) => {
        void _t; void _tc; void _tu;
        return { ...t, category_id: copy.id, platforms: [target] };
      });
      const { error: e2 } = await db.from("templates").insert(rows);
      if (e2) {
        await undo();
        return dbError(e2);
      }
    }
    const { error: e3 } = await db.from("categories").update({ platforms: keep }).eq("id", id);
    if (e3) {
      await undo();
      return dbError(e3);
    }
    await audit(session, { action: "create", entity: "category", entityId: copy.id, summary: `Separate ${target} copy of category "${c.name}" (${c.slug} -> ${slug}, ${tpls?.length ?? 0} templates)` });
    revalidatePath("/", "layout");
    return ok({ id: copy.id as string });
  });
}
