import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { EmptyState } from "@/components/admin/empty-state";
import { Pager, UrlFilters } from "@/components/admin/data-bits";
import { ActionBadge } from "@/components/admin/status-badges";
import { TableFrame } from "@/components/admin/layout-kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireSession } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { can, type Role } from "@/lib/permissions";
import type { AuditLog } from "@/lib/types";

export const metadata = { title: "Audit logs" };
const LIMIT = 40;
const ENTITIES = ["category", "template", "media", "home_slot", "ai_feature", "ai_option", "setting", "module", "admin", "device_tokens", "session"];

export default async function AuditPage(props: PageProps<"/audit">) {
  const sp = await props.searchParams;
  const session = await requireSession();
  if (!can(session.profile.role as Role, "audit:read")) redirect("/");
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const page = Math.max(Number(str("page")) || 1, 1);

  let q = adminClient().from("audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false });
  if (str("entity")) q = q.eq("entity", str("entity"));
  if (str("q")) q = q.or(`summary.ilike.%${str("q").replace(/[%,()]/g, " ")}%,actor_email.ilike.%${str("q").replace(/[%,()]/g, " ")}%`);
  const { data, count } = await q.range((page - 1) * LIMIT, page * LIMIT - 1);
  const rows = (data ?? []) as AuditLog[];

  return (
    <>
      <PageHeader title="Audit logs" description="Every change made in this panel: who, what and when. Entries cannot be edited or deleted from the UI." />
      <UrlFilters placeholder="Search summary or admin" selects={[{ param: "entity", allLabel: "All entities", options: ENTITIES.map((e) => ({ value: e, label: e.replace("_", " ") })) }]} />
      {rows.length === 0 ? (
        <EmptyState title="No log entries" />
      ) : (
        <TableFrame>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>What</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{new Date(a.created_at).toLocaleString()}</TableCell>
                  <TableCell className="text-xs">{a.actor_email ?? "system"}</TableCell>
                  <TableCell>
                    <ActionBadge action={a.action} />
                    <span className="ml-2 text-xs text-muted-foreground">{a.entity.replace("_", " ")}</span>
                  </TableCell>
                  <TableCell className="max-w-xl">
                    <p className="text-sm">{a.summary}</p>
                    {a.details != null && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-muted-foreground">Details</summary>
                        <pre className="mt-1 max-h-60 overflow-auto rounded bg-muted p-2 text-[11px]">{JSON.stringify(a.details, null, 2)}</pre>
                      </details>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableFrame>
      )}
      <Pager basePath="/audit" params={{ q: str("q"), entity: str("entity") }} page={page} pages={Math.max(Math.ceil((count ?? 0) / LIMIT), 1)} />
    </>
  );
}
