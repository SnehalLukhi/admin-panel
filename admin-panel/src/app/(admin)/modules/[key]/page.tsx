import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryManager } from "@/components/admin/category-manager";
import { requireSession } from "@/lib/auth";
import { getCategories, getModule, getModules, getTemplateCounts } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export async function generateMetadata(props: PageProps<"/modules/[key]">) {
  const { key } = await props.params;
  return { title: (await getModule(key))?.name ?? "Module" };
}

export default async function ModulePage(props: PageProps<"/modules/[key]">) {
  const { key } = await props.params;
  const session = await requireSession();
  const role = session.profile.role as Role;
  const mod = await getModule(key);
  if (!mod) notFound();
  const [categories, all, modules, counts] = await Promise.all([getCategories({ module: key }), getCategories(), getModules(), getTemplateCounts()]);
  return (
    <>
      <PageHeader title={mod.name} description={mod.description} />
      <CategoryManager categories={categories} allCategories={all} modules={modules.filter((m) => m.is_active)} counts={counts} canWrite={can(role, "content:write")} canDelete={can(role, "content:delete")} defaultModule={key} />
    </>
  );
}
