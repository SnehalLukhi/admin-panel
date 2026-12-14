import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { selectAll } from "@/lib/db-utils";
import { saveCategory } from "@/actions/categories";
import { apiError, apiOk, fromResult, handle, readJson } from "@/lib/admin-api";

// GET  /api/admin/categories  -> every category incl. drafts/disabled (admin view)
// POST /api/admin/categories  -> create
export async function GET() {
  return handle(async () => {
    await requirePermission("content:write");
    try {
      // Paged: Supabase returns at most 1000 rows per request.
      return apiOk(await selectAll((a, b) => adminClient().from("categories").select("*").order("module_key").order("sort_order").order("id").range(a, b)));
    } catch (e) {
      return apiError(500, "INTERNAL_ERROR", (e as Error).message);
    }
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    await requirePermission("content:write");
    const body = await readJson(request);
    if (!body) return apiError(400, "INVALID_JSON", "Send a JSON object body.");
    const { id: _ignored, ...input } = body;
    void _ignored;
    return fromResult(await saveCategory(input as Parameters<typeof saveCategory>[0]), 201);
  });
}
