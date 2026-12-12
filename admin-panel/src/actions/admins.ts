"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";
import { fail, guard, ok, zodFail, type ActionResult } from "@/lib/action";

const roleEnum = z.enum(["super_admin", "admin", "editor", "viewer"]);

export async function createAdminUser(input: { email: string; password: string; full_name?: string; role: string }): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("admins:manage");
    const parsed = z
      .object({ email: z.string().email(), password: z.string().min(10, "Use at least 10 characters").max(72), full_name: z.string().trim().max(120).optional(), role: roleEnum })
      .safeParse(input);
    if (!parsed.success) return zodFail(parsed.error);
    const v = parsed.data;
    const db = adminClient();
    const { data, error } = await db.auth.admin.createUser({ email: v.email, password: v.password, email_confirm: true, user_metadata: { full_name: v.full_name } });
    if (error || !data.user) return fail(error?.message ?? "Could not create the user.");
    const { error: pErr } = await db.from("admin_profiles").upsert({ id: data.user.id, email: v.email, full_name: v.full_name ?? null, role: v.role, is_active: true });
    if (pErr) {
      await db.auth.admin.deleteUser(data.user.id);
      return fail(pErr.message);
    }
    await audit(session, { action: "create", entity: "admin", entityId: data.user.id, summary: `Created admin ${v.email} (${v.role})` });
    revalidatePath("/admins");
    return ok();
  });
}

export async function updateAdminUser(id: string, patch: { role?: string; is_active?: boolean; full_name?: string }): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("admins:manage");
    const parsed = z.object({ role: roleEnum.optional(), is_active: z.boolean().optional(), full_name: z.string().trim().max(120).optional() }).safeParse(patch);
    if (!parsed.success) return zodFail(parsed.error);
    const db = adminClient();
    if (id === session.userId && (parsed.data.role && parsed.data.role !== "super_admin" || parsed.data.is_active === false)) {
      return fail("You cannot demote or deactivate your own account.");
    }
    // keep at least one active super admin
    if ((parsed.data.role && parsed.data.role !== "super_admin") || parsed.data.is_active === false) {
      const { data: target } = await db.from("admin_profiles").select("role").eq("id", id).maybeSingle();
      if (target?.role === "super_admin") {
        const { count } = await db.from("admin_profiles").select("id", { count: "exact", head: true }).eq("role", "super_admin").eq("is_active", true);
        if ((count ?? 0) <= 1) return fail("There must be at least one active super admin.");
      }
    }
    const { error } = await db.from("admin_profiles").update(parsed.data).eq("id", id);
    if (error) return fail(error.message);
    await audit(session, { action: "update", entity: "admin", entityId: id, summary: "Updated admin account", details: parsed.data });
    revalidatePath("/admins");
    return ok();
  });
}

export async function resetAdminPassword(id: string, password: string): Promise<ActionResult> {
  return guard(async () => {
    const session = await requirePermission("admins:manage");
    if (password.length < 10 || password.length > 72) return fail("Use 10 to 72 characters.");
    const { error } = await adminClient().auth.admin.updateUserById(id, { password });
    if (error) return fail(error.message);
    await audit(session, { action: "update", entity: "admin", entityId: id, summary: "Reset admin password" });
    return ok();
  });
}
