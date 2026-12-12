import "server-only";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";

const digest = (s: string) => crypto.createHash("sha256").update(s).digest();

/** x-api-key check for the mobile catalog API. Returns an error response, or null when allowed. */
export function checkCatalogKey(request: Request): NextResponse | null {
  const key = serverEnv.catalogApiKey;
  if (!key) return NextResponse.json({ error: { code: "CATALOG_DISABLED", message: "Catalog API is disabled" } }, { status: 503 });
  const given = request.headers.get("x-api-key") ?? "";
  if (!crypto.timingSafeEqual(digest(given), digest(key))) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Invalid API key" } }, { status: 401 });
  }
  return null;
}

export const cacheHeaders = { "Cache-Control": "public, max-age=30", Vary: "x-api-key, x-platform" };

/** App platform asking for the catalog: `?platform=android|ios` or the `x-platform` header. Unknown/missing = no filter. */
export function platformOf(request: Request): "android" | "ios" | undefined {
  const v = (new URL(request.url).searchParams.get("platform") ?? request.headers.get("x-platform") ?? "").toLowerCase();
  return v === "android" || v === "ios" ? v : undefined;
}
export const notFound = (code: string, message: string) => NextResponse.json({ error: { code, message } }, { status: 404 });
