import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { checkCatalogKey } from "@/lib/catalog-auth";

// GET /api/v1/coin-costs  (x-api-key) -> { data: { hairstyle: 1, ai_photography: 1, ... } }
// Used by the app backend to charge the price set in the admin panel (Credits page / PATCH /api/admin/coin-costs/:key).
export async function GET(request: Request) {
  const denied = checkCatalogKey(request);
  if (denied) return denied;
  const { data, error } = await adminClient().from("ai_features").select("key,token_cost");
  if (error) return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Could not load costs" } }, { status: 500 });
  return NextResponse.json({ data: Object.fromEntries((data ?? []).map((f) => [f.key, f.token_cost])) }, { headers: { "Cache-Control": "no-store" } });
}
