/**
 * One-time (re-runnable) import of the EXISTING AI Photography catalog into this panel's Supabase database.
 *
 *   npm run import:reference                 # import categories, templates, hair colours, home content
 *   npm run import:reference -- --dry-run    # only print what would be imported
 *   npm run import:reference -- --upload     # also copy the local image/video files into Supabase Storage
 *
 * Safety:
 *  - The reference project (../backend, ../New Json) is only READ. Nothing there is modified, seeded or deleted.
 *  - MongoDB is not touched.
 *  - Insert-only: rows that already exist (same slug) are left exactly as they are, so re-running never
 *    overwrites edits made in the panel.
 *
 * It mirrors how backend/scripts/seed.js builds the catalog (same ids, names, prompts, order and preview paths).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
config();

const args = new Set(process.argv.slice(2));
const refArg = process.argv.find((a) => a.startsWith("--ref="))?.slice(6);
const DRY = args.has("--dry-run");
const UPLOAD = args.has("--upload");
const REF = path.resolve(refArg ?? path.join(process.cwd(), ".."));
const JSON_DIR = path.join(REF, "New Json");
const BACKEND = path.join(REF, "backend");
const PUBLIC = path.join(BACKEND, "public");
const IMAGES_DIR = path.join(PUBLIC, "Images");

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const readJson = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const norm = (n: string) => n.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "");
const toPath = (u: string) => {
  try {
    const url = new URL(u);
    return url.pathname + url.search;
  } catch {
    return u.startsWith("/") ? u : `/${u}`;
  }
};
const gender = (g: unknown) => (g === "male" || g === "female" || g === "all" ? (g as string) : null);

// public/Images/<folder>/<template name>.jpg -> "/Images/<folder>/<file>" (same matching as the backend seed)
function folderResolver(folder?: string) {
  const dir = folder && path.join(IMAGES_DIR, folder);
  if (!dir || !fs.existsSync(dir)) return () => undefined as string | undefined;
  const files = new Map(fs.readdirSync(dir).map((f) => [norm(f), f]));
  const urlFolder = folder.split("/").map(encodeURIComponent).join("/");
  return (name: string) => {
    const f = files.get(norm(name));
    return f ? `/Images/${urlFolder}/${encodeURIComponent(f)}` : undefined;
  };
}
const IMAGE_FOLDERS: Record<string, string> = { "80s_90s": "80s & 90s", cartoon_yourself: "Cartoon", linkedin_headshot: "Linkedin Headshot", old_money: "Old Money", top_carousel: "Top Carousel" };

const MODULE_OF: Record<string, string> = {
  "80s_90s": "ai_photography", linkedin_headshot: "ai_photography", old_money: "ai_photography",
  cartoon_yourself: "cartoon", ai_skin_enhancement: "skin", top_carousel: "carousel",
};

interface Cat { slug: string; module_key: string; parent?: string; is_group?: boolean; name: string; description?: string; subtitle?: string; gender?: string | null; media_path?: string; media_type?: string; timing_seconds?: number; image_path?: string }
interface Tpl { category: string; slug: string; name: string; preview_path?: string; before_path?: string; gender?: string | null; aspect_ratio?: string; cost_coins?: number; num_inputs?: number; min_people?: number; prompt?: string; negative_prompt?: string; style_title_prompt?: string; style_desc_prompt?: string; value?: string; color?: string; sub_title?: string; description?: string }

const cats: Cat[] = [];
const tpls: Tpl[] = [];
const slots: Row[] = [];

async function build() {
  const require = createRequire(import.meta.url);
  const hairDir = path.join(BACKEND, "src/hair");
  const { getImagesFromFolders } = require(path.join(hairDir, "utils/hairApi/imageService.js"));
  const { getVideosFromFolders } = require(path.join(hairDir, "utils/hairApi/videoService.js"));
  const { mp4Duration } = await import(pathToFileURL(path.join(BACKEND, "src/utils/mp4.js")).href);
  const folders = getImagesFromFolders() as Record<string, Row[]>;
  const groupsFile = path.join(BACKEND, "config/categories.json");
  const groups: Row[] = fs.existsSync(groupsFile) ? readJson(groupsFile).groups ?? [] : [];
  const childMeta = new Map<string, { parent: string; name: string; subTitle?: string }>();
  for (const g of groups) for (const ch of g.children) childMeta.set(ch.id, { parent: g.id, name: ch.name, subTitle: ch.subTitle });
  const groupModule: Record<string, string> = { ai_photography: "ai_photography", hairstyle: "hairstyle", fun: "fun" };

  // groups first
  for (const g of groups) cats.push({ slug: g.id, module_key: groupModule[g.id] ?? "ai_photography", is_group: true, name: g.name });

  const hairPath = (p?: string) => (p ? `/hair${p}` : undefined);
  const FOLDER_CATEGORIES = [
    { id: "ai_beard_styling", name: "AI Beard Styling", module: "beard", gender: "male", from: "Beard" },
    { id: "hairstyle_men", name: "Men", module: "hairstyle", gender: "male", from: "Home", sub: "Men_Hairstyles" },
    { id: "hairstyle_women", name: "Women", module: "hairstyle", gender: "female", from: "Home", sub: "Women_Hairstyles" },
    { id: "hairstyle_baby", name: "Baby", module: "hairstyle", from: "Home", sub: "Children_Hairstyles" },
    { id: "fun_men", name: "Men", module: "fun", gender: "male", from: "Fun", sub: "Men" },
    { id: "fun_women", name: "Women", module: "fun", gender: "female", from: "Fun", sub: "Women" },
    { id: "fun_baby", name: "Baby", module: "fun", from: "Fun", sub: "Baby" },
  ];
  const folderIds = new Set(FOLDER_CATEGORIES.map((d) => d.id));

  // JSON catalogs (collections go last, like the backend seed)
  const files = fs.readdirSync(JSON_DIR).filter((f) => f.endsWith("_templates.json")).sort();
  const isCollection = (f: string) => /home_top_row|top_carousel/.test(f);
  files.sort((a, b) => Number(isCollection(a)) - Number(isCollection(b)) || a.localeCompare(b));
  let hairColors: Row[] = [];
  for (const f of files) {
    const json = readJson(path.join(JSON_DIR, f));
    for (const c of json.categories ?? []) {
      if (folderIds.has(c.id)) {
        if (c.id === "hairstyle_men" && c.colors?.length) hairColors = c.colors;
        continue; // the app serves these from the hair image folders (handled below)
      }
      const meta = childMeta.get(c.id);
      cats.push({ slug: c.id, module_key: MODULE_OF[c.id] ?? "ai_photography", parent: meta?.parent, is_group: c.id === "top_carousel", name: meta?.name ?? c.name, subtitle: meta?.subTitle, gender: gender(c.gender) });
      const imageFor = folderResolver(IMAGE_FOLDERS[c.id]);
      for (const t of c.templates ?? []) {
        tpls.push({
          category: c.id, slug: t.id, name: t.name, preview_path: imageFor(t.name) ?? toPath(t.preview_url), gender: gender(t.gender),
          aspect_ratio: t.aspect_ratio ?? json.global?.output?.default_aspect_ratio ?? "9:16", cost_coins: t.cost_coins, num_inputs: t.num_inputs, min_people: t.min_people,
          prompt: t.prompt, negative_prompt: t.negative_prompt, style_title_prompt: t.style_title_prompt, style_desc_prompt: t.style_desc_prompt, sub_title: t.subTitle,
          value: c.id === "cartoon_yourself" ? t.id : undefined, // the id IS the AILab animation type
        });
      }
    }
  }

  // hair folder categories (Beard / Hairstyle / Fun)
  for (const def of FOLDER_CATEGORIES) {
    const meta = childMeta.get(def.id);
    cats.push({ slug: def.id, module_key: def.module, parent: meta?.parent, name: meta?.name ?? def.name, gender: def.gender ?? null });
    const rows = (folders[def.from] ?? []).filter((i) => (def.sub ? i.subCategory === def.sub : true) && i.value !== "common_image");
    for (const i of rows) {
      tpls.push({
        category: def.id,
        slug: `${def.id}_${i.value ? `${i.value}_` : ""}${i._id}`.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 120),
        name: i.title, preview_path: hairPath(i.afterImage || i.image), before_path: hairPath(i.beforeImage), value: i.value || i.hairstyle,
        color: def.from === "Fun" ? i.hairColor : undefined, description: i.description, gender: def.gender ?? null, cost_coins: i.cost_coins, aspect_ratio: "9:16",
      });
    }
  }

  // hair colours become the "Hair Colors" module
  if (!hairColors.length) hairColors = (folders.Home ?? []).filter((i) => i.subCategory === "Haircolor").map((i) => ({ id: i.value, name: i.title, prompt: "" }));
  if (hairColors.length) {
    cats.push({ slug: "hair_colors", module_key: "hair_colors", name: "Hair Colors" });
    for (const c of hairColors) tpls.push({ category: "hair_colors", slug: String(c.id), name: c.name, value: String(c.id), prompt: c.prompt, cost_coins: 0 });
  }

  // Top Carousel entries (main.json + <id>_templates.json)
  const carouselDir = path.join(JSON_DIR, "Top Caraosel");
  const mainFile = path.join(carouselDir, "main.json");
  if (fs.existsSync(mainFile)) {
    const entries: Row[] = readJson(mainFile).data ?? [];
    const base = path.join(IMAGES_DIR, "Top Carousel");
    for (const m of entries) {
      const dirName = fs.existsSync(base) ? fs.readdirSync(base, { withFileTypes: true }).find((d) => d.isDirectory() && [norm(m.name), norm(m.id)].includes(norm(d.name)))?.name : undefined;
      const imageFor = folderResolver(dirName ? `Top Carousel/${dirName}` : undefined);
      const previewPath = toPath(m.preview_url);
      const video = path.join(PUBLIC, decodeURIComponent(previewPath));
      const timing = /\.(mp4|mov|m4v)$/i.test(previewPath) && fs.existsSync(video) ? mp4Duration(video) : undefined;
      cats.push({ slug: m.id, module_key: "carousel", parent: "top_carousel", name: m.name, subtitle: m.subTitle, media_path: previewPath, media_type: /\.(mp4|webm|mov|m4v)$/i.test(previewPath) ? "video" : "image", timing_seconds: timing ?? 3 });
      const tFile = path.join(carouselDir, `${m.id}_templates.json`);
      const cat = fs.existsSync(tFile) ? (readJson(tFile).categories ?? []).find((c: Row) => c.id === m.id) : null;
      for (const t of cat?.templates ?? []) {
        tpls.push({
          category: m.id, slug: t.id, name: t.name, preview_path: imageFor(t.name) ?? toPath(t.preview_url), gender: gender(t.gender), aspect_ratio: t.aspect_ratio ?? "9:16",
          cost_coins: t.cost_coins, num_inputs: t.num_inputs, min_people: t.min_people, prompt: t.prompt, style_title_prompt: t.style_title_prompt, style_desc_prompt: t.style_desc_prompt,
        });
      }
    }
  }

  // Home / intro / premium content (folders + imagesMetadata.js)
  const videos = getVideosFromFolders() as Record<string, Row[]>;
  const GROUP_KEY: Record<string, string> = { HomeImages: "home_images", IntroImages: "intro_images", HomeVideo: "home_videos", IntroVideo: "intro_videos", PremiumVideo: "premium_videos", get_coins: "get_coins_videos", pro: "pro_videos" };
  for (const [cat, items] of Object.entries(videos)) {
    const group = GROUP_KEY[cat] ?? cat.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    items.forEach((it, i) =>
      slots.push({ group_key: group, slot_key: it.title, title: it.header || null, description: it.description || null, media_path: `/hair${it.url}`, media_type: /\.(mp4|webm|mov|mkv)$/i.test(it.url) ? "video" : "image", sort_order: i }),
    );
  }
}

// ------------------------------------------------------------------ write
const LIMITS = { image: 10 * 1024 * 1024, video: 50 * 1024 * 1024 };
const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };

async function main() {
  if (!fs.existsSync(JSON_DIR) || !fs.existsSync(BACKEND)) throw new Error(`Reference project not found at ${REF} (expected "New Json" and "backend"). Use --ref=<path>.`);
  await build();

  const perModule = new Map<string, number>();
  for (const t of tpls) perModule.set(cats.find((c) => c.slug === t.category)!.module_key, (perModule.get(cats.find((c) => c.slug === t.category)!.module_key) ?? 0) + 1);
  console.log(`Reference: ${REF}`);
  console.log(`Found ${cats.length} categories, ${tpls.length} templates, ${slots.length} home items`);
  for (const [m, n] of perModule) console.log(`  ${m.padEnd(16)} ${n} templates`);
  if (DRY) return console.log("Dry run: nothing written.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error: chk } = await db.from("modules").select("key").limit(1);
  if (chk) throw new Error(`Cannot read the "modules" table (${chk.message}). Run supabase/migrations/*.sql first.`);

  // optional: copy files into Storage and rewrite their paths
  const stored = new Map<string, string>();
  async function storagePath(legacy: string | undefined): Promise<string | undefined> {
    if (!legacy || !UPLOAD) return legacy;
    if (stored.has(legacy)) return stored.get(legacy);
    const rel = decodeURIComponent(legacy).replace(/^\/+/, "");
    const local = path.join(PUBLIC, rel);
    if (!fs.existsSync(local)) return legacy;
    const ext = path.extname(local).slice(1).toLowerCase();
    const mime = MIME[ext];
    const kind = mime?.startsWith("video") ? "video" : "image";
    const size = fs.statSync(local).size;
    if (!mime || size > LIMITS[kind]) {
      console.warn(`  skip upload (${!mime ? "unsupported type" : "too large"}): ${legacy}`);
      return legacy;
    }
    const dest = `imported/${rel.replace(/[^A-Za-z0-9._/-]+/g, "-")}`;
    const { error } = await db.storage.from("media").upload(dest, fs.readFileSync(local), { contentType: mime, upsert: true, cacheControl: "31536000" });
    if (error) {
      console.warn(`  upload failed (${error.message}): ${legacy}`);
      return legacy;
    }
    await db.from("media_assets").upsert({ path: dest, name: path.basename(local), kind, mime, size_bytes: size, folder: "imported" }, { onConflict: "path" });
    stored.set(legacy, dest);
    return dest;
  }

  if (UPLOAD) {
    const all = new Set<string>();
    for (const t of tpls) [t.preview_path, t.before_path].forEach((p) => p && all.add(p));
    for (const c of cats) c.media_path && all.add(c.media_path);
    for (const s of slots) s.media_path && all.add(s.media_path);
    console.log(`Uploading ${all.size} files to Storage…`);
    const queue = [...all];
    let done = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { for (let p = queue.pop(); p; p = queue.pop()) { await storagePath(p); if (++done % 25 === 0) console.log(`  ${done}/${all.size}`); } }));
  }

  // modules must exist for every category
  const { data: mods } = await db.from("modules").select("key");
  const known = new Set((mods ?? []).map((m) => m.key as string));
  for (const c of cats) if (!known.has(c.module_key)) throw new Error(`Module "${c.module_key}" is missing. Run migration 0002_seed_config.sql.`);

  // categories: groups and top-level first, then children; insert-only
  const idBySlug = new Map<string, string>();
  const slugsNow = async () => {
    const { data } = await db.from("categories").select("id,slug");
    for (const r of data ?? []) idBySlug.set(r.slug as string, r.id as string);
  };
  await slugsNow();
  const order = new Map<string, number>();
  const rowFor = async (c: Cat) => {
    const n = order.get(c.module_key) ?? 0;
    order.set(c.module_key, n + 1);
    return {
      slug: c.slug, module_key: c.module_key, parent_id: c.parent ? idBySlug.get(c.parent) ?? null : null, is_group: !!c.is_group, name: c.name, description: c.description ?? null,
      subtitle: c.subtitle ?? null, gender: c.gender ?? null, image_path: await storagePath(c.image_path) ?? null, media_path: (await storagePath(c.media_path)) ?? null,
      media_type: c.media_type ?? null, timing_seconds: c.timing_seconds ?? null, sort_order: n, is_active: true, is_published: true,
    };
  };
  for (const pass of [(c: Cat) => !c.parent, (c: Cat) => !!c.parent]) {
    const rows = [];
    for (const c of cats.filter(pass)) rows.push(await rowFor(c));
    const { error } = await db.from("categories").upsert(rows, { onConflict: "slug", ignoreDuplicates: true });
    if (error) throw error;
    await slugsNow();
  }

  // templates: insert-only, in batches
  const sort = new Map<string, number>();
  const trows = [];
  for (const t of tpls) {
    const category_id = idBySlug.get(t.category);
    if (!category_id) throw new Error(`Category ${t.category} was not created`);
    const n = sort.get(category_id) ?? 0;
    sort.set(category_id, n + 1);
    const mod = cats.find((c) => c.slug === t.category)!.module_key;
    trows.push({
      category_id, slug: t.slug, name: t.name, description: t.description ?? null, preview_path: (await storagePath(t.preview_path)) ?? null, before_path: (await storagePath(t.before_path)) ?? null,
      gender: t.gender ?? null, aspect_ratio: t.aspect_ratio ?? "9:16", cost_coins: t.cost_coins ?? (mod === "hair_colors" ? 0 : 10), num_inputs: t.num_inputs ?? 1, min_people: t.min_people ?? 1,
      prompt: t.prompt ?? null, negative_prompt: t.negative_prompt ?? null, style_title_prompt: t.style_title_prompt ?? null, style_desc_prompt: t.style_desc_prompt ?? null,
      value: t.value ?? null, color: t.color ?? null, sub_title: t.sub_title ?? null, sort_order: n, is_active: true, is_published: true,
    });
  }
  for (let i = 0; i < trows.length; i += 200) {
    const { error } = await db.from("templates").upsert(trows.slice(i, i + 200), { onConflict: "category_id,slug", ignoreDuplicates: true });
    if (error) throw error;
  }

  const srows = [];
  for (const s of slots) srows.push({ ...s, media_path: (await storagePath(s.media_path)) ?? null, is_active: true });
  if (srows.length) {
    const { error } = await db.from("home_slots").upsert(srows, { onConflict: "group_key,slot_key", ignoreDuplicates: true });
    if (error) throw error;
  }

  await db.from("audit_logs").insert({ action: "import", entity: "catalog", summary: `Imported reference catalog: ${cats.length} categories, ${tpls.length} templates, ${slots.length} home items${UPLOAD ? ", files uploaded" : ""}` });
  const [c, t] = await Promise.all([db.from("categories").select("id", { count: "exact", head: true }), db.from("templates").select("id", { count: "exact", head: true })]);
  console.log(`Done. Database now has ${c.count} categories and ${t.count} templates.`);
  if (!UPLOAD) console.log("Media still points at the legacy paths: set NEXT_PUBLIC_LEGACY_MEDIA_BASE_URL to the backend/CDN host, or re-run with --upload to copy files into Storage.");
}

main().catch((e) => {
  console.error("Import failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
