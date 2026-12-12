import type { ReactNode } from "react";
import { requireSession } from "@/lib/auth";
import { getModules } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";
import { Shell } from "@/components/admin/shell";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();
  const modules = (await getModules()).filter((m) => m.is_active);
  const role = session.profile.role as Role;
  return (
    <Shell
      modules={modules.map((m) => ({ key: m.key, name: m.name, icon: m.icon }))}
      user={{ name: session.profile.full_name || session.email, email: session.email, role }}
      perms={{ audit: can(role, "audit:read"), admins: can(role, "admins:manage") }}
    >
      {children}
    </Shell>
  );
}
