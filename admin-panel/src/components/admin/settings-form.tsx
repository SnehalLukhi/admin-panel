"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/field";
import { saveSettings } from "@/actions/config";

export interface SettingField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "bool";
  help?: string;
  value: unknown;
}

/** Edits a fixed list of app_settings keys and saves them together. */
export function SettingsForm({ fields, canWrite, submitLabel = "Save changes" }: { fields: SettingField[]; canWrite: boolean; submitLabel?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [values, setValues] = useState<Record<string, unknown>>(Object.fromEntries(fields.map((f) => [f.key, f.value])));

  function submit() {
    start(async () => {
      const entries = fields.map((f) => ({
        key: f.key,
        value: f.type === "number" ? (values[f.key] === "" || values[f.key] == null ? null : Number(values[f.key])) : f.type === "bool" ? !!values[f.key] : (values[f.key] ?? ""),
      }));
      const res = await saveSettings(entries);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Settings saved");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      {fields.map((f) =>
        f.type === "bool" ? (
          <label key={f.key} className="flex items-center justify-between gap-4 rounded-lg border p-3 text-sm">
            <span>
              <span className="font-medium">{f.label}</span>
              {f.help && <span className="block text-xs text-muted-foreground">{f.help}</span>}
            </span>
            <Switch checked={!!values[f.key]} disabled={!canWrite} onCheckedChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
          </label>
        ) : (
          <Field key={f.key} label={f.label} htmlFor={f.key} help={f.help}>
            {f.type === "textarea" ? (
              <Textarea id={f.key} rows={3} disabled={!canWrite} value={String(values[f.key] ?? "")} onChange={(e) => setValues((s) => ({ ...s, [f.key]: e.target.value }))} />
            ) : (
              <Input id={f.key} type={f.type === "number" ? "number" : "text"} disabled={!canWrite} value={String(values[f.key] ?? "")} onChange={(e) => setValues((s) => ({ ...s, [f.key]: e.target.value }))} />
            )}
          </Field>
        ),
      )}
      {canWrite ? (
        <div>
          <Button onClick={submit} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} {submitLabel}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">You have read-only access.</p>
      )}
    </div>
  );
}
