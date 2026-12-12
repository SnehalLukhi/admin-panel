import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { selectAll } from "@/lib/db-utils";
import { mediaUrl } from "@/lib/media";
import type { CategoryRow, Platform, TemplateRow } from "@/lib/types";

// Builds the same JSON the existing backend serves at GET /api/categories and /api/images,
// from the admin-managed tables. Only published + active content is exposed.

const url = (p: string | null) => mediaUrl(p, process.env.NEXT_PUBLIC_LEGACY_MEDIA_BASE_URL ?? "") ?? undefined;

function hms(seconds: number | null) {
  if (seconds == null) return undefined;
  const t = Math.round(seconds);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`;
}

async function loadTree(platform?: Platform) {
  const db = adminClient();
  const [mods, cats, tpls] = await Promise.all([
    db.from("modules").select("key,sort_order").eq("is_active", true),
    (() => {
      const q = db.from("categories").select("*").eq("is_active", true).eq("is_published", true);
      return platform ? q.contains("platforms", [platform]) : q;
    })(),
    selectAll<{ category_id: string }>((a, b) => db.from("templates").select("category_id").eq("is_active", true).eq("is_published", true).range(a, b)),
  ]);
  const modOrder = new Map((mods.data ?? []).map((m) => [m.key as string, m.sort_order as number]));
  const counts = new Map<string, number>();
  for (const t of tpls) counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1);
  const rows = ((cats.data ?? []) as CategoryRow[])
    .filter((c) => modOrder.has(c.module_key))
    .sort((a, b) => (modOrder.get(a.module_key)! - modOrder.get(b.module_key)!) || a.sort_order - b.sort_order);
  return { rows, counts };
}

type CatDto = Record<string, unknown>;

function categoryDto(c: CategoryRow, counts: Map<string, number>, children?: CatDto[]): CatDto {
  const own = counts.get(c.id) ?? 0;
  const o: CatDto = { id: c.slug, name: c.name, gender: c.gender ?? undefined, imageCount: children ? children.reduce((n, k) => n + (k.imageCount as number), own) : own };
  if (c.subtitle) o.subTitle = c.subtitle;
  if (c.description) o.description = c.description;
  if (c.image_path) o.image_url = url(c.image_path);
  if (c.media_path) {
    o.preview_url = url(c.media_path);
    o.media_type = c.media_type ?? "image";
    o.timing = hms(c.timing_seconds ?? 3);
  }
  if (children) o.children = children;
  return o;
}

export async function categoriesPayload(platform?: Platform) {
  const { rows, counts } = await loadTree(platform);
  const byParent = new Map<string, CategoryRow[]>();
  for (const c of rows) if (c.parent_id) byParent.set(c.parent_id, [...(byParent.get(c.parent_id) ?? []), c]);
  const top = rows.filter((c) => !c.parent_id);
  return {
    data: top.map((c) => {
      const kids = byParent.get(c.id);
      return categoryDto(c, counts, c.is_group || kids ? (kids ?? []).map((k) => categoryDto(k, counts)) : undefined);
    }),
  };
}

export async function categoryPayload(slug: string, platform?: Platform) {
  const { rows, counts } = await loadTree(platform);
  const c = rows.find((r) => r.slug === slug);
  if (!c) return null;
  const kids = rows.filter((r) => r.parent_id === c.id);
  const dto = categoryDto(c, counts, c.is_group || kids.length ? kids.map((k) => categoryDto(k, counts)) : undefined);
  if (!kids.length) {
    // hairstyle categories expose the colour options (templates of the hair_colors module)
    const { data: colors } = await adminClient()
      .from("templates").select("slug,name,prompt,sort_order, categories!inner(module_key,is_active,is_published)")
      .eq("categories.module_key", "hair_colors").eq("is_active", true).eq("is_published", true).order("sort_order");
    if (c.module_key === "hairstyle") dto.colors = (colors ?? []).map((t) => ({ id: t.slug, name: t.name, prompt: t.prompt ?? "" }));
  }
  return { data: dto };
}

function imageDto(t: TemplateRow, categorySlug: string) {
  const o: Record<string, unknown> = {
    id: t.slug,
    name: t.name,
    category: categorySlug,
    preview_url: url(t.preview_path),
    num_inputs: t.num_inputs,
    min_people: t.min_people,
    aspect_ratio: t.aspect_ratio,
    cost_coins: t.cost_coins,
    gender: t.gender ?? undefined,
    prompt: t.prompt ?? undefined,
  };
  if (t.negative_prompt != null) o.negative_prompt = t.negative_prompt;
  if (t.style_title_prompt != null) o.style_title_prompt = t.style_title_prompt;
  if (t.style_desc_prompt != null) o.style_desc_prompt = t.style_desc_prompt;
  if (t.before_path) o.before_image = url(t.before_path);
  if (t.value != null) o.value = t.value;
  if (t.color != null) o.color = t.color;
  if (t.description != null) o.description = t.description;
  if (t.sub_title != null) o.subTitle = t.sub_title;
  return o;
}

export async function imagesPayload({ category, page, limit, platform }: { category?: string; page: number; limit: number; platform?: Platform }) {
  const { rows } = await loadTree(platform);
  const visible = new Map(rows.map((c) => [c.id, c]));
  let ids: string[];
  if (category) {
    const c = rows.find((r) => r.slug === category);
    if (!c) return null;
    ids = [c.id, ...rows.filter((r) => r.parent_id === c.id).map((r) => r.id)];
  } else {
    ids = [...visible.keys()];
  }
  const db = adminClient();
  // Order = category order (as the admin arranged it), then template order. Done in memory so paging stays stable.
  const rank = new Map(ids.map((id, i) => [id, i]));
  const keys = await selectAll<{ id: string; category_id: string; sort_order: number }>((a, b) =>
    db.from("templates").select("id,category_id,sort_order").in("category_id", ids).eq("is_active", true).eq("is_published", true).range(a, b),
  );
  keys.sort((x, y) => (rank.get(x.category_id)! - rank.get(y.category_id)!) || x.sort_order - y.sort_order);
  const count = keys.length;
  const pageIds = keys.slice((page - 1) * limit, page * limit).map((k) => k.id);
  const { data, error } = pageIds.length ? await db.from("templates").select("*").in("id", pageIds) : { data: [], error: null };
  if (error) throw new Error(error.message);
  const order = new Map(pageIds.map((id, i) => [id, i]));
  const sorted = ((data ?? []) as TemplateRow[]).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const totalCount = count;
  const totalPages = Math.max(Math.ceil(totalCount / limit), 1);
  const hasNextPage = page < totalPages;
  return {
    data: sorted.map((t) => imageDto(t, visible.get(t.category_id)!.slug)),
    pagination: { currentPage: page, limit, totalCount, totalPages, hasNextPage, hasPrevPage: page > 1, nextPage: hasNextPage ? page + 1 : null, prevPage: page > 1 ? page - 1 : null },
    nextCursor: hasNextPage ? Buffer.from(String(page * limit)).toString("base64url") : null,
    hasNextPage,
  };
}

export async function imagePayload(slug: string, platform?: Platform) {
  const { rows } = await loadTree(platform);
  const visible = new Map(rows.map((c) => [c.id, c]));
  const { data } = await adminClient()
    .from("templates").select("*").eq("slug", slug).eq("is_active", true).eq("is_published", true).in("category_id", [...visible.keys()]).limit(1);
  const t = (data?.[0] as TemplateRow | undefined) ?? null;
  return t ? { data: imageDto(t, visible.get(t.category_id)!.slug) } : null;
}
