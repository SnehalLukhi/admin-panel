"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SimpleSelect, type Option } from "@/components/admin/simple-select";

/** Debounced search box (and optional select filters) that writes to the URL query string. */
export function UrlFilters({ placeholder, selects = [] }: { placeholder: string; selects?: { param: string; allLabel: string; options: Option[] }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");

  function push(patch: Record<string, string>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v && v !== "__all") next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    router.push(`${pathname}?${next}`);
  }

  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== (sp.get("q") ?? "")) push({ q });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row">
      <div className="relative sm:w-72">
        <Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" />
        <Input className="pl-8" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {selects.map((s) => (
        <SimpleSelect key={s.param} className="sm:w-44" value={sp.get(s.param) ?? "__all"} onChange={(v) => push({ [s.param]: v })} options={[{ value: "__all", label: s.allLabel }, ...s.options]} />
      ))}
    </div>
  );
}

/** Previous / next links that keep the other query parameters. */
export function Pager({ basePath, params, page, pages }: { basePath: string; params: Record<string, string | undefined>; page: number; pages: number }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
    u.set("page", String(p));
    return `${basePath}?${u}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted-foreground">
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} nativeButton={page <= 1} render={page > 1 ? <Link href={href(page - 1)} /> : undefined}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} nativeButton={page >= pages} render={page < pages ? <Link href={href(page + 1)} /> : undefined}>
          Next
        </Button>
      </div>
    </div>
  );
}
