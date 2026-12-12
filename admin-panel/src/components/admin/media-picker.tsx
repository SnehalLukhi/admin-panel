/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { Loader2, Play, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Item {
  id: string;
  path: string;
  name: string;
  kind: "image" | "video";
  url: string | null;
}

export function MediaPicker({
  open,
  onOpenChange,
  kind,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "image" | "video" | "any";
  onPick: (path: string, kind: "image" | "video") => void;
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({ q });
      if (kind !== "any") params.set("kind", kind);
      const res = await fetch(`/api/media/list?${params}`);
      const json = res.ok ? await res.json() : { items: [] };
      setItems(json.items);
      setLoading(false);
    }, 250);
    return () => clearTimeout(t);
  }, [open, q, kind]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Media library</DialogTitle>
          <DialogDescription>Choose a file you uploaded earlier.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search by file name" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4 md:grid-cols-6">
          {loading && (
            <div className="col-span-full flex justify-center py-8">
              <Loader2 className="animate-spin text-muted-foreground" />
            </div>
          )}
          {!loading && items.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">No files found.</p>}
          {items.map((it) => (
            <Button
              key={it.id}
              type="button"
              variant="outline"
              className="relative h-auto aspect-square overflow-hidden p-0"
              title={it.name}
              onClick={() => {
                onPick(it.path, it.kind);
                onOpenChange(false);
              }}
            >
              {it.kind === "video" ? (
                <>
                  <video src={it.url ?? undefined} className="size-full object-cover" muted preload="metadata" />
                  <Play className="absolute size-5 text-white drop-shadow" />
                </>
              ) : (
                <img src={it.url ?? ""} alt={it.name} loading="lazy" className="size-full object-cover" />
              )}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
