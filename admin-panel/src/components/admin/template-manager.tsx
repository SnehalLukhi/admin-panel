"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Eye, EyeOff, FolderInput, LayoutTemplate, Pencil, Plus, Search, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EmptyState } from "@/components/admin/empty-state";
import { Field } from "@/components/admin/field";
import { SimpleSelect } from "@/components/admin/simple-select";
import { SortableGrid } from "@/components/admin/sortable-list";
import { TemplateForm } from "@/components/admin/template-form";
import { Portrait } from "@/components/admin/thumb";
import { PublishBadge } from "@/components/admin/status-badges";
import { CopyPlatformDialog } from "@/components/admin/copy-platform-dialog";
import { PlatformBadge, PlatformFilterSelect, PlatformSelect, type PlatformFilter } from "@/components/admin/platform-select";
import { PLATFORM_LABEL, allowedChoices, choiceOf, platformsOf, showsIn } from "@/lib/platforms";
import { cn } from "@/lib/utils";
import { copyTemplateForPlatform, deleteTemplates, duplicateTemplate, moveTemplates, reorderTemplates, setTemplatesFlag, setTemplatesPlatforms } from "@/actions/templates";
import type { CategoryRow, ModuleRow, Platform, TemplateRow } from "@/lib/types";

/** Manages the templates of ONE category: add, edit, drag to reorder, bulk publish / move / delete. */
export function TemplateManager({
  category,
  templates,
  formCategories,
  modules,
  canWrite,
  canDelete,
  initialEditId,
}: {
  category: CategoryRow;
  templates: TemplateRow[];
  formCategories: CategoryRow[];
  modules: ModuleRow[];
  canWrite: boolean;
  canDelete: boolean;
  initialEditId?: string;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const initial = templates.find((t) => t.id === initialEditId) ?? null;
  const [form, setForm] = useState<{ open: boolean; template: TemplateRow | null }>({ open: !!initial, template: initial });
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTo, setMoveTo] = useState("");
  const [app, setApp] = useState<PlatformFilter>("all");
  const [copying, setCopying] = useState<TemplateRow | null>(null);
  const [appsOpen, setAppsOpen] = useState(false);
  const allowed = allowedChoices(category.platforms);
  const [appsValue, setAppsValue] = useState<Platform[]>(platformsOf(allowed[allowed.length - 1]));

  const mod = modules.find((m) => m.key === category.module_key);
  // Apps a template really reaches: its own choice, limited by the category's.
  const reach = (t: TemplateRow): Platform[] => (["android", "ios"] as Platform[]).filter((p) => showsIn(t.platforms, p) && showsIn(category.platforms, p));
  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    const byApp = app === "all" ? templates : templates.filter((t) => showsIn(t.platforms, app) && showsIn(category.platforms, app));
    return s ? byApp.filter((t) => t.name.toLowerCase().includes(s) || t.slug.toLowerCase().includes(s) || (t.value ?? "").toLowerCase().includes(s)) : byApp;
  }, [templates, q, app, category.platforms]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.error);
      else if (success) toast.success(success);
      router.refresh();
    });

  const toggleSel = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const ids = [...selected];
  const allVisibleSelected = visible.length > 0 && visible.every((t) => selected.has(t.id));
  const moveTargets = formCategories.filter((c) => c.id !== category.id && c.module_key === category.module_key);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder={`Search ${templates.length} ${mod?.singular_label.toLowerCase() ?? "template"}s`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <PlatformFilterSelect value={app} onChange={setApp} />
        <div className="flex-1" />
        {canWrite && (
          <Button onClick={() => setForm({ open: true, template: null })}>
            <Plus /> New {mod?.singular_label.toLowerCase() ?? "template"}
          </Button>
        )}
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
          <span className="font-medium">{selected.size} selected</span>
          {canWrite && (
            <>
              <Button size="sm" variant="outline" onClick={() => run(() => setTemplatesFlag(ids, "is_published", true), "Published")}><Eye /> Publish</Button>
              <Button size="sm" variant="outline" onClick={() => run(() => setTemplatesFlag(ids, "is_published", false), "Moved to draft")}><EyeOff /> Unpublish</Button>
              {moveTargets.length > 0 && <Button size="sm" variant="outline" onClick={() => setMoveOpen(true)}><FolderInput /> Move</Button>}
              <Button size="sm" variant="outline" onClick={() => setAppsOpen(true)}><Smartphone /> Set apps</Button>
            </>
          )}
          {canDelete && <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(ids)}><Trash2 /> Delete</Button>}
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      )}

      {templates.length === 0 ? (
        <EmptyState
          icon={LayoutTemplate}
          title="No templates in this category yet"
          description="Add the first one. It stays a draft until you publish it."
          action={canWrite ? <Button onClick={() => setForm({ open: true, template: null })}><Plus /> New {mod?.singular_label.toLowerCase() ?? "template"}</Button> : undefined}
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={Search} title="No matches" description="Try a different search." />
      ) : (
        <>
          <label className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
            <Checkbox checked={allVisibleSelected} onCheckedChange={(v) => setSelected(v ? new Set(visible.map((t) => t.id)) : new Set())} />
            Select all {q ? "matching" : ""}
            <span className="ml-2">{q || app !== "all" ? "· drag to reorder is off while searching or showing one app" : "· drag the handle on a card to reorder"}</span>
          </label>
          <SortableGrid
            items={visible}
            disabled={!canWrite || !!q || app !== "all"}
            onReorder={async (order) => {
              const res = await reorderTemplates(order);
              if (!res.ok) toast.error(res.error);
              else router.refresh();
              return res.ok;
            }}
            renderItem={(t, handle, dragging) => (
              <article className={cn("glass flex h-full flex-col overflow-hidden rounded-lg border transition-[box-shadow,border-color] duration-150 hover:border-primary/40 hover:shadow-(--shadow-pop)", selected.has(t.id) && "border-primary ring-2 ring-primary/30", dragging && "shadow-(--shadow-pop)")}>
                <div className="relative">
                  <button type="button" className="block w-full" onClick={() => setForm({ open: true, template: t })} aria-label={`Edit ${t.name}`}>
                    <Portrait path={t.preview_path} alt={t.name} className={cn(!t.is_active && "opacity-50 grayscale")} />
                  </button>
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
                    <span className="pointer-events-auto rounded-md bg-background/85 p-1 shadow-sm backdrop-blur-sm">
                      <Checkbox checked={selected.has(t.id)} onCheckedChange={(v) => toggleSel(t.id, !!v)} aria-label={`Select ${t.name}`} />
                    </span>
                    <span className="pointer-events-auto">{handle}</span>
                  </div>
                  <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-1">
                    <PublishBadge published={t.is_published} active={t.is_active} />
                    <PlatformBadge platforms={reach(t)} />
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" title={t.name}>{t.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.value ? <span className="font-mono">{t.value}</span> : <span className="font-mono">{t.slug}</span>}
                      {mod?.template_fields.includes("cost_coins") && <> · {t.cost_coins} coins</>}
                    </p>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-1 border-t pt-2">
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Show in the app">
                      Live
                      <Switch size="sm" checked={t.is_published} disabled={!canWrite} onCheckedChange={(v) => run(() => setTemplatesFlag([t.id], "is_published", v))} />
                    </label>
                    <div className="flex">
                      {canWrite && (
                        <>
                          <Button variant="ghost" size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setForm({ open: true, template: t })}><Pencil /></Button>
                          <Button variant="ghost" size="icon-sm" aria-label="Duplicate" title="Duplicate" onClick={() => run(() => duplicateTemplate(t.id), "Duplicated as a draft")}><Copy /></Button>
                          {allowed.length > 1 && <Button variant="ghost" size="icon-sm" aria-label="Separate copy for another app" title="Separate copy for another app" onClick={() => setCopying(t)}><Smartphone /></Button>}
                        </>
                      )}
                      {canDelete && (
                        <Button variant="ghost" size="icon-sm" aria-label="Delete" title="Delete" onClick={() => setConfirmDelete([t.id])}><Trash2 className="text-destructive" /></Button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )}
          />
        </>
      )}

      <TemplateForm open={form.open} onOpenChange={(o) => setForm((f) => ({ ...f, open: o }))} template={form.template} categories={formCategories} modules={modules} defaultCategoryId={category.id} />

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.length ?? 0} template${(confirmDelete?.length ?? 0) === 1 ? "" : "s"}?`}
        description={(() => {
          const sel = templates.filter((t) => confirmDelete?.includes(t.id));
          const apps = [...new Set(sel.flatMap((t) => reach(t)))];
          const where = apps.length === 2 ? "both apps (Android and iOS)" : apps.length === 1 ? `the ${PLATFORM_LABEL[apps[0]]} app` : "the apps";
          return `They will disappear from ${where}. Their uploaded images stay in the media library.`;
        })()}
        onConfirm={async () => {
          const res = await deleteTemplates(confirmDelete ?? []);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Deleted");
          setConfirmDelete(null);
          setSelected(new Set());
          router.refresh();
        }}
      />

      <CopyPlatformDialog
        key={copying?.id ?? "none"}
        item={copying ? { name: copying.name, id: copying.slug, platforms: copying.platforms } : null}
        kind="template"
        idLabel="id"
        onCopy={(target, slug) => copyTemplateForPlatform(copying!.id, target, slug)}
        onClose={() => setCopying(null)}
        onDone={() => { setCopying(null); router.refresh(); }}
      />

      <Dialog open={appsOpen} onOpenChange={setAppsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set apps for {selected.size} template{selected.size === 1 ? "" : "s"}</DialogTitle>
            <DialogDescription>
              {allowed.length === 1 ? `This category is shown only in the ${PLATFORM_LABEL[allowed[0]]} app.` : "Choose which apps show the selected templates."}
            </DialogDescription>
          </DialogHeader>
          <Field label="Show in apps">
            <PlatformSelect value={appsValue} onChange={setAppsValue} allowed={allowed} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAppsOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                setAppsOpen(false);
                run(() => setTemplatesPlatforms(ids, appsValue), `Now shown in: ${PLATFORM_LABEL[choiceOf(appsValue)]}`);
                setSelected(new Set());
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={moveOpen} onOpenChange={setMoveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move {selected.size} template{selected.size === 1 ? "" : "s"}</DialogTitle>
            <DialogDescription>Choose a destination category in the same module.</DialogDescription>
          </DialogHeader>
          <Field label="Destination category">
            <SimpleSelect value={moveTo} onChange={setMoveTo} options={moveTargets.map((c) => ({ value: c.id, label: c.name }))} placeholder="Select a category" />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveOpen(false)}>Cancel</Button>
            <Button
              disabled={!moveTo}
              onClick={() => {
                setMoveOpen(false);
                run(() => moveTemplates(ids, moveTo), "Moved");
                setSelected(new Set());
              }}
            >
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
