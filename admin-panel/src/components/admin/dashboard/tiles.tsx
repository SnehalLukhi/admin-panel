import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, CircleAlert, CircleCheck, CircleDashed } from "lucide-react";
import { cn } from "@/lib/utils";
import { Thumb } from "@/components/admin/thumb";

/** A card in the bento grid. Same frosted look as the rest of the panel, with an optional header link. */
export function Tile({
  title,
  description,
  href,
  hrefLabel = "Open",
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  href?: string;
  hrefLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("glass flex min-w-0 flex-col rounded-lg border p-5", className)}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] leading-snug font-semibold tracking-tight">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
        </div>
        {href && (
          <Link href={href} className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary hover:underline">
            {hrefLabel}
            <ArrowUpRight className="size-3.5" />
          </Link>
        )}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

export type Stat = { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; href?: string; tone?: "primary" | "success" | "warning" | "neutral" };

const TONE: Record<NonNullable<Stat["tone"]>, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/12 text-success",
  warning: "bg-warning/15 text-warning",
  neutral: "bg-muted text-muted-foreground",
};

/** One wide strip of headline numbers separated by hairlines (Swiss-style) instead of four separate cards. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <div className="glass grid grid-cols-2 divide-x divide-y rounded-lg border sm:grid-cols-3 lg:grid-cols-5 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 lg:divide-y-0 [&>*:nth-child(2n+1)]:border-l-0 sm:[&>*]:border-l lg:[&>*:first-child]:border-l-0">
      {stats.map((s) => {
        const body = (
          <>
            <div className="flex items-center justify-between">
              <span className="eyebrow">{s.label}</span>
              <span className={cn("flex size-7 items-center justify-center rounded-md", TONE[s.tone ?? "primary"])}>
                <s.icon className="size-3.5" />
              </span>
            </div>
            <p className="tabular mt-3 text-[28px] leading-none font-semibold tracking-tight">{s.value}</p>
            {s.hint && <p className="mt-2 truncate text-xs text-muted-foreground">{s.hint}</p>}
          </>
        );
        const cls = "min-w-0 p-5 transition-colors";
        return s.href ? (
          <Link key={s.label} href={s.href} className={cn(cls, "hover:bg-muted/40")}>
            {body}
          </Link>
        ) : (
          <div key={s.label} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

export type StatusItem = { label: string; detail: string; state: "ok" | "warn" | "off"; href?: string };

/** Health list: only checks the panel can really verify. Warnings first. */
export function StatusList({ items }: { items: StatusItem[] }) {
  const order = { warn: 0, off: 1, ok: 2 } as const;
  const sorted = [...items].sort((a, b) => order[a.state] - order[b.state]);
  return (
    <ul className="divide-y">
      {sorted.map((i) => {
        const Icon = i.state === "ok" ? CircleCheck : i.state === "warn" ? CircleAlert : CircleDashed;
        const tone = i.state === "ok" ? "text-success" : i.state === "warn" ? "text-warning" : "text-muted-foreground";
        const row = (
          <div className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <Icon className={cn("mt-0.5 size-4 shrink-0", tone)} />
            <div className="min-w-0">
              <p className="text-sm leading-snug font-medium">{i.label}</p>
              <p className="text-xs text-muted-foreground">{i.detail}</p>
            </div>
          </div>
        );
        return (
          <li key={i.label}>
            {i.href ? (
              <Link href={i.href} className="block rounded-sm transition-colors hover:bg-muted/40">
                {row}
              </Link>
            ) : (
              row
            )}
          </li>
        );
      })}
    </ul>
  );
}

export type ModuleBar = { name: string; published: number; draft: number };

/** Horizontal published/draft bars per content type. Width is relative to the biggest type. */
export function ModuleBars({ rows }: { rows: ModuleBar[] }) {
  const max = Math.max(...rows.map((r) => r.published + r.draft), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const total = r.published + r.draft;
        return (
          <li key={r.name} className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate font-medium">{r.name}</span>
            <div className="h-2 overflow-hidden rounded-full bg-muted" title={`${r.published} published, ${r.draft} draft`}>
              <div className="flex h-full" style={{ width: `${(total / max) * 100}%` }}>
                <div className="h-full bg-(--chart-1)" style={{ width: `${(r.published / total) * 100}%` }} />
                <div className="h-full bg-(--chart-3)/50" style={{ width: `${(r.draft / total) * 100}%` }} />
              </div>
            </div>
            <span className="tabular w-16 text-right text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{r.published}</span> / {total}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export type TopCategory = { id: string; name: string; module: string; total: number; published: number; preview?: string | null };

export function TopCategories({ rows }: { rows: TopCategory[] }) {
  return (
    <ul className="space-y-1">
      {rows.map((c) => (
        <li key={c.id}>
          <Link href={`/categories/${c.id}`} className="flex items-center gap-3 rounded-md p-1.5 transition-colors hover:bg-muted/50">
            <Thumb path={c.preview} className="size-10" alt={c.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{c.name}</p>
              <p className="truncate text-xs text-muted-foreground">{c.module}</p>
            </div>
            <div className="text-right">
              <p className="tabular text-sm font-semibold">{c.total}</p>
              <p className="text-[11px] text-muted-foreground">{c.published} live</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function MiniStat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="eyebrow">{label}</p>
      <p className="tabular mt-1 text-xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
