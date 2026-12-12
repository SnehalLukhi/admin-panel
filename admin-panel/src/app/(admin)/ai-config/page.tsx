import { PageHeader } from "@/components/admin/page-header";
import { Bot } from "lucide-react";
import { AiConfigManager } from "@/components/admin/ai-config-manager";
import { Callout, Kpi } from "@/components/admin/layout-kit";
import { requireSession } from "@/lib/auth";
import { getAiFeatures, getModules } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "AI configuration" };

export default async function AiConfigPage() {
  const session = await requireSession();
  const [{ features, options }, modules] = await Promise.all([getAiFeatures(), getModules()]);
  return (
    <>
      <PageHeader
        title="AI configuration"
        description="The generation features of the app, their limits and the values they accept. The AILab API key stays on the backend server and is never stored or shown here."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Generation features" value={features.length} icon={Bot} hint={`${features.filter((f) => f.is_enabled).length} enabled`} />
        <Kpi label="Allowed values" value={options.length} tone="neutral" hint="presets and sizes across features" />
        <Kpi label="Provider" value="AILab" tone="success" hint="API key stays on the backend" />
      </div>
      <Callout tone="warn" className="mb-6" title="Saved here, used by the backend later">
        Today the existing backend reads token costs from its <code>.env</code> and the allowed values from code. Changes here are stored in this panel&apos;s database; the generation endpoints use them only once the backend is pointed at them.
      </Callout>
      <AiConfigManager features={features} options={options} modules={modules} canWrite={can(session.profile.role as Role, "config:write")} />
    </>
  );
}
