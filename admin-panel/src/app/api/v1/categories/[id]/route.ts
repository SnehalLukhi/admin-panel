import { NextResponse } from "next/server";
import { categoryPayload } from "@/lib/catalog";
import { cacheHeaders, checkCatalogKey, notFound, platformOf } from "@/lib/catalog-auth";

export async function GET(request: Request, ctx: RouteContext<"/api/v1/categories/[id]">) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = /^[A-Za-z0-9_-]{1,64}$/.test(id) ? await categoryPayload(id, platformOf(request)) : null;
  return body ? NextResponse.json(body, { headers: cacheHeaders }) : notFound("CATEGORY_NOT_FOUND", "Category not found");
}
