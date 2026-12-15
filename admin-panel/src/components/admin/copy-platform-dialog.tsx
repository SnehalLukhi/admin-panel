"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/admin/field";
import { PLATFORM_LABEL, choiceOf } from "@/lib/platforms";
import type { ActionResult } from "@/lib/action";
import type { Platform } from "@/lib/types";

/**
 * "Separate copy for iOS / Android": the copy is shown only in the chosen app, the original stops showing there.
 * The copy's id is typed by the admin (the iOS id policy is not decided yet); the original's id never changes.
 */
export function CopyPlatformDialog({
  item,
  kind,
  idLabel,
  onCopy,
  onClose,
  onDone,
}: {
  item: { name: string; id: string; platforms?: Platform[] | null } | null;
  kind: string;
  idLabel: string;
  onCopy: (target: Platform, newId: string) => Promise<ActionResult<unknown>>;
  onClose: () => void;
  onDone: () => void;
}) {
  const current = choiceOf(item?.platforms);
  const targets: Platform[] = current === "both" ? ["ios", "android"] : [current === "ios" ? "android" : "ios"];
  const [target, setTarget] = useState<Platform>(targets[0]);
  const [newId, setNewId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const other: Platform = target === "ios" ? "android" : "ios";

  function submit() {
    start(async () => {
      const res = await onCopy(target, newId);
      if (!res.ok) {
        setError(res.fieldErrors ? Object.values(res.fieldErrors)[0] ?? res.error : res.error);
        void toast.error(res.error);
        return;
      }
      toast.success(`Separate ${PLATFORM_LABEL[target]} copy created`);
      onDone();
    });
  }

  return (
    <Dialog open={!!item} onOpenChange={(o) => !pending && !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Separate copy for another app</DialogTitle>
          <DialogDescription>
            Gives one app its own version of this {kind}, so you can edit or delete it without changing the other app.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="grid gap-4">
            {targets.length > 1 && (
              <Field label="Copy for">
                <div className="flex gap-2">
                  {targets.map((t) => (
                    <Button key={t} type="button" size="sm" variant={t === target ? "default" : "outline"} onClick={() => setTarget(t)}>
                      {PLATFORM_LABEL[t]}
                    </Button>
                  ))}
                </div>
              </Field>
            )}
            <Field label={`New ${idLabel} for the copy`} htmlFor="copy-id" required error={error ?? undefined} help={`The original keeps its ${idLabel} "${item.id}".`}>
              <Input id="copy-id" value={newId} onChange={(e) => { setNewId(e.target.value); setError(null); }} placeholder={`${item.id}_${target}`} className="font-mono" autoFocus />
            </Field>
            <ul className="list-disc space-y-1 rounded-lg border bg-muted/30 p-3 pl-7 text-xs text-muted-foreground">
              <li>The copy <b>{newId || "…"}</b> is shown only in the <b>{PLATFORM_LABEL[target]}</b> app.</li>
              {current === "both" ? (
                <li>The original <b>{item.id}</b> is then shown only in the <b>{PLATFORM_LABEL[other]}</b> app.</li>
              ) : (
                <li>The original <b>{item.id}</b> stays as it is.</li>
              )}
              <li>Published / visible state is kept, so neither app loses the item.</li>
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending || !newId.trim()}>
            {pending && <Loader2 className="animate-spin" />}
            Create copy
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
