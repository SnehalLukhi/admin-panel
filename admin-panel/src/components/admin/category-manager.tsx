"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, FolderTree, Pencil, Plus, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CategoryForm } from "@/components/admin/category-form";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EmptyState } from "@/components/admin/empty-state";
import { SortableList } from "@/components/admin/sortable-list";
import { Thumb } from "@/components/admin/thumb";
import { CopyPlatformDialog } from "@/components/admin/copy-platform-dialog";
import { PlatformBadge, PlatformFilterSelect, type PlatformFilter } from "@/components/admin/platform-select";
import { copyCategoryForPlatform, deleteCategory, getCategoryDependencies, reorderCategories, setCategoryFlag } from "@/actions/categories";
import { PLATFORM_LABEL, choiceOf, showsIn } from "@/lib/platforms";
import type { CategoryRow, ModuleRow } from "@/lib/types";

type Counts = Record<string, { total: number; published: number; preview?: string }>;

export function DeleteCategory({ category, onClose, onDeleted }: { category: CategoryRow | null; onClose: () => void; onDeleted?: () => void }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<{ id: string; deps: { childCategories: number; templates: number } } | null>(null);
  useEffect(() => {
    if (!category) return;
    let cancelled = false;
    getCategoryDependencies(category.id)
      .catch(() => ({ childCategories: 0, templates: 0 }))
      .then((deps) => {
        if (!cancelled) setLoaded({ id: category.id, deps });
      });
    return () => {
      cancelled = true;
    };
  }, [category]);
  const deps = loaded && loaded.id === category?.id ? loaded.deps : null;

  const blockedByChildren = (deps?.childCategories ?? 0) > 0;
  const c = choiceOf(category?.platforms);
  const where = c === "both" ? "both apps (Android and iOS)" : `the ${PLATFORM_LABEL[c]} app`;
  return (
    <ConfirmDialog
      open={!!category}
      onOpenChange={(o) => !o && onClose()}
      title={`Delete "${category?.name}"?`}
      confirmLabel={blockedByChildren ? "Cannot delete" : "Delete category"}
      requireText={deps && deps.templates > 0 && !blockedByChildren ? category?.name : undefined}
      description={
        !deps ? (
          "Checking what depends on this category…"
        ) : blockedByChildren ? (
          <span>This category has {deps.childCategories} sub-categories. Move or delete them first.</span>
        ) : deps.templates > 0 ? (
          <span>
            This also permanently deletes its <strong>{deps.templates}</strong> templates. They disappear from {where}. Uploaded files stay in the media library.
          </span>
        ) : (
          `This category is empty. It will be removed from ${where}.`
        )
      }
      onConfirm={async () => {
        if (!category || !deps || blockedByChildren) return;
        const res = await deleteCategory(category.id, { deleteTemplates: deps.templates > 0 });
        if (!res.ok) return void toast.error(res.error);
        toast.success("Category deleted");
        onClose();
        if (onDeleted) onDeleted();
        else router.refresh();
      }}
    />
  );
}

export function CategoryManager({
  categories,
  allCategories,
  modules,
  counts,
  canWrite,
  canDelete,
  defaultModule,
  defaultParentId,
  flat,
}: {
  categories: CategoryRow[];
  allCategories: CategoryRow[];
  modules: ModuleRow[];
  counts: Counts;
  canWrite: boolean;
  canDelete: boolean;
  defaultModule?: string;
  defaultParentId?: string;
  /** show only real categories (hide empty group wrapper rows); groups appear only as a label */
  flat?: boolean;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [form, setForm] = useState<{ open: boolean; category: CategoryRow | null; parentId?: string }>({ open: false, category: null, parentId: defaultParentId });
  const [removing, setRemoving] = useState<CategoryRow | null>(null);
  const [copying, setCopying] = useState<CategoryRow | null>(null);
  const [app, setApp] = useState<PlatformFilter>("all");
  // With an app selected, the list shows exactly the categories that app receives.
  const categoriesShown = app === "all" ? categories : categories.filter((c) => showsIn(c.platforms, app));
  const reorderOff = app !== "all";

  const moduleName = (key: string) => modules.find((m) => m.key === key)?.name ?? key;
  const sections = modules.filter((m) => categoriesShown.some((c) => c.module_key === m.key));

  function flag(c: CategoryRow, f: "is_active" | "is_published", v: boolean) {
    start(async () => {
      const res = await setCategoryFlag(c.id, f, v);
      if (!res.ok) toast.error(res.error);
      router.refresh();
    });
  }

  async function reorder(ids: string[]) {
    const res = await reorderCategories(ids);
    if (!res.ok) toast.error(res.error);
    else router.refresh();
    return res.ok;
  }

  function renderRow(c: CategoryRow) {
    const n = counts[c.id];
    // own image first; else the first template's preview; groups fall back to their first child
    const child = c.is_group ? allCategories.find((x) => x.parent_id === c.id && (x.image_path || counts[x.id]?.preview)) : undefined;
    const thumb = c.image_path ?? c.media_path ?? n?.preview ?? child?.image_path ?? (child ? counts[child.id]?.preview : undefined);
    return (
      <>
        <Thumb path={thumb} alt={c.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link href={`/categories/${c.id}`} className="truncate font-medium hover:underline">
              {c.name}
            </Link>
            {c.is_group && <Badge variant="outline">Group</Badge>}
            <PlatformBadge platforms={c.platforms} />
          </div>
          <p className="truncate text-xs text-muted-foreground">
            <span className="font-mono">{c.slug}</span>
            {(!c.is_group || (flat && n?.total)) && <> · {n ? `${n.total} templates (${n.published} published)` : "no templates"}</>}
            {flat && c.parent_id && <> · in {allCategories.find((p) => p.id === c.parent_id)?.name}</>}
          </p>
        </div>
        <label className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex" title="Enabled">
          On
          <Switch size="sm" checked={c.is_active} disabled={!canWrite} onCheckedChange={(v) => flag(c, "is_active", v)} />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Published to the app">
          <span className="hidden sm:inline">Live</span>
          <Switch size="sm" checked={c.is_published} disabled={!canWrite} onCheckedChange={(v) => flag(c, "is_published", v)} />
        </label>
        <div className="flex shrink-0 items-center">
          {canWrite && c.is_group && (
            <Button variant="ghost" size="icon-sm" aria-label="Add sub-category" title="Add sub-category" onClick={() => setForm({ open: true, category: null, parentId: c.id })}>
              <Plus />
            </Button>
          )}
          {canWrite && (
            <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => setForm({ open: true, category: c })}>
              <Pencil />
            </Button>
          )}
          {canWrite && !c.is_group && (
            <Button variant="ghost" size="icon-sm" aria-label="Separate copy for another app" title="Separate copy for another app" onClick={() => setCopying(c)}>
              <Smartphone />
            </Button>
          )}
          {canDelete && (
            <Button variant="ghost" size="icon-sm" aria-label="Delete" onClick={() => setRemoving(c)}>
              <Trash2 className="text-destructive" />
            </Button>
          )}
          <Button variant="outline" size="sm" className="ml-1" nativeButton={false} render={<Link href={`/categories/${c.id}`} />}>
            Templates <ChevronRight />
          </Button>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Show categories for</span>
          <PlatformFilterSelect value={app} onChange={setApp} />
        </div>
        {canWrite && (
          <Button onClick={() => setForm({ open: true, category: null, parentId: defaultParentId })}>
            <Plus /> New category
          </Button>
        )}
      </div>
      {reorderOff && <p className="-mt-3 text-xs text-muted-foreground">Showing what the {PLATFORM_LABEL[app as "android" | "ios"]} app receives. Switch to “All apps” to change the order.</p>}

      {categories.length === 0 && (
        <EmptyState
          icon={FolderTree}
          title="No categories yet"
          description="Create your first category, then open it to add templates."
          action={canWrite ? <Button onClick={() => setForm({ open: true, category: null, parentId: defaultParentId })}><Plus /> New category</Button> : undefined}
        />
      )}

      {sections.map((m) => {
        const inModule = categoriesShown.filter((c) => c.module_key === m.key);
        const roots = inModule.filter((c) => !c.parent_id || !inModule.some((p) => p.id === c.parent_id));
        if (flat) {
          // Only categories that hold templates: children first, a group itself only if it has templates of its own.
          const list = roots.flatMap((r) => {
            const kids = inModule.filter((k) => k.parent_id === r.id);
            // A group with sub-categories (with or without templates of its own) keeps its sub-categories inside the same card (rendered nested below).
            if (r.is_group && kids.length > 0) return [r];
            return r.is_group ? [...(counts[r.id]?.total || kids.length === 0 ? [r] : []), ...kids] : [r];
          });
          // Split into runs that share a parent (a group's sub-categories, or top-level ones). Dragging works
          // inside a run, so the order saved matches what the app receives.
          const parentKey = (c: CategoryRow) => (c.parent_id && inModule.some((p) => p.id === c.parent_id) ? c.parent_id : "root");
          const runs: { key: string; items: CategoryRow[] }[] = [];
          for (const c of list) {
            const key = parentKey(c);
            const last = runs[runs.length - 1];
            if (last && last.key === key) last.items.push(c);
            else runs.push({ key, items: [c] });
          }
          // Top-level runs are split by groups, so save the whole top-level order with this run's new order slotted in.
          const reorderRun = (run: { key: string; items: CategoryRow[] }) => (ids: string[]) => {
            if (run.key !== "root") return reorder(ids);
            const inRun = new Set(run.items.map((i) => i.id));
            const queue = [...ids];
            return reorder(roots.map((r) => (inRun.has(r.id) ? queue.shift()! : r.id)));
          };
          return (
            <section key={m.key}>
              {sections.length > 1 && <h2 className="mb-2 text-sm font-medium text-muted-foreground">{moduleName(m.key)}</h2>}
              <div className="space-y-3">
                {runs.map((run, i) => (
                  <SortableList
                    key={`${run.key}-${i}`}
                    items={run.items}
                    disabled={!canWrite || reorderOff}
                    onReorder={reorderRun(run)}
                    renderItem={(c) => {
                      const nested = c.is_group ? inModule.filter((k) => k.parent_id === c.id) : [];
                      return (
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 sm:gap-3">{renderRow(c)}</div>
                          {nested.length > 0 && (
                            <div className="mt-2 ml-2 border-l pl-3 sm:ml-6">
                              <SortableList items={nested} disabled={!canWrite || reorderOff} onReorder={reorder} renderItem={(k) => <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">{renderRow(k)}</div>} />
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                ))}
              </div>
            </section>
          );
        }
        return (
          <section key={m.key}>
            {sections.length > 1 && <h2 className="mb-2 text-sm font-medium text-muted-foreground">{moduleName(m.key)}</h2>}
            <SortableList
              items={roots}
              disabled={!canWrite || reorderOff}
              onReorder={reorder}
              renderItem={(c) => {
                const kids = inModule.filter((k) => k.parent_id === c.id);
                return (
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 sm:gap-3">{renderRow(c)}</div>
                    {kids.length > 0 && (
                      <div className="mt-2 ml-2 border-l pl-3 sm:ml-6">
                        <SortableList items={kids} disabled={!canWrite || reorderOff} onReorder={reorder} renderItem={(k) => <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">{renderRow(k)}</div>} />
                      </div>
                    )}
                  </div>
                );
              }}
            />
          </section>
        );
      })}

      <CategoryForm
        open={form.open}
        onOpenChange={(o) => setForm((f) => ({ ...f, open: o }))}
        category={form.category}
        modules={modules}
        allCategories={allCategories}
        defaultModule={form.category?.module_key ?? defaultModule}
        defaultParentId={form.parentId}
      />
      <DeleteCategory category={removing} onClose={() => setRemoving(null)} />
      <CopyPlatformDialog
        key={copying?.id ?? "none"}
        item={copying ? { name: copying.name, id: copying.slug, platforms: copying.platforms } : null}
        kind="category (with its templates)"
        idLabel="id"
        onCopy={(target, slug) => copyCategoryForPlatform(copying!.id, target, slug)}
        onClose={() => setCopying(null)}
        onDone={() => { setCopying(null); router.refresh(); }}
      />
    </div>
  );
}
