import { NextResponse } from "next/server";
import { categoriesPayload } from "@/lib/catalog";
import { cacheHeaders, checkCatalogKey, platformOf } from "@/lib/catalog-auth";

export async function GET(request: Request) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  return NextResponse.json(await categoriesPayload(platformOf(request)), { headers: cacheHeaders });
}
