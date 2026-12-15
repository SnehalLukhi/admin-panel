"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Home, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EmptyState } from "@/components/admin/empty-state";
import { Field } from "@/components/admin/field";
import { ImageUploader } from "@/components/admin/image-uploader";
import { SortableList } from "@/components/admin/sortable-list";
import { Thumb } from "@/components/admin/thumb";
import { Panel } from "@/components/admin/layout-kit";
import { CopyPlatformDialog } from "@/components/admin/copy-platform-dialog";
import { PlatformBadge, PlatformFilterSelect, PlatformSelect, type PlatformFilter } from "@/components/admin/platform-select";
import { copyHomeSlotForPlatform, deleteHomeSlot, reorderHomeSlots, saveHomeSlot } from "@/actions/home";
import { BOTH, PLATFORM_LABEL, choiceOf, showsIn } from "@/lib/platforms";
import type { HomeSlot, Platform } from "@/lib/types";

export const SUGGESTED_GROUPS = [
  { key: "home_images", label: "Home images", hint: "Cards on the home screen (header + description)." },
  { key: "intro_images", label: "Intro images", hint: "Onboarding images (header + description)." },
  { key: "home_videos", label: "Home videos", hint: "Animated previews on the home screen." },
  { key: "intro_videos", label: "Intro videos", hint: "Onboarding animated previews." },
  { key: "premium_videos", label: "Premium videos", hint: "Premium / paywall screen media." },
  { key: "get_coins_videos", label: "Get-coins videos", hint: "Coin purchase screen media." },
  { key: "pro_videos", label: "Pro videos", hint: "Pro upgrade media." },
];

interface Draft { id?: string; group_key: string; slot_key: string; title: string; description: string; media_path: string | null; media_type: "image" | "video"; is_active: boolean; platforms: Platform[] }

export function HomeSlotManager({ slots, canWrite, canDelete }: { slots: HomeSlot[]; canWrite: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<HomeSlot | null>(null);
  const [copying, setCopying] = useState<HomeSlot | null>(null);
  const [app, setApp] = useState<PlatformFilter>("all");

  const groupKeys = [...new Set([...SUGGESTED_GROUPS.map((g) => g.key), ...slots.map((s) => s.group_key)])];
  // With an app selected, the page shows exactly what that app receives.
  const shown = app === "all" ? slots : slots.filter((s) => showsIn(s.platforms, app));
  const used = groupKeys.filter((g) => shown.some((s) => s.group_key === g));
  const label = (k: string) => SUGGESTED_GROUPS.find((g) => g.key === k)?.label ?? k.replace(/_/g, " ");

  function save() {
    if (!draft) return;
    start(async () => {
      const res = await saveHomeSlot(draft);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        void toast.error(res.error);
        return;
      }
      toast.success("Saved");
      setDraft(null);
      router.refresh();
    });
  }

  const blank = (group_key: string): Draft => ({ group_key, slot_key: "", title: "", description: "", media_path: null, media_type: group_key.includes("video") ? "video" : "image", is_active: true, platforms: app === "all" ? [...BOTH] : [app] });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Show content for</span>
          <PlatformFilterSelect value={app} onChange={setApp} />
        </div>
        {canWrite && <Button onClick={() => setDraft(blank("home_images"))}><Plus /> Add item</Button>}
      </div>
      {app !== "all" && <p className="text-xs text-muted-foreground">Showing what the {PLATFORM_LABEL[app]} app receives. Switch to “All apps” to change the order.</p>}
      {slots.length === 0 && <EmptyState icon={Home} title="No home screen content yet" description="Add images and videos with headers and descriptions for the home, intro and premium screens." />}

      {used.map((g) => (
        <Panel
          key={g}
          flush
          title={<span className="capitalize">{label(g)}</span>}
          description={`${SUGGESTED_GROUPS.find((x) => x.key === g)?.hint ?? "Custom group."} · ${shown.filter((s) => s.group_key === g).length} item(s)`}
          actions={canWrite ? <Button size="sm" variant="outline" onClick={() => setDraft(blank(g))}><Plus /> Add</Button> : undefined}
        >
          <SortableList
            flush
            items={shown.filter((s) => s.group_key === g)}
            disabled={!canWrite || app !== "all"}
            onReorder={async (ids) => {
              const res = await reorderHomeSlots(ids);
              if (!res.ok) toast.error(res.error);
              else router.refresh();
              return res.ok;
            }}
            renderItem={(s) => (
              <>
                <Thumb path={s.media_path} alt={s.title ?? s.slot_key} className="size-14" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.title || s.slot_key}</p>
                  <p className="truncate text-xs text-muted-foreground">{s.description || <span className="font-mono">{s.slot_key}</span>}</p>
                </div>
                <PlatformBadge platforms={s.platforms} />
                {!s.is_active && <span className="text-xs text-muted-foreground">Hidden</span>}
                <div className="flex shrink-0">
                  {canWrite && <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => setDraft({ ...s, title: s.title ?? "", description: s.description ?? "", platforms: s.platforms?.length ? s.platforms : [...BOTH] })}><Pencil /></Button>}
                  {canWrite && <Button variant="ghost" size="icon-sm" aria-label="Separate copy for another app" title="Separate copy for another app" onClick={() => setCopying(s)}><Copy /></Button>}
                  {canDelete && <Button variant="ghost" size="icon-sm" aria-label="Delete" onClick={() => setRemoving(s)}><Trash2 className="text-destructive" /></Button>}
                </div>
              </>
            )}
          />
        </Panel>
      ))}

      <Dialog open={!!draft} onOpenChange={(o) => !pending && !o && setDraft(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit item" : "Add item"}</DialogTitle>
            <DialogDescription>Shown in the app&apos;s {draft ? label(draft.group_key).toLowerCase() : "home"} section.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <Field label="Group" htmlFor="h-group" help="Pick a suggested group or type a new one (lowercase, underscores)." error={errors.group_key}>
                <Input id="h-group" list="home-groups" value={draft.group_key} onChange={(e) => setDraft({ ...draft, group_key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} className="font-mono" />
                <datalist id="home-groups">{groupKeys.map((k) => <option key={k} value={k} />)}</datalist>
              </Field>
              <Field label="Key" htmlFor="h-key" required help="Unique inside the group, e.g. home_image_1." error={errors.slot_key}>
                <Input id="h-key" value={draft.slot_key} onChange={(e) => setDraft({ ...draft, slot_key: e.target.value })} className="font-mono" />
              </Field>
              <Field label="Media">
                <ImageUploader value={draft.media_path} kind="any" folder="home" onChange={(p, k) => setDraft({ ...draft, media_path: p, media_type: k ?? draft.media_type })} />
              </Field>
              <Field label="Header" htmlFor="h-title"><Input id="h-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={200} /></Field>
              <Field label="Description" htmlFor="h-desc"><Textarea id="h-desc" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={1000} /></Field>
              <Field label="Show in apps" required error={errors.platforms} help="Android, iOS or Both.">
                <PlatformSelect value={draft.platforms} onChange={(p) => setDraft({ ...draft, platforms: p })} />
              </Field>
              <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <span className="font-medium">Visible in the app</span>
                <Switch checked={draft.is_active} onCheckedChange={(v) => setDraft({ ...draft, is_active: v })} />
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={pending}>Cancel</Button>
            <Button onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CopyPlatformDialog
        key={copying?.id ?? "none"}
        item={copying ? { name: copying.title || copying.slot_key, id: copying.slot_key, platforms: copying.platforms } : null}
        kind="item"
        idLabel="key"
        onCopy={(target, key) => copyHomeSlotForPlatform(copying!.id, target, key)}
        onClose={() => setCopying(null)}
        onDone={() => { setCopying(null); router.refresh(); }}
      />

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete "${removing?.title || removing?.slot_key}"?`}
        description={`It will be removed from the home content of ${choiceOf(removing?.platforms) === "both" ? "both apps (Android and iOS)" : `the ${PLATFORM_LABEL[choiceOf(removing?.platforms)]} app`}. The uploaded file stays in the media library.`}
        onConfirm={async () => {
          const res = await deleteHomeSlot(removing!.id);
          if (!res.ok) return void toast.error(res.error);
          toast.success("Deleted");
          setRemoving(null);
          router.refresh();
        }}
      />
    </div>
  );
}
