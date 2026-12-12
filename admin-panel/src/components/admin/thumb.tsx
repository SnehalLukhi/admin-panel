/* eslint-disable @next/next/no-img-element */
import { ImageOff, Play } from "lucide-react";
import { isVideoPath, mediaUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Square preview of a stored media path (image or video), with a placeholder when missing. */
export function Thumb({ path, className, alt = "" }: { path: string | null | undefined; className?: string; alt?: string }) {
  const src = mediaUrl(path);
  const box = cn("relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground", className);
  if (!src) {
    return (
      <div className={box}>
        <ImageOff className="size-4" />
      </div>
    );
  }
  if (isVideoPath(path)) {
    return (
      <div className={box}>
        <video src={src} className="size-full object-cover" muted preload="metadata" />
        <Play className="absolute size-4 text-white drop-shadow" />
      </div>
    );
  }
  return (
    <div className={box}>
      <img src={src} alt={alt} loading="lazy" className="size-full object-cover" />
    </div>
  );
}

/** 9:16 portrait preview that fills its parent's width (how a template card looks in the app). */
export function Portrait({ path, alt = "", className }: { path: string | null | undefined; alt?: string; className?: string }) {
  const src = mediaUrl(path);
  const box = cn("relative aspect-[9/16] w-full overflow-hidden bg-muted text-muted-foreground", className);
  if (!src) {
    return (
      <div className={cn(box, "flex flex-col items-center justify-center gap-2")}>
        <ImageOff className="size-6" />
        <span className="text-xs">No preview</span>
      </div>
    );
  }
  if (isVideoPath(path)) {
    return (
      <div className={box}>
        <video src={src} className="size-full object-cover" muted loop playsInline preload="metadata" />
        <Play className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow" />
      </div>
    );
  }
  return (
    <div className={box}>
      <img src={src} alt={alt} loading="lazy" className="size-full object-cover" />
    </div>
  );
}
