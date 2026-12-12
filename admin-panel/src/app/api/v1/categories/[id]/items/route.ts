import { NextResponse } from "next/server";
import { z } from "zod";
import { imagesPayload } from "@/lib/catalog";
import { cacheHeaders, checkCatalogKey, notFound, platformOf } from "@/lib/catalog-auth";

const query = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) });

// GET /api/v1/categories/:id/items  -> published + enabled content of one category (paginated). Same payload as /api/v1/images?category=:id
export async function GET(request: Request, ctx: RouteContext<"/api/v1/categories/[id]/items">) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid category id or paging parameters" } }, { status: 400 });
  }
  const body = await imagesPayload({ ...parsed.data, category: id, platform: platformOf(request) });
  return body ? NextResponse.json(body, { headers: cacheHeaders }) : notFound("CATEGORY_NOT_FOUND", "Category not found");
}
