import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { isMongoConfigured, listDevices } from "@/lib/mongo";
import { apiError, apiOk, handle } from "@/lib/admin-api";

const query = z.object({
  q: z.string().trim().max(128).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// GET /api/admin/devices?q=<part of device id>&page=&limit=  -> devices that have used the app, with their coin balance
export async function GET(request: Request) {
  return handle(async () => {
    await requirePermission("devices:write");
    if (!isMongoConfigured()) return apiError(503, "BACKEND_NOT_CONNECTED", "The backend database is not connected.");
    const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) return apiError(400, "VALIDATION_ERROR", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    const { items, total } = await listDevices(parsed.data);
    return apiOk({ items, total, page: parsed.data.page, limit: parsed.data.limit });
  });
}
