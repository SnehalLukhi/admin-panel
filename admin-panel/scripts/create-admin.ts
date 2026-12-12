/**
 * Creates (or promotes) an admin account. Needed once to get the first super admin; afterwards use
 * Admins & roles inside the panel.
 *
 *   npm run create-admin -- you@example.com "a-long-password" "Your Name"
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
config();

async function main() {
  const [email, password, fullName = ""] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Usage: npm run create-admin -- <email> <password (10+ chars)> ["Full name"]');
    process.exit(1);
  }
  if (password.length < 10) throw new Error("Use a password of at least 10 characters.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");

  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  let userId: string | undefined;
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
  if (created.error) {
    // already exists: find it and reset the password
    const list = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existing = list.data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (!existing) throw created.error;
    userId = existing.id;
    const upd = await db.auth.admin.updateUserById(userId, { password, email_confirm: true });
    if (upd.error) throw upd.error;
    console.log("User already existed: password updated.");
  } else {
    userId = created.data.user.id;
  }
  const { error } = await db.from("admin_profiles").upsert({ id: userId, email, full_name: fullName || null, role: "super_admin", is_active: true });
  if (error) throw error;
  console.log(`Super admin ready: ${email}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
