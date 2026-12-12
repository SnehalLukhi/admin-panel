import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { saveTemplate } from "@/actions/templates";
import { apiError, apiOk, fromResult, handle, readJson, resolveId } from "@/lib/admin-api";

type Ctx = RouteContext<"/api/admin/categories/[id]/items">;
const paging = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });

// GET  -> items of the category incl. drafts/disabled (paginated)
// POST -> create an item in the category
export async function GET(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:write");
    const categoryId = await resolveId("categories", (await ctx.params).id);
    if (!categoryId) return apiError(404, "NOT_FOUND", "Category not found.");
    const p = paging.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!p.success) return apiError(400, "VALIDATION_ERROR", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    const { page, limit } = p.data;
    const { data, count, error } = await adminClient().from("templates").select("*", { count: "exact" }).eq("category_id", categoryId).order("sort_order").range((page - 1) * limit, page * limit - 1);
    if (error) return apiError(500, "INTERNAL_ERROR", error.message);
    return apiOk({ items: data, page, limit, total: count ?? 0, totalPages: Math.max(Math.ceil((count ?? 0) / limit), 1) });
  });
}

export async function POST(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("content:write");
    const categoryId = await resolveId("categories", (await ctx.params).id);
    if (!categoryId) return apiError(404, "NOT_FOUND", "Category not found.");
    const body = await readJson(request);
    if (!body) return apiError(400, "INVALID_JSON", "Send a JSON object body.");
    const { id: _ignored, ...input } = body;
    void _ignored;
    return fromResult(await saveTemplate({ ...input, category_id: categoryId } as Parameters<typeof saveTemplate>[0]), 201);
  });
}
