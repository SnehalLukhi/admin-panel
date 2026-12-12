import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryActions } from "@/components/admin/category-actions";
import { CategoryManager } from "@/components/admin/category-manager";
import { TemplateManager } from "@/components/admin/template-manager";
import { PublishBadge } from "@/components/admin/status-badges";
import { requireSession } from "@/lib/auth";
import { getCategories, getCategory, getModules, getTemplateCounts, getTemplates } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export async function generateMetadata(props: PageProps<"/categories/[id]">) {
  const { id } = await props.params;
  const c = /^[0-9a-f-]{36}$/i.test(id) ? await getCategory(id) : null;
  return { title: c?.name ?? "Category" };
}

export default async function CategoryPage(props: PageProps<"/categories/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const session = await requireSession();
  const role = session.profile.role as Role;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const category = await getCategory(id);
  if (!category) notFound();

  const [modules, allCategories, counts, templates] = await Promise.all([
    getModules(),
    getCategories(),
    category.is_group ? getTemplateCounts() : Promise.resolve({}),
    getTemplates({ categoryId: id, limit: 1000 }),
  ]);
  const mod = modules.find((m) => m.key === category.module_key);
  const parent = allCategories.find((c) => c.id === category.parent_id);
  const canWrite = can(role, "content:write");
  const canDelete = can(role, "content:delete");
  const edit = typeof sp.edit === "string" ? sp.edit : undefined;

  return (
    <>
      <nav className="mb-2 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <Link href={`/modules/${category.module_key}`} className="hover:text-foreground hover:underline">{mod?.name ?? category.module_key}</Link>
        {parent && (
          <>
            <ChevronRight className="size-3" />
            <Link href={`/categories/${parent.id}`} className="hover:text-foreground hover:underline">{parent.name}</Link>
          </>
        )}
        <ChevronRight className="size-3" />
        <span className="text-foreground">{category.name}</span>
      </nav>
      <PageHeader
        title={category.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <PublishBadge published={category.is_published} active={category.is_active} />
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{category.slug}</code>
            {category.description}
          </span>
        }
        actions={<CategoryActions category={category} modules={modules} allCategories={allCategories} canWrite={canWrite} canDelete={canDelete} />}
      />
      {category.is_group && (
        <section className="mb-8">
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">Sub-categories</h2>
          <CategoryManager
            categories={allCategories.filter((c) => c.parent_id === category.id)}
            allCategories={allCategories}
            modules={modules.filter((m) => m.is_active)}
            counts={counts}
            canWrite={canWrite}
            canDelete={canDelete}
            defaultModule={category.module_key}
            defaultParentId={category.id}
          />
        </section>
      )}
      {category.is_group && <h2 className="mb-2 text-sm font-medium text-muted-foreground">Templates directly in this group</h2>}
      <TemplateManager
        category={category}
        templates={templates.items}
        formCategories={allCategories}
        modules={modules}
        canWrite={canWrite}
        canDelete={canDelete}
        initialEditId={edit}
      />
    </>
  );
}
