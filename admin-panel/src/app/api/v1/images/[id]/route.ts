import { NextResponse } from "next/server";
import { imagePayload } from "@/lib/catalog";
import { cacheHeaders, checkCatalogKey, notFound, platformOf } from "@/lib/catalog-auth";

export async function GET(request: Request, ctx: RouteContext<"/api/v1/images/[id]">) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = /^[A-Za-z0-9_-]{1,120}$/.test(id) ? await imagePayload(id, platformOf(request)) : null;
  return body ? NextResponse.json(body, { headers: cacheHeaders }) : notFound("IMAGE_NOT_FOUND", "Image not found");
}
