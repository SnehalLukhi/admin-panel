"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { deleteSetting, saveSetting } from "@/actions/config";
import type { AppSetting } from "@/lib/types";

export function SettingsTable({ settings, canWrite }: { settings: AppSetting[]; canWrite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<{ isNew: boolean; key: string; group_key: string; description: string; value: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  function save() {
    if (!draft) return;
    let value: unknown;
    try {
      value = JSON.parse(draft.value);
    } catch {
      setError('Value must be valid JSON: "text", 123, true or {"a":1}');
      return;
    }
    setError(null);
    start(async () => {
      const res = await saveSetting({ key: draft.key, value, group_key: draft.group_key || "general", description: draft.description });
      if (!res.ok) return void setError(res.error);
      toast.success("Setting saved");
      setDraft(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="flex justify-end">
          <Button onClick={() => { setError(null); setDraft({ isNew: true, key: "", group_key: "general", description: "", value: '""' }); }}>
            <Plus /> New setting
          </Button>
        </div>
      )}
      <div className="glass overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Key</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Group</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {settings.map((s) => (
              <TableRow key={s.key}>
                <TableCell>
                  <p className="font-mono text-xs">{s.key}</p>
                  {s.description && <p className="text-xs text-muted-foreground">{s.description}</p>}
                </TableCell>
                <TableCell className="max-w-xs truncate font-mono text-xs">{JSON.stringify(s.value)}</TableCell>
                <TableCell>
                  <Badge variant="outline">{s.group_key}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  {canWrite && (
                    <>
                      <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => { setError(null); setDraft({ isNew: false, key: s.key, group_key: s.group_key, description: s.description ?? "", value: JSON.stringify(s.value, null, 2) }); }}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Delete" onClick={() => setRemoving(s.key)}>
                        <Trash2 className="text-destructive" />
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !pending && !o && setDraft(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.isNew ? "New setting" : "Edit setting"}</DialogTitle>
            <DialogDescription>Values are stored as JSON.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="grid gap-3">
              <Field label="Key" htmlFor="s-key" help="lowercase letters, numbers, _ and .">
                <Input id="s-key" value={draft.key} disabled={!draft.isNew} onChange={(e) => setDraft({ ...draft, key: e.target.value })} className="font-mono" />
              </Field>
              <Field label="Group" htmlFor="s-group">
                <Input id="s-group" value={draft.group_key} onChange={(e) => setDraft({ ...draft, group_key: e.target.value })} className="font-mono" />
              </Field>
              <Field label="Description" htmlFor="s-desc">
                <Input id="s-desc" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>
              <Field label="Value (JSON)" htmlFor="s-val" error={error ?? undefined}>
                <Textarea id="s-val" rows={5} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} className="font-mono text-xs" />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={pending}>Cancel</Button>
            <Button onClick={save} disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing}?`}
        description="Anything reading this setting will fall back to its default."
        onConfirm={async () => {
          const res = await deleteSetting(removing!);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Deleted");
          setRemoving(null);
          router.refresh();
        }}
      />
    </div>
  );
}
