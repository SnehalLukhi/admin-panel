"use client";

import { useMemo, useState, useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/field";
import { MoreOptions } from "@/components/admin/more-options";
import { ImageUploader } from "@/components/admin/image-uploader";
import { SimpleSelect } from "@/components/admin/simple-select";
import { saveTemplate } from "@/actions/templates";
import { PlatformSelect } from "@/components/admin/platform-select";
import { ASPECT_RATIOS, GENDERS } from "@/lib/fields";
import { BOTH, PLATFORM_LABEL, allowedChoices, choiceOf, platformsOf } from "@/lib/platforms";
import type { CategoryRow, ModuleRow, Platform, TemplateRow } from "@/lib/types";

interface FormState {
  category_id: string;
  slug: string;
  name: string;
  description: string;
  preview_path: string | null;
  before_path: string | null;
  gender: string;
  aspect_ratio: string;
  cost_coins: string;
  num_inputs: string;
  min_people: string;
  prompt: string;
  negative_prompt: string;
  style_title_prompt: string;
  style_desc_prompt: string;
  value: string;
  color: string;
  sub_title: string;
  params: string;
  is_active: boolean;
  is_published: boolean;
  platforms: Platform[];
}

const blank = (category_id: string, cost: number, platforms: Platform[]): FormState => ({
  category_id, slug: "", name: "", description: "", preview_path: null, before_path: null, gender: "", aspect_ratio: "9:16", cost_coins: String(cost), num_inputs: "1", min_people: "1",
  prompt: "", negative_prompt: "", style_title_prompt: "", style_desc_prompt: "", value: "", color: "", sub_title: "", params: "{}", is_active: true, is_published: false, platforms,
});

const fromRow = (t: TemplateRow): FormState => ({
  category_id: t.category_id, slug: t.slug, name: t.name, description: t.description ?? "", preview_path: t.preview_path, before_path: t.before_path, gender: t.gender ?? "",
  aspect_ratio: t.aspect_ratio, cost_coins: String(t.cost_coins), num_inputs: String(t.num_inputs), min_people: String(t.min_people), prompt: t.prompt ?? "",
  negative_prompt: t.negative_prompt ?? "", style_title_prompt: t.style_title_prompt ?? "", style_desc_prompt: t.style_desc_prompt ?? "", value: t.value ?? "", color: t.color ?? "",
  sub_title: t.sub_title ?? "", params: JSON.stringify(t.params ?? {}, null, 2), is_active: t.is_active, is_published: t.is_published,
  platforms: t.platforms?.length ? t.platforms : [...BOTH],
});

function TemplateFormInner({
  open,
  onOpenChange,
  template,
  categories,
  modules,
  defaultCategoryId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: TemplateRow | null;
  /** categories a template may live in (no groups) */
  categories: CategoryRow[];
  modules: ModuleRow[];
  defaultCategoryId?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const modOf = (catId: string) => modules.find((m) => m.key === categories.find((c) => c.id === catId)?.module_key);
  const [form, setForm] = useState<FormState>(() => {
    if (template) return fromRow(template);
    const id = defaultCategoryId ?? categories[0]?.id ?? "";
    return blank(id, modOf(id)?.default_cost ?? 10, platformsOf(choiceOf(categories.find((c) => c.id === id)?.platforms)));
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mod = modOf(form.category_id);
  const catPlatforms = categories.find((c) => c.id === form.category_id)?.platforms;
  const allowed = allowedChoices(catPlatforms);
  const narrowed = !allowed.includes(choiceOf(form.platforms));
  const has = (f: string) => mod?.template_fields.includes(f) ?? false;
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: `${modules.find((m) => m.key === c.module_key)?.name ?? c.module_key} · ${c.name}` })),
    [categories, modules],
  );

  function submit() {
    let params: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(form.params || "{}");
      if (typeof parsed !== "object" || Array.isArray(parsed) || parsed === null) throw new Error();
      params = parsed;
    } catch {
      setErrors({ params: "Must be a valid JSON object, e.g. {}" });
      return toast.error("Extra parameters must be a valid JSON object.");
    }
    start(async () => {
      const res = await saveTemplate({
        id: template?.id,
        category_id: form.category_id,
        slug: template ? undefined : form.slug || undefined,
        name: form.name,
        description: form.description,
        preview_path: form.preview_path,
        before_path: has("before_image") ? form.before_path : null,
        gender: (form.gender || null) as "male" | "female" | "all" | null,
        aspect_ratio: form.aspect_ratio,
        cost_coins: form.cost_coins,
        num_inputs: form.num_inputs,
        min_people: form.min_people,
        prompt: form.prompt,
        negative_prompt: form.negative_prompt,
        style_title_prompt: form.style_title_prompt,
        style_desc_prompt: form.style_desc_prompt,
        value: form.value,
        color: form.color,
        sub_title: form.sub_title,
        params,
        is_active: form.is_active,
        is_published: form.is_published,
        // A template inside a one-app category keeps its saved choice (shown there only, because of the category).
        platforms: form.platforms,
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        void toast.error(res.error);
        return;
      }
      toast.success(template ? "Template updated" : "Template created");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        <SheetHeader className="border-b">
          <SheetTitle>{template ? `Edit ${mod?.singular_label.toLowerCase() ?? "template"}` : `New ${mod?.singular_label.toLowerCase() ?? "template"}`}</SheetTitle>
          <SheetDescription>{mod ? `Fill the name, image and prompt, then switch on Published. (${mod.name})` : "Choose a category first."}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4">
          <Field label="Category" required error={errors.category_id} help="The template appears inside this category in the app.">
            <SimpleSelect
              value={form.category_id}
              onChange={(v) => setForm((f) => {
                const ok = allowedChoices(categories.find((c) => c.id === v)?.platforms);
                return { ...f, category_id: v, cost_coins: template ? f.cost_coins : String(modOf(v)?.default_cost ?? f.cost_coins), platforms: ok.includes(choiceOf(f.platforms)) ? f.platforms : platformsOf(ok[0]) };
              })}
              options={categoryOptions}
              placeholder="Select a category"
            />
          </Field>

          <Field label="Preview image" help="Shown on the template card in the app. Best size: 9:16 portrait.">
            <ImageUploader portrait value={form.preview_path} onChange={(p) => set("preview_path", p)} folder={`templates/${mod?.key ?? "general"}`} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="t-name" required error={errors.name} className="sm:col-span-2">
              <Input id="t-name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={160} />
            </Field>
            {has("value") && (
              <Field label="Value" htmlFor="t-value" help="Exact value the generate API receives." error={errors.value}>
                <Input id="t-value" value={form.value} onChange={(e) => set("value", e.target.value)} className="font-mono" />
              </Field>
            )}
            {has("color") && (
              <Field label="Hair color" htmlFor="t-color">
                <Input id="t-color" value={form.color} onChange={(e) => set("color", e.target.value)} />
              </Field>
            )}
          </div>

          {has("before_image") && (
            <Field label="Before image" help="Original photo shown next to the result.">
              <ImageUploader value={form.before_path} onChange={(p) => set("before_path", p)} folder={`templates/${mod?.key ?? "general"}/before`} />
            </Field>
          )}
          {has("prompt") && (
            <Field label="AI prompt" htmlFor="t-prompt" error={errors.prompt}>
              <Textarea id="t-prompt" rows={5} value={form.prompt} onChange={(e) => set("prompt", e.target.value)} />
            </Field>
          )}
          {has("style_title_prompt") && (
            <Field label="Style title prompt" htmlFor="t-stp" help={`Sent as style_title. ${form.style_title_prompt.length}/500 characters recommended by the AI provider.`}>
              <Textarea id="t-stp" rows={4} value={form.style_title_prompt} onChange={(e) => set("style_title_prompt", e.target.value)} />
            </Field>
          )}
          {has("style_desc_prompt") && (
            <Field label="Style description prompt" htmlFor="t-sdp" help={`Sent as style_desc. ${form.style_desc_prompt.length}/1000 characters recommended by the AI provider.`}>
              <Textarea id="t-sdp" rows={5} value={form.style_desc_prompt} onChange={(e) => set("style_desc_prompt", e.target.value)} />
            </Field>
          )}


          <Field
            label="Show in apps"
            required
            error={errors.platforms}
            help={allowed.length === 1
              ? `This category is shown only in the ${PLATFORM_LABEL[allowed[0]]} app, so its templates are too.`
              : "Android, iOS or Both. Choose one app to give that app its own template."}
          >
            <PlatformSelect value={narrowed ? platformsOf(allowed[0]) : form.platforms} onChange={(p) => set("platforms", p)} allowed={allowed} />
          </Field>

          <label className="flex items-center justify-between gap-3 rounded-lg border bg-card/40 p-3 text-sm">
            <span>
              <span className="font-medium">Published</span>
              <span className="block text-xs text-muted-foreground">Switch on to show this in the app. Off = draft.</span>
            </span>
            <Switch checked={form.is_published} onCheckedChange={(v) => set("is_published", v)} />
          </label>

          <MoreOptions label="More options" hint="id, description, cost, size, extra settings" forceOpen={!!(errors.slug || errors.cost_coins || errors.aspect_ratio || errors.params)}>
            <div className="grid gap-4 sm:grid-cols-2">
            {!template ? (
              <Field label="Public id (slug)" htmlFor="t-slug" help="Used by the mobile API. Auto-generated when empty; fixed after creation." error={errors.slug} className="sm:col-span-2">
                <Input id="t-slug" value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto" className="font-mono" maxLength={120} />
              </Field>
            ) : (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Public id: <code className="rounded bg-muted px-1 py-0.5">{template.slug}</code>
              </p>
            )}

            {has("description") && (
              <Field label="Description" htmlFor="t-desc" className="sm:col-span-2">
                <Textarea id="t-desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
              </Field>
            )}
            {has("sub_title") && (
              <Field label="Sub title" htmlFor="t-sub" className="sm:col-span-2">
                <Input id="t-sub" value={form.sub_title} onChange={(e) => set("sub_title", e.target.value)} />
              </Field>
            )}
            {has("gender") && (
              <Field label="Gender">
                <SimpleSelect value={form.gender} onChange={(v) => set("gender", v)} placeholder="Not set" options={GENDERS.map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) }))} />
              </Field>
            )}
            {has("cost_coins") && (
              <Field label="Credit / token cost" htmlFor="t-cost" error={errors.cost_coins}>
                <Input id="t-cost" type="number" min={0} value={form.cost_coins} onChange={(e) => set("cost_coins", e.target.value)} />
              </Field>
            )}
            {has("aspect_ratio") && (
              <Field label="Aspect ratio" error={errors.aspect_ratio}>
                <SimpleSelect value={form.aspect_ratio} onChange={(v) => set("aspect_ratio", v)} options={ASPECT_RATIOS.map((a) => ({ value: a, label: a }))} />
              </Field>
            )}
            {has("num_inputs") && (
              <Field label="Input photos" htmlFor="t-in">
                <Input id="t-in" type="number" min={0} max={10} value={form.num_inputs} onChange={(e) => set("num_inputs", e.target.value)} />
              </Field>
            )}
            {has("min_people") && (
              <Field label="Minimum people in photo" htmlFor="t-min">
                <Input id="t-min" type="number" min={0} max={20} value={form.min_people} onChange={(e) => set("min_people", e.target.value)} />
              </Field>
            )}
            </div>
          {has("negative_prompt") && (
            <Field label="Negative prompt" htmlFor="t-neg">
              <Textarea id="t-neg" rows={2} value={form.negative_prompt} onChange={(e) => set("negative_prompt", e.target.value)} />
            </Field>
          )}
          <Field label="Extra parameters (JSON)" htmlFor="t-params" help="Optional additional supported parameters, stored with the template." error={errors.params}>
            <Textarea id="t-params" rows={3} value={form.params} onChange={(e) => set("params", e.target.value)} className="font-mono text-xs" />
          </Field>

            <div className="rounded-lg border p-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">Enabled</span>
              <Switch checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
            </label>
            </div>
          </MoreOptions>
        </div>

        <SheetFooter className="flex-row justify-end border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending || !form.category_id}>
            {pending && <Loader2 className="animate-spin" />}
            {template ? "Save changes" : "Create"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** Mounted only while open, so every opening starts from fresh state. */
export function TemplateForm(props: ComponentProps<typeof TemplateFormInner>) {
  return props.open ? <TemplateFormInner key={props.template?.id ?? "new"} {...props} /> : null;
}
