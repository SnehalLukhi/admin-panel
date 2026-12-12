import { PageHeader } from "@/components/admin/page-header";
import { SettingsForm, type SettingField } from "@/components/admin/settings-form";
import { Callout, Panel, SettingsSection, SettingsStack } from "@/components/admin/layout-kit";
import { requireSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "App management" };

const DEFS: Omit<SettingField, "value">[] = [
  { key: "app.name", label: "App name", type: "text" },
  { key: "app.package_id", label: "Android package id", type: "text", help: "For example com.company.aiphotography" },
  { key: "app.latest_version", label: "Latest version", type: "text" },
  { key: "app.min_version", label: "Minimum supported version", type: "text", help: "Older versions should be asked to update." },
  { key: "app.update_url", label: "Store link", type: "text" },
  { key: "app.support_email", label: "Support email", type: "text" },
  { key: "app.maintenance_mode", label: "Maintenance mode", type: "bool", help: "Intended to show a maintenance screen to all users." },
  { key: "app.maintenance_message", label: "Maintenance message", type: "textarea" },
];

export default async function AppPage() {
  const session = await requireSession();
  const settings = await getSettings();
  const canWrite = can(session.profile.role as Role, "config:write");
  const get = (k: string) => settings.find((s) => s.key === k)?.value ?? (k.includes("mode") ? false : "");
  const group = (keys: string[]) => DEFS.filter((d) => keys.includes(d.key)).map((d) => ({ ...d, value: get(d.key) }));
  return (
    <>
      <PageHeader title="App management" description="Version, store and maintenance details for the mobile app." />
      <Callout className="mb-6" title="Stored here, not yet read by the app">
        The existing backend does not serve app configuration today, so the app can only use these values after you add an endpoint for them.
      </Callout>
      <SettingsStack>
        <SettingsSection title="App identity" description="How the app is named and how people reach you.">
          <Panel><SettingsForm canWrite={canWrite} fields={group(["app.name", "app.package_id", "app.support_email"])} /></Panel>
        </SettingsSection>
        <SettingsSection title="Versions & updates" description="Ask older versions to update from the store.">
          <Panel><SettingsForm canWrite={canWrite} fields={group(["app.latest_version", "app.min_version", "app.update_url"])} /></Panel>
        </SettingsSection>
        <SettingsSection title="Maintenance" description="Show a maintenance screen to every user while you work.">
          <Panel><SettingsForm canWrite={canWrite} fields={group(["app.maintenance_mode", "app.maintenance_message"])} /></Panel>
        </SettingsSection>
      </SettingsStack>
    </>
  );
}
