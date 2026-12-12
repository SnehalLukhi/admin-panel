import { NextResponse } from "next/server";
import { z } from "zod";
import { imagesPayload } from "@/lib/catalog";
import { cacheHeaders, checkCatalogKey, notFound, platformOf } from "@/lib/catalog-auth";

const query = z.object({
  category: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(request: Request) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") } }, { status: 400 });
  }
  const body = await imagesPayload({ ...parsed.data, platform: platformOf(request) });
  return body ? NextResponse.json(body, { headers: cacheHeaders }) : notFound("CATEGORY_NOT_FOUND", "Category not found");
}
