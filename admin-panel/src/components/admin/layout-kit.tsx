import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** Frosted container. `flush` removes body padding (for tables and lists that bring their own). */
export function Panel({
  title,
  description,
  actions,
  flush,
  className,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("glass overflow-hidden rounded-lg border", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] leading-snug font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(!flush && "p-5")}>{children}</div>
    </section>
  );
}

/** Swiss-style settings row: a short explanation on the left, the controls on the right. */
export function SettingsSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 py-6 first:pt-0 lg:grid-cols-[17rem_1fr] lg:gap-10">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Stacks SettingsSections with hairline dividers. */
export function SettingsStack({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border">{children}</div>;
}

const TONES = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/12 text-success",
  warning: "bg-warning/15 text-warning",
  neutral: "bg-muted text-muted-foreground",
} as const;

/** Single figure tile for bento grids. */
export function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <div className={cn("glass rounded-lg border p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {Icon && (
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", TONES[tone])}>
            <Icon className="size-3.5" />
          </span>
        )}
      </div>
      <p className="tabular mt-3 text-[26px] leading-none font-semibold tracking-tight">{value}</p>
      {hint != null && <p className="mt-2 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Inline notice. Use `info` for explanations and `warn` for things that need attention. */
export function Callout({ tone = "info", title, children, className }: { tone?: "info" | "warn"; title?: ReactNode; children?: ReactNode; className?: string }) {
  const Icon = tone === "warn" ? TriangleAlert : Info;
  return (
    <div className={cn("flex gap-3 rounded-lg border p-3.5 text-[13px] backdrop-blur-sm", tone === "warn" ? "border-warning/40 bg-warning/10" : "border-primary/25 bg-primary/5", className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "warn" ? "text-warning" : "text-primary")} />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}

/** Table frame with consistent border, scroll and glass background. */
export function TableFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("glass overflow-x-auto rounded-lg border", className)}>{children}</div>;
}

/** Row of search / filter controls above a table or grid. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mb-4 flex flex-col gap-2 sm:flex-row sm:items-center", className)}>{children}</div>;
}
