import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { AdminsManager } from "@/components/admin/admins-manager";
import { requireSession } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { can, type Role } from "@/lib/permissions";
import type { AdminProfile } from "@/lib/types";

export const metadata = { title: "Admins & roles" };

export default async function AdminsPage() {
  const session = await requireSession();
  if (!can(session.profile.role as Role, "admins:manage")) redirect("/");
  const { data } = await adminClient().from("admin_profiles").select("*").order("created_at");
  return (
    <>
      <PageHeader title="Admins & roles" description="Who can sign in to this panel and what they may do. Roles are enforced on the server for every action." />
      <AdminsManager admins={(data ?? []) as AdminProfile[]} currentUserId={session.userId} />
    </>
  );
}
