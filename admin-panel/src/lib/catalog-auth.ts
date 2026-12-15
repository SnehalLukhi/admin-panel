import "server-only";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import type { Platform } from "@/lib/types";

const digest = (s: string) => crypto.createHash("sha256").update(s).digest();
const same = (a: string, b: string) => crypto.timingSafeEqual(digest(a), digest(b));

/** Which app backend a key belongs to: CATALOG_API_KEY = Android (the existing one), CATALOG_API_KEY_IOS = iOS (optional). */
function keyPlatform(given: string): Platform | null {
  const android = serverEnv.catalogApiKey;
  const ios = serverEnv.catalogApiKeyIos;
  // Both compared every time, so the answer time does not reveal which key matched.
  const isAndroid = !!android && same(given, android);
  const isIos = !!ios && same(given, ios);
  return isAndroid ? "android" : isIos ? "ios" : null;
}

/** x-api-key check for the mobile catalog API. Returns an error response, or null when allowed. */
export function checkCatalogKey(request: Request): NextResponse | null {
  if (!serverEnv.catalogApiKey && !serverEnv.catalogApiKeyIos) {
    return NextResponse.json({ error: { code: "CATALOG_DISABLED", message: "Catalog API is disabled" } }, { status: 503 });
  }
  if (!keyPlatform(request.headers.get("x-api-key") ?? "")) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Invalid API key" } }, { status: 401 });
  }
  return null;
}

export const cacheHeaders = { "Cache-Control": "public, max-age=30", Vary: "x-api-key, x-platform" };

/**
 * App platform asking for the catalog: `?platform=android|ios` or the `x-platform` header when given,
 * otherwise the platform of the API key (the existing Android key gets Android content).
 */
export function platformOf(request: Request): Platform | undefined {
  const v = (new URL(request.url).searchParams.get("platform") ?? request.headers.get("x-platform") ?? "").toLowerCase();
  if (v === "android" || v === "ios") return v;
  return keyPlatform(request.headers.get("x-api-key") ?? "") ?? undefined;
}
export const notFound = (code: string, message: string) => NextResponse.json({ error: { code, message } }, { status: 404 });
