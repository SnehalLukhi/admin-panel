"use client";

import { useState, useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/field";
import { MoreOptions } from "@/components/admin/more-options";
import { ImageUploader } from "@/components/admin/image-uploader";
import { SimpleSelect } from "@/components/admin/simple-select";
import { saveCategory } from "@/actions/categories";
import { GENDERS, PLATFORMS } from "@/lib/fields";
import type { CategoryRow, ModuleRow, Platform } from "@/lib/types";

interface FormState {
  module_key: string;
  parent_id: string;
  is_group: boolean;
  slug: string;
  name: string;
  description: string;
  subtitle: string;
  gender: string;
  image_path: string | null;
  media_path: string | null;
  media_type: "image" | "video" | null;
  timing_seconds: string;
  is_active: boolean;
  is_published: boolean;
  platforms: Platform[];
}

const blank = (module_key: string, parent_id = ""): FormState => ({
  module_key, parent_id, is_group: false, slug: "", name: "", description: "", subtitle: "", gender: "", image_path: null, media_path: null, media_type: null, timing_seconds: "", is_active: true, is_published: false, platforms: [...PLATFORMS],
});

const fromRow = (c: CategoryRow): FormState => ({
  module_key: c.module_key, parent_id: c.parent_id ?? "", is_group: c.is_group, slug: c.slug, name: c.name, description: c.description ?? "", subtitle: c.subtitle ?? "", gender: c.gender ?? "",
  image_path: c.image_path, media_path: c.media_path, media_type: c.media_type, timing_seconds: c.timing_seconds?.toString() ?? "", is_active: c.is_active, is_published: c.is_published, platforms: c.platforms ?? [...PLATFORMS],
});

function CategoryFormInner({
  open,
  onOpenChange,
  category,
  modules,
  allCategories,
  defaultModule,
  defaultParentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: CategoryRow | null;
  modules: ModuleRow[];
  allCategories: CategoryRow[];
  defaultModule?: string;
  defaultParentId?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<FormState>(() => (category ? fromRow(category) : blank(defaultModule ?? modules[0]?.key ?? "", defaultParentId)));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mod = modules.find((m) => m.key === form.module_key);
  const has = (f: string) => mod?.category_fields.includes(f);
  const parents = allCategories.filter((c) => c.module_key === form.module_key && c.id !== category?.id);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  function submit() {
    start(async () => {
      const res = await saveCategory({
        id: category?.id,
        ...form,
        parent_id: form.parent_id || null,
        slug: category ? undefined : form.slug || undefined,
        gender: (form.gender || null) as "male" | "female" | "all" | null,
        timing_seconds: form.timing_seconds === "" ? null : Number(form.timing_seconds),
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(category ? "Category updated" : "Category created");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>{mod?.description ?? "Categories group templates and appear in the mobile app."}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Module" required error={errors.module_key}>
              <SimpleSelect value={form.module_key} onChange={(v) => setForm((f) => ({ ...f, module_key: v, parent_id: "" }))} options={modules.map((m) => ({ value: m.key, label: m.name }))} disabled={!!category} />
            </Field>
          </div>

          <Field label="Name" htmlFor="c-name" required error={errors.name}>
            <Input id="c-name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} autoFocus />
          </Field>

          {has("image") && (
            <Field label="Cover image">
              <ImageUploader value={form.image_path} onChange={(p) => set("image_path", p)} folder={`categories/${form.module_key}`} />
            </Field>
          )}
          {has("media") && (
            <Field label="Carousel media" help="Video (MP4/WebM) or image shown for this entry in the app's top carousel.">
              <ImageUploader value={form.media_path} kind="any" onChange={(p, k) => setForm((f) => ({ ...f, media_path: p, media_type: p ? (k ?? f.media_type) : null }))} folder="carousel" />
            </Field>
          )}
          {has("timing") && (
            <Field label="Display time (seconds)" htmlFor="c-timing" help="How long the carousel shows this entry. Use the video length for videos." error={errors.timing_seconds}>
              <Input id="c-timing" type="number" min={0} step="0.5" value={form.timing_seconds} onChange={(e) => set("timing_seconds", e.target.value)} className="w-40" />
            </Field>
          )}

          <Field label="Show in apps" required error={errors.platforms} help="The category appears only in the selected apps.">
            <div className="flex gap-2">
              {PLATFORMS.map((p) => {
                const on = form.platforms.includes(p);
                return (
                  <Button key={p} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on}
                    onClick={() => set("platforms", on ? form.platforms.filter((x) => x !== p) : [...form.platforms, p])}>
                    {p === "android" ? "Android" : "iOS"}
                  </Button>
                );
              })}
            </div>
          </Field>

          <label className="flex items-center justify-between gap-3 rounded-lg border bg-card/40 p-3 text-sm">
            <span>
              <span className="font-medium">Published</span>
              <span className="block text-xs text-muted-foreground">Switch on to show this in the app. Off = draft.</span>
            </span>
            <Switch checked={form.is_published} onCheckedChange={(v) => set("is_published", v)} />
          </label>

          <MoreOptions label="More options" hint="parent, id, description, group" forceOpen={!!(errors.parent_id || errors.slug)}>
            <Field label="Parent category" help="Leave empty for a top-level category." error={errors.parent_id}>
              <SimpleSelect
                value={form.parent_id}
                onChange={(v) => set("parent_id", v === "__none" ? "" : v)}
                placeholder="None (top level)"
                options={[{ value: "__none", label: "None (top level)" }, ...parents.map((p) => ({ value: p.id, label: p.name }))]}
              />
            </Field>
          {!category && (
            <Field label="Public id (slug)" htmlFor="c-slug" help="Used in mobile API URLs, e.g. /api/images?category=old_money. Auto-generated from the name when empty. Cannot be changed later." error={errors.slug}>
              <Input id="c-slug" value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto" maxLength={64} className="font-mono" />
            </Field>
          )}
          {category && (
            <p className="text-xs text-muted-foreground">
              Public id: <code className="rounded bg-muted px-1 py-0.5">{category.slug}</code>
            </p>
          )}

          {has("subtitle") && (
            <Field label="Sub title" htmlFor="c-sub">
              <Input id="c-sub" value={form.subtitle} onChange={(e) => set("subtitle", e.target.value)} maxLength={200} />
            </Field>
          )}
          {has("description") && (
            <Field label="Description" htmlFor="c-desc">
              <Textarea id="c-desc" value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} maxLength={1000} />
            </Field>
          )}
          {has("gender") && (
            <Field label="Gender">
              <SimpleSelect value={form.gender} onChange={set.bind(null, "gender")} placeholder="Not set" options={GENDERS.map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) }))} />
            </Field>
          )}
            <div className="grid gap-3 rounded-lg border p-3">
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">Group</span>
                  <span className="block text-xs text-muted-foreground">Contains sub-categories (shown nested in the app). It can also hold templates of its own.</span>
                </span>
                <Switch checked={form.is_group} onCheckedChange={(v) => set("is_group", v)} />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">Enabled</span>
                  <span className="block text-xs text-muted-foreground">Disabled categories are hidden everywhere in the app.</span>
                </span>
                <Switch checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
              </label>
            </div>
          </MoreOptions>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {category ? "Save changes" : "Create category"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while open, so every opening starts from fresh state. */
export function CategoryForm(props: ComponentProps<typeof CategoryFormInner>) {
  return props.open ? <CategoryFormInner key={props.category?.id ?? "new"} {...props} /> : null;
}
