import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { selectAll } from "@/lib/db-utils";
import { mediaUrl } from "@/lib/media";
import { showsIn } from "@/lib/platforms";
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

// Module whose templates are options of another module (hair colours of hairstyles), not listed content.
const OPTION_MODULE = "hair_colors";

// templates.platforms / home_slots.platforms come with migration 0005. Until it is applied the column does not
// exist: the query is repeated without it and everything counts as shown in both apps (what the app gets today).
const MISSING_COLUMN = "42703";
async function withPlatforms<T>(run: (cols: string) => PromiseLike<T>, cols: string): Promise<T> {
  try {
    return await run(`${cols},platforms`);
  } catch (e) {
    if ((e as { code?: string }).code !== MISSING_COLUMN && !String((e as Error).message).includes("platforms")) throw e;
    return run(cols);
  }
}
const rowsOrThrow = <R,>(res: { data: R[] | null; error: { message: string; code?: string } | null }): R[] => {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return res.data ?? [];
};

async function loadTree(platform?: Platform) {
  const db = adminClient();
  const [mods, cats, allTpls] = await Promise.all([
    db.from("modules").select("key,sort_order").eq("is_active", true),
    // Paged, so more than 1000 categories are all read (Supabase returns at most 1000 rows per request).
    selectAll<CategoryRow>((a, b) => {
      const q = db.from("categories").select("*").eq("is_active", true).eq("is_published", true);
      return (platform ? q.contains("platforms", [platform]) : q).order("id").range(a, b);
    }),
    withPlatforms((cols) => selectAll<TemplateKey>((a, b) => db.from("templates").select(cols).eq("is_active", true).eq("is_published", true).order("id").range(a, b) as never), "id,category_id,sort_order"),
  ]);
  const modOrder = new Map((mods.data ?? []).map((m) => [m.key as string, m.sort_order as number]));
  // A template is shown in an app when both it and its category are.
  const tpls = platform ? allTpls.filter((t) => showsIn(t.platforms, platform)) : allTpls;
  const counts = new Map<string, number>();
  for (const t of tpls) counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1);
  const rows = cats
    // Hair colours are options of the hairstyle categories (returned as `colors` there), not content of their own:
    // the existing backend never lists them as a category or as images, so neither does this API.
    .filter((c) => modOrder.has(c.module_key) && c.module_key !== OPTION_MODULE)
    .sort((a, b) => (modOrder.get(a.module_key)! - modOrder.get(b.module_key)!) || a.sort_order - b.sort_order);
  return { rows, counts, tpls };
}

type TemplateKey = { id: string; category_id: string; sort_order: number; platforms?: Platform[] };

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
    const colors = await withPlatforms(
      async (cols) => rowsOrThrow<{ slug: string; name: string; prompt: string | null; platforms?: Platform[] }>(await adminClient()
        .from("templates").select(`${cols}, categories!inner(module_key,is_active,is_published)`)
        .eq("categories.module_key", OPTION_MODULE).eq("is_active", true).eq("is_published", true).order("sort_order") as never),
      "slug,name,prompt,sort_order",
    );
    if (c.module_key === "hairstyle") dto.colors = colors.filter((t) => !platform || showsIn(t.platforms, platform)).map((t) => ({ id: t.slug, name: t.name, prompt: t.prompt ?? "" }));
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
  const { rows, tpls } = await loadTree(platform);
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
  // Filtered in memory (loadTree already read every published template), so the request URL never
  // carries a list of category ids: that list breaks the request at a few hundred categories.
  const keys = tpls.filter((t) => rank.has(t.category_id));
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
  // Same slug can exist in several categories: take the first one in a visible category (in memory, see imagesPayload).
  const { data } = await adminClient()
    .from("templates").select("*").eq("slug", slug).eq("is_active", true).eq("is_published", true).order("created_at");
  const t = ((data ?? []) as TemplateRow[]).find((r) => visible.has(r.category_id) && (!platform || showsIn(r.platforms, platform))) ?? null;
  return t ? { data: imageDto(t, visible.get(t.category_id)!.slug) } : null;
}

type SlotRow = { group_key: string; slot_key: string; title: string | null; description: string | null; media_path: string | null; media_type: string; sort_order: number; updated_at: string; platforms?: Platform[] };

/** Active home-screen slots for the asking app, grouped by group_key, each group in admin order. Inactive slots are left out. */
export async function homePayload(group?: string, platform?: Platform, mediaType?: "image" | "video") {
  const db = adminClient();
  const rows = await withPlatforms((cols) => selectAll<SlotRow>((a, b) => {
    let q = db.from("home_slots").select(cols).eq("is_active", true);
    if (group) q = q.eq("group_key", group);
    return q.order("group_key").order("sort_order").order("slot_key").range(a, b) as never;
  }), "group_key,slot_key,title,description,media_path,media_type,sort_order,updated_at");
  const data: Record<string, Record<string, unknown>[]> = {};
  for (const r of rows) {
    if (!r.media_path) continue; // nothing the app could show
    if (mediaType && r.media_type !== mediaType) continue;
    if (platform && !showsIn(r.platforms, platform)) continue;
    (data[r.group_key] ??= []).push({
      slot_key: r.slot_key,
      title: r.title ?? undefined,
      description: r.description ?? undefined,
      media_path: r.media_path,
      media_url: url(r.media_path),
      media_type: r.media_type,
      sort_order: r.sort_order,
      updated_at: r.updated_at,
    });
  }
  return { data };
}
