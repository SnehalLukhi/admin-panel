"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { isFullyConfigured } from "@/lib/env";
import { getSession } from "@/lib/auth";

export type LoginState = { error?: string };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isFullyConfigured()) return { error: "Supabase is not configured. Copy .env.example to .env.local and fill it in." };
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: "Invalid email or password." };

  const { data: profile } = await adminClient().from("admin_profiles").select("is_active,role").eq("id", data.user.id).maybeSingle();
  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { error: "This account is not an active admin. Ask a super admin for access." };
  }
  await audit({ userId: data.user.id, email }, { action: "login", entity: "session", summary: "Signed in" });
  redirect("/");
}

export async function signOut() {
  const session = await getSession();
  const supabase = await createClient();
  await supabase.auth.signOut();
  if (session) await audit(session, { action: "logout", entity: "session", summary: "Signed out" });
  redirect("/login");
}
