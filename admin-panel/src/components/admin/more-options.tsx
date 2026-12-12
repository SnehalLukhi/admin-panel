"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Collapsible block for rarely-needed fields. Opens by itself when `forceOpen` (e.g. a hidden field has an error). */
export function MoreOptions({ label = "More options", hint, forceOpen, children }: { label?: string; hint?: string; forceOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const shown = open || !!forceOpen;
  return (
    <div className="rounded-lg border bg-card/40">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={shown} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm font-medium">
        <span>
          {label}
          {hint && <span className="ml-2 text-xs font-normal text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", shown && "rotate-180")} />
      </button>
      {shown && <div className="grid gap-4 border-t p-3">{children}</div>}
    </div>
  );
}
