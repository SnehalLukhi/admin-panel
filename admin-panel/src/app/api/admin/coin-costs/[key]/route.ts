import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { saveAiFeature } from "@/actions/config";
import { apiError, apiOk, fromResult, handle, readJson } from "@/lib/admin-api";
import type { AiFeature } from "@/lib/types";

type Ctx = RouteContext<"/api/admin/coin-costs/[key]">;

// PATCH /api/admin/coin-costs/:key   { "token_cost": 5 }  -> coins charged for one image of this feature
export async function PATCH(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("config:write");
    const body = await readJson(request);
    if (!body || typeof body.token_cost !== "number") return apiError(400, "VALIDATION_ERROR", "Send { \"token_cost\": <whole number> }.");
    const { data: cur } = await adminClient().from("ai_features").select("*").eq("key", (await ctx.params).key).maybeSingle<AiFeature>();
    if (!cur) return apiError(404, "NOT_FOUND", "AI feature not found.");
    const res = await saveAiFeature({ ...cur, allowed_formats: cur.allowed_formats as never, token_cost: body.token_cost });
    return res.ok ? apiOk({ key: cur.key, token_cost: body.token_cost }) : fromResult(res);
  });
}
