import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isFullyConfigured } from "@/lib/env";
import { can, type Permission, type Role } from "@/lib/permissions";
import type { AdminProfile } from "@/lib/types";

export interface Session {
  userId: string;
  email: string;
  profile: AdminProfile;
}

/** The signed-in admin (verified with Supabase Auth) and their profile, or null. Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  // Always opt out of static prerendering: the answer depends on the request's cookies (and on runtime env).
  await connection();
  if (!isFullyConfigured()) return null;
  // API clients (Postman, scripts, other services) may send "Authorization: Bearer <supabase access token>" instead of cookies.
  const bearer = (await headers()).get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabase = await createClient();
  const { data } = bearer ? await supabase.auth.getUser(bearer) : await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await adminClient().from("admin_profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!profile || !profile.is_active) return null;
  return { userId: data.user.id, email: data.user.email ?? profile.email, profile: profile as AdminProfile };
});

/** For pages: redirects to /login when not signed in as an active admin. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export class PermissionError extends Error {}

/** For server actions / route handlers: throws unless the signed-in admin holds the permission. */
export async function requirePermission(permission: Permission): Promise<Session> {
  const session = await getSession();
  if (!session) throw new PermissionError("You are not signed in.");
  if (!can(session.profile.role as Role, permission)) {
    throw new PermissionError("You do not have permission to do this.");
  }
  return session;
}
