"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SimpleSelect, type Option } from "@/components/admin/simple-select";

export function TemplateFilters({ modules }: { modules: Option[] }) {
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
        <Input className="pl-8" placeholder="Search name or id" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <SimpleSelect className="sm:w-48" value={sp.get("module") ?? "__all"} onChange={(v) => push({ module: v })} options={[{ value: "__all", label: "All modules" }, ...modules]} />
      <SimpleSelect
        className="sm:w-40"
        value={sp.get("status") ?? "__all"}
        onChange={(v) => push({ status: v })}
        options={[{ value: "__all", label: "Any status" }, { value: "published", label: "Published" }, { value: "draft", label: "Draft" }, { value: "disabled", label: "Disabled" }]}
      />
    </div>
  );
}
