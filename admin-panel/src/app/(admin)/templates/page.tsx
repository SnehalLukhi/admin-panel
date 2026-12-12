import Link from "next/link";
import { LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { EmptyState } from "@/components/admin/empty-state";
import { NewTemplateButton } from "@/components/admin/new-template-button";
import { PublishBadge } from "@/components/admin/status-badges";
import { Portrait } from "@/components/admin/thumb";
import { TemplateFilters } from "./filters";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/auth";
import { getCategories, getModules, getTemplates } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "Templates" };
const LIMIT = 36;

export default async function TemplatesPage(props: PageProps<"/templates">) {
  const sp = await props.searchParams;
  const session = await requireSession();
  const role = session.profile.role as Role;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const page = Math.max(Number(str("page")) || 1, 1);
  const [modules, categories, { items, total }] = await Promise.all([
    getModules(),
    getCategories(),
    getTemplates({ q: str("q") || undefined, moduleKey: str("module") || undefined, status: str("status") || undefined, page, limit: LIMIT }),
  ]);
  const pages = Math.max(Math.ceil(total / LIMIT), 1);
  const href = (p: number) => {
    const u = new URLSearchParams({ ...(str("q") && { q: str("q") }), ...(str("module") && { module: str("module") }), ...(str("status") && { status: str("status") }), page: String(p) });
    return `/templates?${u}`;
  };

  return (
    <>
      <PageHeader
        title="Templates"
        description={`${total} template${total === 1 ? "" : "s"} across all modules. Open a category to reorder them.`}
        actions={can(role, "content:write") && <NewTemplateButton categories={categories} modules={modules.filter((m) => m.is_active)} />}
      />
      <TemplateFilters modules={modules.map((m) => ({ value: m.key, label: m.name }))} />
      {items.length === 0 ? (
        <EmptyState icon={LayoutTemplate} title="No templates found" description="Adjust the filters, or add a template from a category." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {items.map((t) => (
            <Link
              key={t.id}
              href={`/categories/${t.category_id}?edit=${t.id}`}
              className="glass group flex flex-col overflow-hidden rounded-lg border transition-[box-shadow,border-color,transform] duration-150 hover:-translate-y-px hover:border-primary/40 hover:shadow-(--shadow-pop)"
            >
              <div className="relative">
                <Portrait path={t.preview_path} alt={t.name} className={!t.is_active ? "opacity-50 grayscale" : undefined} />
                <div className="absolute bottom-2 left-2">
                  <PublishBadge published={t.is_published} active={t.is_active} />
                </div>
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-semibold" title={t.name}>{t.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t.categories.name} · {modules.find((m) => m.key === t.categories.module_key)?.name}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Page {page} of {pages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} nativeButton={page <= 1} render={page > 1 ? <Link href={href(page - 1)} /> : undefined}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= pages} nativeButton={page >= pages} render={page < pages ? <Link href={href(page + 1)} /> : undefined}>Next</Button>
          </div>
        </div>
      )}
    </>
  );
}
