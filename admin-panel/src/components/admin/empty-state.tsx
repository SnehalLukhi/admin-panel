import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Inbox, TriangleAlert } from "lucide-react";

export function EmptyState({ icon: Icon = Inbox, title, description, action }: { icon?: LucideIcon; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/40 px-6 py-14 text-center backdrop-blur-sm">
      <span className="mb-4 flex size-11 items-center justify-center rounded-lg border bg-card text-muted-foreground shadow-xs">
        <Icon className="size-5" />
      </span>
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-md text-[13px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function NotConfigured({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-warning/40 bg-warning/10 p-5 text-sm backdrop-blur-sm">
      <p className="flex items-center gap-2 font-semibold text-foreground">
        <TriangleAlert className="size-4 text-warning" />
        {title}
      </p>
      <div className="mt-2 space-y-2 text-[13px] text-muted-foreground">{children}</div>
    </div>
  );
}
