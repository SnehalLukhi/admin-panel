import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { deleteCategory, saveCategory } from "@/actions/categories";
import { apiError, apiOk, fromResult, handle, readJson, resolveId } from "@/lib/admin-api";
import type { CategoryRow } from "@/lib/types";

type Ctx = RouteContext<"/api/admin/categories/[id]">;

async function load(idOrSlug: string) {
  const id = await resolveId("categories", idOrSlug);
  if (!id) return null;
  const { data } = await adminClient().from("categories").select("*").eq("id", id).maybeSingle<CategoryRow>();
  return data;
}

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:write");
    const row = await load((await ctx.params).id);
    return row ? apiOk(row) : apiError(404, "NOT_FOUND", "Category not found.");
  });
}

// PUT and PATCH both accept a partial body: omitted fields keep their current value.
async function update(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:write");
    const body = await readJson(request);
    if (!body) return apiError(400, "INVALID_JSON", "Send a JSON object body.");
    const cur = await load((await ctx.params).id);
    if (!cur) return apiError(404, "NOT_FOUND", "Category not found.");
    const { id: _i, slug: _s, module_key: _m, ...patch } = body;
    void _i; void _s; void _m; // identity fields cannot be changed
    const merged = {
      module_key: cur.module_key, parent_id: cur.parent_id, is_group: cur.is_group, name: cur.name, description: cur.description, subtitle: cur.subtitle,
      gender: cur.gender, image_path: cur.image_path, media_path: cur.media_path, media_type: cur.media_type, timing_seconds: cur.timing_seconds,
      is_active: cur.is_active, is_published: cur.is_published, platforms: cur.platforms, ...patch, id: cur.id,
    };
    const res = await saveCategory(merged as Parameters<typeof saveCategory>[0]);
    return res.ok ? apiOk(await load(cur.id)) : fromResult(res);
  });
}
export const PATCH = update;
export const PUT = update;

// DELETE /api/admin/categories/:id            -> refuses when it still has sub-categories or items
// DELETE /api/admin/categories/:id?cascade=1  -> also deletes its items
export async function DELETE(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:delete");
    const id = await resolveId("categories", (await ctx.params).id);
    if (!id) return apiError(404, "NOT_FOUND", "Category not found.");
    const cascade = new URL(request.url).searchParams.get("cascade") === "1";
    const res = await deleteCategory(id, { deleteTemplates: cascade });
    return res.ok ? apiOk({ deleted: true }) : fromResult(res);
  });
}
