import { requirePermission } from "@/lib/auth";
import { adjustDeviceTokens } from "@/actions/devices";
import { apiError, fromResult, handle, readJson } from "@/lib/admin-api";

type Ctx = RouteContext<"/api/admin/devices/[deviceId]/coins">;

// POST /api/admin/devices/:deviceId/coins   { "delta": 50, "reason": "Support gift" }
//   delta > 0 adds coins, delta < 0 removes them (never below 0). Returns { balance }.
//   The device must already exist (the app has been opened on it once); otherwise 404.
export async function POST(request: Request, ctx: Ctx) {
  return handle(async () => {
    await requirePermission("devices:write");
    const body = await readJson(request);
    if (!body) return apiError(400, "INVALID_JSON", "Send a JSON object body.");
    const device_id = (await ctx.params).deviceId;
    return fromResult(await adjustDeviceTokens({ device_id, delta: Number(body.delta), reason: String(body.reason ?? "") }));
  });
}
