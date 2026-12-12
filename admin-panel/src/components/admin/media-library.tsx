/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Play, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EmptyState } from "@/components/admin/empty-state";
import { uploadFile } from "@/components/admin/image-uploader";
import { deleteMedia, findMediaUsage } from "@/actions/media";
import { mediaUrl } from "@/lib/media";
import type { MediaAsset } from "@/lib/types";

const fmt = (n: number | null) => (n == null ? "" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);

export function MediaLibrary({ items, canWrite, canDelete }: { items: MediaAsset[]; canWrite: boolean; canDelete: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<{ asset: MediaAsset; usage: number } | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    let okCount = 0;
    for (const f of Array.from(files)) {
      try {
        await uploadFile(f, "library");
        okCount++;
      } catch (e) {
        toast.error(`${f.name}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    if (okCount) toast.success(`${okCount} file${okCount === 1 ? "" : "s"} uploaded`);
    router.refresh();
  }

  async function askDelete(asset: MediaAsset) {
    const usage = await findMediaUsage(asset.path).catch(() => ({ total: 0 }));
    setRemoving({ asset, usage: usage.total });
  }

  return (
    <div className="space-y-4">
      {canWrite && (
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-card/40 p-8 text-center backdrop-blur-sm transition-colors hover:border-primary/50"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void upload(e.dataTransfer.files);
          }}
        >
          <Button onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Upload />} Upload files
          </Button>
          <p className="text-xs text-muted-foreground">or drop them here · JPG, PNG, WebP, GIF, AVIF (10 MB) · MP4, WebM, MOV (50 MB)</p>
          <input ref={input} type="file" multiple className="hidden" accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(e) => void upload(e.target.files)} />
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState title="No files" description="Files you upload in forms or here appear in this library." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {items.map((a) => {
            const url = mediaUrl(a.path)!;
            return (
              <div key={a.id} className="glass group overflow-hidden rounded-lg border transition-[border-color,box-shadow] duration-150 hover:border-primary/40 hover:shadow-(--shadow-pop)">
                <div className="relative aspect-square bg-muted">
                  {a.kind === "video" ? (
                    <>
                      <video src={url} className="size-full object-cover" muted preload="metadata" />
                      <Play className="absolute top-1/2 left-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow" />
                    </>
                  ) : (
                    <img src={url} alt={a.name} loading="lazy" className="size-full object-cover" />
                  )}
                </div>
                <div className="space-y-1 p-2">
                  <p className="truncate text-xs font-medium" title={a.name}>{a.name}</p>
                  <p className="text-[11px] text-muted-foreground">{fmt(a.size_bytes)} · {a.folder}</p>
                  <div className="flex gap-1">
                    <Button size="icon-xs" variant="outline" aria-label="Copy URL" title="Copy URL" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("URL copied"))}><Copy /></Button>
                    {canDelete && <Button size="icon-xs" variant="outline" aria-label="Delete" onClick={() => askDelete(a)}><Trash2 className="text-destructive" /></Button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.asset.name}?`}
        confirmLabel={removing && removing.usage > 0 ? "Delete anyway" : "Delete"}
        description={removing && removing.usage > 0 ? <span>This file is used by <strong>{removing.usage}</strong> item(s). They will show a missing image.</span> : "This file is not used anywhere. It will be permanently removed."}
        onConfirm={async () => {
          const res = await deleteMedia(removing!.asset.id, true);
          if (!res.ok) return void toast.error(res.error);
          toast.success("File deleted");
          setRemoving(null);
          router.refresh();
        }}
      />
    </div>
  );
}
