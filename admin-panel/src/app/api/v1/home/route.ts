import { NextResponse } from "next/server";
import { z } from "zod";
import { homePayload } from "@/lib/catalog";
import { cacheHeaders, checkCatalogKey, platformOf } from "@/lib/catalog-auth";

// GET /api/v1/home[?group=home_images][&type=video|image] -> active home-screen content (home, intro, premium ... groups) for the asking app, in admin order.
const query = z.object({ group: z.string().regex(/^[a-z0-9_]{2,40}$/).optional(), type: z.enum(["image", "video"]).optional() });

export async function GET(request: Request) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  const q = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return NextResponse.json({ error: { code: "INVALID_QUERY", message: "group must be lowercase letters, numbers and _" } }, { status: 400 });
  return NextResponse.json(await homePayload(q.data.group, platformOf(request), q.data.type), { headers: cacheHeaders });
}
