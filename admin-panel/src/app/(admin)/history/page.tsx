import { PageHeader } from "@/components/admin/page-header";
import { NotConfigured, EmptyState } from "@/components/admin/empty-state";
import { Pager, UrlFilters } from "@/components/admin/data-bits";
import { History as HistoryIcon } from "lucide-react";
import { GenStatus } from "@/components/admin/status-badges";
import { Kpi, TableFrame } from "@/components/admin/layout-kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireSession } from "@/lib/auth";
import { isMongoConfigured, listGenerations } from "@/lib/mongo";

export const metadata = { title: "Generation history" };
const LIMIT = 30;

export default async function HistoryPage(props: PageProps<"/history">) {
  const sp = await props.searchParams;
  await requireSession();

  if (!isMongoConfigured()) {
    return (
      <>
        <PageHeader title="Generation history" description="Hairstyle and beard generations recorded by the backend." />
        <NotConfigured title="Backend database not connected">
          <p>History lives in the existing backend&apos;s MongoDB (collection <code>generationhistories</code>). Set <code>MONGODB_URI</code> and <code>MONGODB_DB</code> to browse it here.</p>
          <p>Note: the current backend only records hairstyle and beard generations that succeeded. AI Photography, Cartoon and Skin generations are not recorded.</p>
        </NotConfigured>
      </>
    );
  }

  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = Math.max(Number(sp.page) || 1, 1);
  let data: Awaited<ReturnType<typeof listGenerations>> | null = null;
  let error: string | null = null;
  try {
    data = await listGenerations({ q: q || undefined, status: status || undefined, page, limit: LIMIT });
  } catch (e) {
    error = e instanceof Error ? e.message : "Could not reach the backend database.";
  }

  return (
    <>
      <PageHeader title="Generation history" description="Read-only log of generations. The backend records only successful hairstyle and beard requests today." />
      {error ? (
        <NotConfigured title="Could not read history"><p>{error}</p></NotConfigured>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <Kpi label={q || status ? "Matching generations" : "Generations"} value={data!.total.toLocaleString()} icon={HistoryIcon} hint="recorded by the backend" />
            <Kpi label="Succeeded (this page)" value={data!.items.filter((g) => g.status === "success").length} tone="success" hint={`of ${data!.items.length} shown`} />
            <Kpi label="Failed (this page)" value={data!.items.filter((g) => g.status === "failed").length} tone="warning" hint="check the error message" />
          </div>
          <UrlFilters placeholder="Search device or style" selects={[{ param: "status", allLabel: "Any status", options: [{ value: "success", label: "Success" }, { value: "failed", label: "Failed" }, { value: "pending", label: "Pending" }] }]} />
          {data!.items.length === 0 ? (
            <EmptyState title="No generations found" />
          ) : (
            <TableFrame>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Style</TableHead>
                    <TableHead className="hidden md:table-cell">Device</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">Time</TableHead>
                    <TableHead className="hidden lg:table-cell">Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data!.items.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="text-xs text-muted-foreground">{g.created_at ? new Date(g.created_at).toLocaleString() : "–"}</TableCell>
                      <TableCell>
                        {g.hairstyle ?? "–"}
                        {g.hair_color && <span className="ml-1 text-xs text-muted-foreground">· {g.hair_color}</span>}
                      </TableCell>
                      <TableCell className="hidden max-w-40 truncate font-mono text-xs md:table-cell" title={g.device_id ?? ""}>{g.device_id ?? "–"}</TableCell>
                      <TableCell>
                        <GenStatus status={g.status} />
                        {g.error_message && <p className="mt-1 max-w-48 truncate text-xs text-destructive" title={g.error_message}>{g.error_message}</p>}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums lg:table-cell">{g.processing_time != null ? `${(g.processing_time / 1000).toFixed(1)}s` : "–"}</TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {g.generated_image ? <a href={g.generated_image} target="_blank" rel="noreferrer noopener" className="text-xs text-primary underline">Open</a> : "–"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableFrame>
          )}
          <Pager basePath="/history" params={{ q, status }} page={page} pages={Math.max(Math.ceil(data!.total / LIMIT), 1)} />
        </>
      )}
    </>
  );
}
