"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MoreOptions } from "@/components/admin/more-options";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { moduleIcon } from "@/components/admin/icons";
import { SimpleSelect } from "@/components/admin/simple-select";
import { deleteModule, saveModule } from "@/actions/config";
import { CATEGORY_FIELD_DEFS, MODULE_ICONS, TEMPLATE_FIELD_DEFS } from "@/lib/fields";
import type { ModuleRow } from "@/lib/types";

interface Draft {
  isNew: boolean;
  key: string;
  name: string;
  singular_label: string;
  description: string;
  icon: string;
  is_active: boolean;
  category_fields: string[];
  template_fields: string[];
  default_cost: string;
}

const toggle = (list: string[], key: string, on: boolean) => (on ? [...new Set([...list, key])] : list.filter((k) => k !== key));

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

/**
 * `createOnly` renders just a "New section" button + the create dialog (used on the Categories page).
 * Without it, the full list of content types is shown (Settings, Content types).
 */
export function ModulesManager({ modules, canWrite, createOnly = false }: { modules: ModuleRow[]; canWrite: boolean; createOnly?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<ModuleRow | null>(null);

  const openNew = () => {
    setErrors({});
    setDraft({ isNew: true, key: "", name: "", singular_label: "Template", description: "", icon: "layers", is_active: true, category_fields: ["description", "image"], template_fields: ["description", "prompt", "cost_coins", "aspect_ratio"], default_cost: "10" });
  };
  const openEdit = (m: ModuleRow) => {
    setErrors({});
    setDraft({ isNew: false, key: m.key, name: m.name, singular_label: m.singular_label, description: m.description ?? "", icon: m.icon, is_active: m.is_active, category_fields: m.category_fields, template_fields: m.template_fields, default_cost: String(m.default_cost) });
  };

  function save() {
    if (!draft) return;
    start(async () => {
      const { isNew, ...rest } = draft;
      const key = isNew && !rest.key ? slugify(rest.name) : rest.key;
      if (isNew && modules.some((m) => m.key === key)) {
        setErrors({ name: "A section with this name already exists." });
        return void toast.error("A section with this name already exists.");
      }
      const res = await saveModule({ ...rest, key, default_cost: Number(rest.default_cost) }, isNew);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success(isNew ? "Section created. Add its first category now." : "Module saved");
      setDraft(null);
      if (isNew && createOnly) router.push(`/modules/${key}`);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="flex justify-end">
          <Button onClick={openNew} variant={createOnly ? "outline" : "default"}>
            <Plus /> {createOnly ? "New section" : "New module"}
          </Button>
        </div>
      )}
      {!createOnly && <div className="grid gap-3 md:grid-cols-2">
        {modules.map((m) => {
          const Icon = moduleIcon(m.icon);
          return (
            <div key={m.key} className="glass flex gap-3 rounded-lg border p-4 transition-[border-color,box-shadow] hover:border-primary/40">
              <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{m.name}</p>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{m.key}</code>
                  {!m.is_active && <Badge variant="outline">Hidden</Badge>}
                </div>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{m.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {m.template_fields.length} template fields · {m.category_fields.length} category fields · default {m.default_cost} coins
                </p>
              </div>
              {canWrite && (
                <div className="flex shrink-0 items-start">
                  <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => openEdit(m)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete" onClick={() => setRemoving(m)}>
                    <Trash2 className="text-destructive" />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>}

      <Dialog open={!!draft} onOpenChange={(o) => !pending && !o && setDraft(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{draft?.isNew ? "New section" : `Edit ${draft?.name}`}</DialogTitle>
            <DialogDescription>A section is a whole new type of content, like AI Photography or Hairstyle. It gets its own place in the sidebar. Inside it you add categories, and inside those, templates. No code needed.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <Field label="Name" htmlFor="m-name" required error={errors.name} help={draft.isNew ? "For example: Wedding Photos, Pet Portraits, Logo Maker." : undefined}>
                <Input id="m-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <Field label="Description" htmlFor="m-desc">
                <Textarea id="m-desc" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>
              {(() => {
                const advanced = (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Key" htmlFor="m-key" required={!draft.isNew} help={draft.isNew ? "Lowercase id. Leave empty to create it from the name; fixed afterwards." : "Lowercase id, fixed after creation."} error={errors.key}>
                  <Input id="m-key" value={draft.key} disabled={!draft.isNew} onChange={(e) => setDraft({ ...draft, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} className="font-mono" />
                </Field>
                <Field label="Item label" htmlFor="m-label" help="What one item is called, e.g. Template or Beard style.">
                  <Input id="m-label" value={draft.singular_label} onChange={(e) => setDraft({ ...draft, singular_label: e.target.value })} />
                </Field>
                <Field label="Icon">
                  <SimpleSelect value={draft.icon} onChange={(v) => setDraft({ ...draft, icon: v })} options={MODULE_ICONS.map((i) => ({ value: i, label: i }))} />
                </Field>
                <Field label="Default cost for new items" htmlFor="m-cost">
                  <Input id="m-cost" type="number" min={0} value={draft.default_cost} onChange={(e) => setDraft({ ...draft, default_cost: e.target.value })} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-sm font-medium">Category fields</p>
                  <div className="grid gap-1.5">
                    {CATEGORY_FIELD_DEFS.map((f) => (
                      <label key={f.key} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={draft.category_fields.includes(f.key)} onCheckedChange={(v) => setDraft({ ...draft, category_fields: toggle(draft.category_fields, f.key, !!v) })} />
                        {f.label}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Template fields</p>
                  <div className="grid gap-1.5">
                    {TEMPLATE_FIELD_DEFS.map((f) => (
                      <label key={f.key} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={draft.template_fields.includes(f.key)} onCheckedChange={(v) => setDraft({ ...draft, template_fields: toggle(draft.template_fields, f.key, !!v) })} />
                        {f.label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
                  </>
                );
                return draft.isNew ? <MoreOptions label="More options" hint="icon, id, form fields">{advanced}</MoreOptions> : advanced;
              })()}
              <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <span className="font-medium">Show in the sidebar</span>
                <Switch checked={draft.is_active} onCheckedChange={(v) => setDraft({ ...draft, is_active: v })} />
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={pending}>Cancel</Button>
            <Button onClick={save} disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Save module
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete module "${removing?.name}"?`}
        description="Only possible when the module has no categories."
        onConfirm={async () => {
          const res = await deleteModule(removing!.key);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Module deleted");
          setRemoving(null);
          router.refresh();
        }}
      />
    </div>
  );
}
