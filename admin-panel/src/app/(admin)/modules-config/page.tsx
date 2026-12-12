import { PageHeader } from "@/components/admin/page-header";
import { ModulesManager } from "@/components/admin/modules-manager";
import { requireSession } from "@/lib/auth";
import { getModules } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "Content modules" };

export default async function ModulesConfigPage() {
  const session = await requireSession();
  return (
    <>
      <PageHeader title="Content modules" description="Content types such as AI Photography, Hairstyle, Beard or Cartoon. Add a module and it appears in the sidebar with its own category and template forms." />
      <ModulesManager modules={await getModules()} canWrite={can(session.profile.role as Role, "config:write")} />
    </>
  );
}
