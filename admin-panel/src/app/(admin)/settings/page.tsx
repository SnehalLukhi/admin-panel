import { PageHeader } from "@/components/admin/page-header";
import { SettingsTable } from "@/components/admin/settings-table";
import { requireSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "App settings" };

export default async function SettingsPage() {
  const session = await requireSession();
  return (
    <>
      <PageHeader title="App settings" description="Every key/value setting stored for the app: welcome tokens, CDN base URL, feature flags and anything you add." />
      <SettingsTable settings={await getSettings()} canWrite={can(session.profile.role as Role, "config:write")} />
    </>
  );
}
