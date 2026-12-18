import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { apiError, apiOk, handle } from "@/lib/admin-api";

// GET /api/admin/coin-costs -> coins charged per generated image, for each AI feature
//   (a template can also carry its own price: PATCH /api/admin/items/:id { "cost_coins": 15 })
export async function GET() {
  return handle(async () => {
    await requirePermission("config:write");
    const { data, error } = await adminClient().from("ai_features").select("key,name,token_cost,is_enabled").order("key");
    if (error) return apiError(500, "INTERNAL_ERROR", error.message);
    return apiOk(data);
  });
}
