"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/admin/field";
import { SimpleSelect } from "@/components/admin/simple-select";
import { deleteAiOption, saveAiFeature, saveAiOption } from "@/actions/config";
import type { AiFeature, AiOption, ModuleRow } from "@/lib/types";

const FORMATS = ["jpeg", "png", "webp", "gif", "avif"] as const;
type Format = (typeof FORMATS)[number];

function FeatureCard({ feature, options, modules, canWrite }: { feature: AiFeature; options: AiOption[]; modules: ModuleRow[]; canWrite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState(feature);
  const [newOpt, setNewOpt] = useState("");

  const save = () =>
    start(async () => {
      const res = await saveAiFeature({ ...f, allowed_formats: f.allowed_formats as Format[] });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${f.name} saved`);
      router.refresh();
    });

  const addOption = () =>
    start(async () => {
      const res = await saveAiOption({ feature_key: f.key, value: newOpt });
      if (!res.ok) return void toast.error(res.error);
      setNewOpt("");
      router.refresh();
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {feature.name}
          <Badge variant={f.is_enabled ? "default" : "outline"}>{f.is_enabled ? "Enabled" : "Disabled"}</Badge>
        </CardTitle>
        <CardDescription>{feature.description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider" htmlFor={`${f.key}-p`}>
            <Input id={`${f.key}-p`} value={f.provider} disabled={!canWrite} onChange={(e) => setF({ ...f, provider: e.target.value })} />
          </Field>
          <Field label="App endpoint" htmlFor={`${f.key}-e`}>
            <Input id={`${f.key}-e`} value={f.endpoint ?? ""} disabled={!canWrite} onChange={(e) => setF({ ...f, endpoint: e.target.value })} className="font-mono text-xs" />
          </Field>
          <Field label="Linked module" help="Templates of this module feed this feature.">
            <SimpleSelect value={f.module_key ?? "__none"} disabled={!canWrite} onChange={(v) => setF({ ...f, module_key: v === "__none" ? null : v })} options={[{ value: "__none", label: "None" }, ...modules.map((m) => ({ value: m.key, label: m.name }))]} />
          </Field>
          <Field label="Token cost per generation" htmlFor={`${f.key}-c`}>
            <Input id={`${f.key}-c`} type="number" min={0} value={f.token_cost} disabled={!canWrite} onChange={(e) => setF({ ...f, token_cost: Number(e.target.value) })} />
          </Field>
          <Field label="Max upload (MB)" htmlFor={`${f.key}-m`}>
            <Input id={`${f.key}-m`} type="number" min={1} max={100} value={f.max_upload_mb} disabled={!canWrite} onChange={(e) => setF({ ...f, max_upload_mb: Number(e.target.value) })} />
          </Field>
          <Field label="Accepted formats">
            <div className="flex flex-wrap gap-3 pt-1.5">
              {FORMATS.map((fmt) => (
                <label key={fmt} className="flex items-center gap-1.5 text-sm uppercase">
                  <Checkbox
                    checked={f.allowed_formats.includes(fmt)}
                    disabled={!canWrite}
                    onCheckedChange={(v) => setF({ ...f, allowed_formats: v ? [...f.allowed_formats, fmt] : f.allowed_formats.filter((x) => x !== fmt) })}
                  />
                  {fmt}
                </label>
              ))}
            </div>
          </Field>
        </div>
        <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
          <span className="font-medium">Feature enabled</span>
          <Switch checked={f.is_enabled} disabled={!canWrite} onCheckedChange={(v) => setF({ ...f, is_enabled: v })} />
        </label>

        <div>
          <p className="text-sm font-medium">
            Allowed values <span className="font-normal text-muted-foreground">({options.length})</span>
          </p>
          <p className="mb-2 text-xs text-muted-foreground">Style / preset / size values this feature accepts, for example cartoon types or beard presets.</p>
          <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-lg border p-2">
            {options.length === 0 && <span className="text-xs text-muted-foreground">None defined.</span>}
            {options.map((o) => (
              <Badge key={o.id} variant="secondary" className="gap-1 font-mono">
                {o.value}
                {canWrite && (
                  <button
                    type="button"
                    aria-label={`Remove ${o.value}`}
                    className="rounded-full hover:text-destructive"
                    onClick={() =>
                      start(async () => {
                        const r = await deleteAiOption(o.id);
                        if (!r.ok) toast.error(r.error);
                        router.refresh();
                      })
                    }
                  >
                    <X className="size-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>
          {canWrite && (
            <div className="mt-2 flex gap-2">
              <Input placeholder="Add a value" value={newOpt} onChange={(e) => setNewOpt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && newOpt.trim() && addOption()} className="max-w-xs font-mono" />
              <Button variant="outline" disabled={!newOpt.trim() || pending} onClick={addOption}>
                <Plus /> Add
              </Button>
            </div>
          )}
        </div>
      </CardContent>
      {canWrite && (
        <CardFooter className="justify-end">
          <Button onClick={save} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Save {feature.name}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

export function AiConfigManager({ features, options, modules, canWrite }: { features: AiFeature[]; options: AiOption[]; modules: ModuleRow[]; canWrite: boolean }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {features.map((f) => (
        <FeatureCard key={f.key} feature={f} options={options.filter((o) => o.feature_key === f.key)} modules={modules} canWrite={canWrite} />
      ))}
    </div>
  );
}
