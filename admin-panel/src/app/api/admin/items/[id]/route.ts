import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { deleteTemplates, saveTemplate } from "@/actions/templates";
import { apiError, apiOk, fromResult, handle, readJson, resolveId } from "@/lib/admin-api";
import type { TemplateRow } from "@/lib/types";

type Ctx = RouteContext<"/api/admin/items/[id]">;

async function load(idOrSlug: string) {
  const id = await resolveId("templates", idOrSlug);
  if (!id) return null;
  const { data } = await adminClient().from("templates").select("*").eq("id", id).maybeSingle<TemplateRow>();
  return data;
}

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:write");
    const row = await load((await ctx.params).id);
    return row ? apiOk(row) : apiError(404, "NOT_FOUND", "Item not found.");
  });
}

// PUT and PATCH accept a partial body. Sending category_id moves the item to another category.
async function update(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:write");
    const body = await readJson(request);
    if (!body) return apiError(400, "INVALID_JSON", "Send a JSON object body.");
    const cur = await load((await ctx.params).id);
    if (!cur) return apiError(404, "NOT_FOUND", "Item not found.");
    const { id: _i, slug: _s, ...patch } = body;
    void _i; void _s;
    const { sort_order: _o, created_at: _c, updated_at: _u, slug: _sl, ...keep } = cur as unknown as Record<string, unknown>;
    void _o; void _c; void _u; void _sl;
    const res = await saveTemplate({ ...keep, ...patch, id: cur.id } as Parameters<typeof saveTemplate>[0]);
    return res.ok ? apiOk(await load(cur.id)) : fromResult(res);
  });
}
export const PATCH = update;
export const PUT = update;

export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:delete");
    const id = await resolveId("templates", (await ctx.params).id);
    if (!id) return apiError(404, "NOT_FOUND", "Item not found.");
    const res = await deleteTemplates([id]);
    return res.ok ? apiOk({ deleted: true }) : fromResult(res);
  });
}
