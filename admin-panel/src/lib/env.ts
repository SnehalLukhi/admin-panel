// Public values are inlined by Next at build time; secrets are only read on the server.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export const serverEnv = {
  get serviceRoleKey() {
    return process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  },
  get catalogApiKey() {
    return process.env.CATALOG_API_KEY ?? "";
  },
  get mongoUri() {
    return process.env.MONGODB_URI ?? "";
  },
  get mongoDb() {
    return process.env.MONGODB_DB ?? "hair-backend";
  },
  /** Optional: URL + key of the small bridge service running next to the backend's MongoDB (see /bridge). */
  get bridgeUrl() {
    return (process.env.BRIDGE_URL ?? "").replace(/\/+$/, "");
  },
  get bridgeKey() {
    return process.env.BRIDGE_KEY ?? "";
  },
};

/** Everything the panel needs to start: public keys plus the server-only service-role key. */
export function isFullyConfigured() {
  return isSupabaseConfigured() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}
