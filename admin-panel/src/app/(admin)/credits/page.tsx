import { PageHeader } from "@/components/admin/page-header";
import { CreditsManager } from "@/components/admin/credits-manager";
import { SettingsForm } from "@/components/admin/settings-form";
import { Panel, SettingsSection, SettingsStack, TableFrame } from "@/components/admin/layout-kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireSession } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { selectAll } from "@/lib/db-utils";
import { getAiFeatures, getModules, getSettings } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "Tokens & costs" };

export default async function CreditsPage() {
  const session = await requireSession();
  const canWrite = can(session.profile.role as Role, "config:write");
  const [{ features }, settings, modules, tpls] = await Promise.all([
    getAiFeatures(),
    getSettings(),
    getModules(),
    selectAll<{ cost_coins: number; categories: unknown }>((a, b) => adminClient().from("templates").select("cost_coins, categories!inner(module_key)").range(a, b)),
  ]);
  const stats = modules.map((m) => {
    const costs = tpls.filter((t) => (t.categories as unknown as { module_key: string }).module_key === m.key).map((t) => t.cost_coins as number);
    return { m, n: costs.length, min: costs.length ? Math.min(...costs) : 0, max: costs.length ? Math.max(...costs) : 0 };
  });
  return (
    <>
      <PageHeader title="Tokens & costs" description="What a generation costs, what new devices receive, and the coin price shown on each template." />
      <SettingsStack>
        <SettingsSection title="Welcome tokens" description="Free tokens every new device receives the first time it opens the app.">
          <Panel>
            <SettingsForm
              canWrite={canWrite}
              fields={[
                {
                  key: "credits.welcome_tokens",
                  label: "Free tokens for every new device",
                  type: "number",
                  help: "The backend currently reads WELCOME_TOKENS from its .env (default 50).",
                  value: settings.find((s) => s.key === "credits.welcome_tokens")?.value ?? 50,
                },
              ]}
            />
          </Panel>
        </SettingsSection>

        <SettingsSection title="Cost per generation" description="One flat price per feature. The backend refunds it if a generation fails.">
          <p className="mb-3 text-xs text-muted-foreground">The backend charges via TOKEN_COST_* in its .env; changes here are stored in this panel.</p>
          <CreditsManager features={features} canWrite={canWrite} />
        </SettingsSection>

        <SettingsSection title="Template prices" description={<>Each template has its own <code>cost_coins</code>, returned to the app. Edit it on the template.</>}>
          <TableFrame>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Content type</TableHead>
                  <TableHead className="text-right">Templates</TableHead>
                  <TableHead className="text-right">Lowest</TableHead>
                  <TableHead className="text-right">Highest</TableHead>
                  <TableHead className="text-right">Default for new</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.map(({ m, n, min, max }) => (
                  <TableRow key={m.key}>
                    <TableCell className="font-medium">{m.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{n}</TableCell>
                    <TableCell className="text-right tabular-nums">{n ? min : "–"}</TableCell>
                    <TableCell className="text-right tabular-nums">{n ? max : "–"}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.default_cost}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableFrame>
        </SettingsSection>
      </SettingsStack>
    </>
  );
}
