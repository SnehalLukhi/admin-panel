"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SimpleSelect } from "@/components/admin/simple-select";
import { PLATFORM_LABEL, choiceOf, platformsOf, type PlatformChoice } from "@/lib/platforms";
import type { Platform } from "@/lib/types";

const CHOICES: PlatformChoice[] = ["android", "ios", "both"];

/** Android / iOS / Both picker. `allowed` limits the choices (a template inside an Android-only category). */
export function PlatformSelect({
  value,
  onChange,
  allowed = CHOICES,
  disabled,
}: {
  value: Platform[];
  onChange: (platforms: Platform[]) => void;
  allowed?: PlatformChoice[];
  disabled?: boolean;
}) {
  const current = choiceOf(value);
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Show in apps">
      {CHOICES.map((c) => {
        const on = current === c;
        return (
          <Button
            key={c}
            type="button"
            size="sm"
            role="radio"
            aria-checked={on}
            variant={on ? "default" : "outline"}
            disabled={disabled || !allowed.includes(c)}
            onClick={() => onChange(platformsOf(c))}
          >
            {PLATFORM_LABEL[c]}
          </Button>
        );
      })}
    </div>
  );
}

/** Shown only for content that is not in both apps. */
export function PlatformBadge({ platforms }: { platforms: readonly Platform[] | null | undefined }) {
  const c = choiceOf(platforms);
  if (c === "both") return null;
  return (
    <Badge variant="outline" className={c === "ios" ? "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"}>
      {c === "ios" ? "iOS only" : "Android only"}
    </Badge>
  );
}

export type PlatformFilter = "all" | Platform;

/** List filter: everything, or only what one app receives. */
export function PlatformFilterSelect({ value, onChange }: { value: PlatformFilter; onChange: (v: PlatformFilter) => void }) {
  return (
    <div className="w-40">
      <SimpleSelect
        value={value}
        onChange={(v) => onChange(v as PlatformFilter)}
        options={[
          { value: "all", label: "All apps" },
          { value: "android", label: "Android app" },
          { value: "ios", label: "iOS app" },
        ]}
      />
    </div>
  );
}
