"use client";

import { useRef, useState } from "react";
import { FolderOpen, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Portrait, Thumb } from "@/components/admin/thumb";
import { MediaPicker } from "@/components/admin/media-picker";
import { cn } from "@/lib/utils";

export type MediaKind = "image" | "video" | "any";

const ACCEPT: Record<MediaKind, string> = {
  image: "image/jpeg,image/png,image/webp,image/gif,image/avif",
  video: "video/mp4,video/webm,video/quicktime",
  any: "image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime",
};

export async function uploadFile(file: File, folder: string): Promise<{ path: string; kind: "image" | "video" }> {
  const body = new FormData();
  body.append("file", file);
  body.append("folder", folder);
  const res = await fetch("/api/media/upload", { method: "POST", body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Upload failed");
  return { path: json.path, kind: json.kind };
}

/** Upload (or pick from the library) a single image/video and keep its storage path in the form. */
export function ImageUploader({
  value,
  onChange,
  folder = "general",
  kind = "image",
  label,
  className,
  disabled,
  portrait,
}: {
  value: string | null | undefined;
  onChange: (path: string | null, kind?: "image" | "video") => void;
  folder?: string;
  kind?: MediaKind;
  label?: string;
  className?: string;
  disabled?: boolean;
  /** show a 9:16 preview (templates) instead of a small square */
  portrait?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadFile(file, folder);
      onChange(res.path, res.kind);
      toast.success("Uploaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div
      className={cn("flex items-center gap-3 rounded-lg border border-dashed p-2.5 transition-colors", drag && "border-primary bg-primary/5", className)}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (!disabled) void handle(e.dataTransfer.files[0]);
      }}
    >
      {portrait ? (
        <div className="w-24 shrink-0 self-start overflow-hidden rounded-md border sm:w-28">
          <Portrait path={value} alt={label} />
        </div>
      ) : (
        <Thumb path={value} className="size-16" alt={label} />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-muted-foreground">{value ?? "No file selected. Drop a file here or use the buttons."}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={disabled || busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="animate-spin" /> : <Upload />}
            Upload
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={disabled || busy} onClick={() => setPickerOpen(true)}>
            <FolderOpen />
            Library
          </Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" disabled={disabled || busy} onClick={() => onChange(null)}>
              <Trash2 />
              Remove
            </Button>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept={ACCEPT[kind]} className="hidden" onChange={(e) => void handle(e.target.files?.[0])} />
      <MediaPicker open={pickerOpen} onOpenChange={setPickerOpen} kind={kind} onPick={(path, k) => onChange(path, k)} />
    </div>
  );
}
