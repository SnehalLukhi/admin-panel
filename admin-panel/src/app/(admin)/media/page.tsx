import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { MediaLibrary } from "@/components/admin/media-library";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/auth";
import { getMedia } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";
import { MediaFilters } from "./filters";

export const metadata = { title: "Media library" };
const LIMIT = 48;

export default async function MediaPage(props: PageProps<"/media">) {
  const sp = await props.searchParams;
  const session = await requireSession();
  const role = session.profile.role as Role;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const page = Math.max(Number(str("page")) || 1, 1);
  const { items, total } = await getMedia({ q: str("q") || undefined, kind: str("kind") || undefined, page, limit: LIMIT });
  const pages = Math.max(Math.ceil(total / LIMIT), 1);
  const href = (p: number) => `/media?${new URLSearchParams({ ...(str("q") && { q: str("q") }), ...(str("kind") && { kind: str("kind") }), page: String(p) })}`;
  return (
    <>
      <PageHeader title="Media library" description={`${total} uploaded file${total === 1 ? "" : "s"} in Supabase Storage. Pick them from any image field, or copy the URL.`} />
      <MediaFilters />
      <MediaLibrary items={items} canWrite={can(role, "content:write")} canDelete={can(role, "content:delete")} />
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
