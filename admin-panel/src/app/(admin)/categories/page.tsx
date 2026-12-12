import { PageHeader } from "@/components/admin/page-header";
import { CategoryManager } from "@/components/admin/category-manager";
import { ModulesManager } from "@/components/admin/modules-manager";
import { requireSession } from "@/lib/auth";
import { getCategories, getModules, getTemplateCounts } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const session = await requireSession();
  const role = session.profile.role as Role;
  const [categories, modules, counts] = await Promise.all([getCategories(), getModules(), getTemplateCounts()]);
  return (
    <>
      <PageHeader
        title="Categories"
        description="Your categories. Click Templates on a category to see and add its templates. The Live switch shows or hides it in the app. Need a whole new type of content? Create a new section."
        actions={<ModulesManager createOnly modules={modules} canWrite={can(role, "config:write")} />}
      />
      <CategoryManager flat categories={categories} allCategories={categories} modules={modules.filter((m) => m.is_active)} counts={counts} canWrite={can(role, "content:write")} canDelete={can(role, "content:delete")} />
    </>
  );
}
