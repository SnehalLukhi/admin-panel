import "server-only";
import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";
import { selectAll } from "@/lib/db-utils";
import type { AiFeature, AiOption, AppSetting, CategoryRow, HomeSlot, MediaAsset, ModuleRow, TemplateRow } from "@/lib/types";

// All reads go through the service-role client AFTER the page has called requireSession().
const db = () => adminClient();

export const getModules = cache(async (): Promise<ModuleRow[]> => {
  const { data, error } = await db().from("modules").select("*").order("sort_order");
  if (error) throw new Error(error.message);
  return data as ModuleRow[];
});

export async function getModule(key: string) {
  return (await getModules()).find((m) => m.key === key) ?? null;
}

export async function getCategories(opts: { module?: string } = {}): Promise<CategoryRow[]> {
  // Paged: Supabase returns at most 1000 rows per request.
  return selectAll<CategoryRow>((a, b) => {
    let q = db().from("categories").select("*");
    if (opts.module) q = q.eq("module_key", opts.module);
    return q.order("module_key").order("sort_order").order("id").range(a, b);
  });
}

export async function getCategory(id: string) {
  const { data } = await db().from("categories").select("*").eq("id", id).maybeSingle();
  return (data as CategoryRow | null) ?? null;
}

/** template counts per category id */
export async function getTemplateCounts(): Promise<Record<string, { total: number; published: number; preview?: string }>> {
  const data = await selectAll<{ category_id: string; is_published: boolean; preview_path: string | null; sort_order: number }>((a, b) =>
    db().from("templates").select("category_id,is_published,preview_path,sort_order").range(a, b),
  );
  const out: Record<string, { total: number; published: number; preview?: string }> = {};
  const best: Record<string, number> = {};
  for (const r of data) {
    const id = r.category_id as string;
    const c = (out[id] ??= { total: 0, published: 0 });
    c.total++;
    if (r.is_published) c.published++;
    // first template (lowest order) that has a preview image doubles as the category thumbnail
    if (r.preview_path && (best[id] === undefined || r.sort_order < best[id])) {
      best[id] = r.sort_order;
      c.preview = r.preview_path;
    }
  }
  return out;
}

export async function getTemplates(opts: { categoryId?: string; q?: string; moduleKey?: string; status?: string; page?: number; limit?: number } = {}) {
  const limit = opts.limit ?? 50;
  const page = opts.page ?? 1;
  let q = db().from("templates").select("*, categories!inner(id,name,slug,module_key)", { count: "exact" });
  if (opts.categoryId) q = q.eq("category_id", opts.categoryId);
  if (opts.moduleKey) q = q.eq("categories.module_key", opts.moduleKey);
  if (opts.q) q = q.or(`name.ilike.%${opts.q.replace(/[%,()]/g, " ")}%,slug.ilike.%${opts.q.replace(/[%,()]/g, " ")}%`);
  if (opts.status === "published") q = q.eq("is_published", true);
  if (opts.status === "draft") q = q.eq("is_published", false);
  if (opts.status === "disabled") q = q.eq("is_active", false);
  q = opts.categoryId ? q.order("sort_order") : q.order("created_at", { ascending: false });
  const { data, count, error } = await q.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(error.message);
  type Joined = TemplateRow & { categories: { id: string; name: string; slug: string; module_key: string } };
  return { items: (data ?? []) as unknown as Joined[], total: count ?? 0 };
}

export async function getMedia(opts: { q?: string; kind?: string; page?: number; limit?: number } = {}) {
  const limit = opts.limit ?? 48;
  const page = opts.page ?? 1;
  let q = db().from("media_assets").select("*", { count: "exact" }).order("created_at", { ascending: false });
  if (opts.kind === "image" || opts.kind === "video") q = q.eq("kind", opts.kind);
  if (opts.q) q = q.ilike("name", `%${opts.q.replace(/[%,()]/g, " ")}%`);
  const { data, count, error } = await q.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(error.message);
  return { items: (data ?? []) as MediaAsset[], total: count ?? 0 };
}

export async function getHomeSlots() {
  const { data, error } = await db().from("home_slots").select("*").order("group_key").order("sort_order");
  if (error) throw new Error(error.message);
  return data as HomeSlot[];
}

export async function getAiFeatures() {
  const [f, o] = await Promise.all([db().from("ai_features").select("*").order("key"), db().from("ai_options").select("*").order("sort_order")]);
  if (f.error) throw new Error(f.error.message);
  return { features: f.data as AiFeature[], options: (o.data ?? []) as AiOption[] };
}

export async function getSettings() {
  const { data, error } = await db().from("app_settings").select("*").order("group_key").order("key");
  if (error) throw new Error(error.message);
  return data as AppSetting[];
}

export async function getCounts() {
  const count = async (table: string, filter?: (q: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    let q = db().from(table).select("id", { count: "exact", head: true });
    if (filter) q = filter(q);
    const { count: c } = await q;
    return c ?? 0;
  };
  const [categories, templates, publishedTemplates, media, drafts] = await Promise.all([
    count("categories"),
    count("templates"),
    count("templates", (q) => q.eq("is_published", true)),
    count("media_assets"),
    count("templates", (q) => q.eq("is_published", false)),
  ]);
  return { categories, templates, publishedTemplates, media, drafts };
}
