import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv, supabaseUrl } from "@/lib/env";

// The schema lives in supabase/migrations; row shapes are typed at the call sites (see lib/types.ts).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, "public", "public", any, any>;

let client: Db | null = null;

/**
 * Service-role client: bypasses RLS. Server only (guarded by "server-only").
 * Only call it after `requirePermission()` / `requireSession()` has authorised the request.
 */
export function adminClient(): Db {
  if (!serverEnv.serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  client ??= createClient(supabaseUrl, serverEnv.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  }) as Db;
  return client;
}
