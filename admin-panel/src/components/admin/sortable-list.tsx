"use client";

import { useId, useState, type ReactNode } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

function Row({ id, disabled, children, className }: { id: string; disabled?: boolean; children: ReactNode; className?: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-start gap-2 px-2 py-2.5 transition-colors hover:bg-primary/[0.03] sm:gap-3 sm:px-3", isDragging && "relative z-10 bg-card shadow-lg ring-1 ring-primary/40", className)}
    >
      <button
        type="button"
        aria-label="Drag to reorder"
        disabled={disabled}
        className={cn("mt-3 shrink-0 touch-none rounded p-1 text-muted-foreground hover:bg-muted", disabled ? "cursor-not-allowed opacity-30" : "cursor-grab active:cursor-grabbing")}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">{children}</div>
    </div>
  );
}

/**
 * Drag-and-drop ordered list. Optimistic: reorders locally, calls onReorder(ids), and reverts if it throws.
 * `disabled` locks dragging (for example while a filter is applied).
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  disabled,
  flush,
}: {
  items: T[];
  onReorder: (ids: string[]) => Promise<boolean> | boolean;
  renderItem: (item: T) => ReactNode;
  disabled?: boolean;
  /** drop the outer border/radius (when already inside a Panel) */
  flush?: boolean;
}) {
  // Optimistic order: only valid while the server data still has the order it was dragged from.
  const signature = items.map((i) => i.id).join(",");
  const [override, setOverride] = useState<{ signature: string; ids: string[] } | null>(null);
  const byId = new Map(items.map((i) => [i.id, i]));
  const local = override && override.signature === signature ? override.ids.map((id) => byId.get(id)).filter((i): i is T => !!i) : items;
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = local.findIndex((i) => i.id === active.id);
    const to = local.findIndex((i) => i.id === over.id);
    const ids = arrayMove(local, from, to).map((i) => i.id);
    setOverride({ signature, ids });
    const okay = await onReorder(ids);
    if (!okay) setOverride(null);
  }

  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={local.map((i) => i.id)} strategy={verticalListSortingStrategy} disabled={disabled}>
        <div className={cn("divide-y overflow-hidden", !flush && "glass rounded-lg border")}>
          {local.map((item) => (
            <Row key={item.id} id={item.id} disabled={disabled}>
              {renderItem(item)}
            </Row>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function GridCell({ id, disabled, children }: { id: string; disabled?: boolean; children: (handle: ReactNode, dragging: boolean) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const handle = (
    <button
      type="button"
      aria-label="Drag to reorder"
      disabled={disabled}
      className={cn(
        "flex size-7 touch-none items-center justify-center rounded-md bg-background/85 text-foreground shadow-sm backdrop-blur-sm transition-opacity",
        disabled ? "hidden" : "cursor-grab opacity-90 hover:bg-background active:cursor-grabbing sm:opacity-0 sm:group-hover/cell:opacity-100 sm:focus-visible:opacity-100",
      )}
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-4" />
    </button>
  );
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("group/cell relative", isDragging && "z-20 opacity-90")}>
      {children(handle, isDragging)}
    </div>
  );
}

/** Drag-and-drop ordered grid of cards. Same optimistic behaviour as SortableList. */
export function SortableGrid<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  disabled,
  className,
}: {
  items: T[];
  onReorder: (ids: string[]) => Promise<boolean> | boolean;
  renderItem: (item: T, handle: ReactNode, dragging: boolean) => ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const signature = items.map((i) => i.id).join(",");
  const [override, setOverride] = useState<{ signature: string; ids: string[] } | null>(null);
  const byId = new Map(items.map((i) => [i.id, i]));
  const local = override && override.signature === signature ? override.ids.map((id) => byId.get(id)).filter((i): i is T => !!i) : items;
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = local.findIndex((i) => i.id === active.id);
    const to = local.findIndex((i) => i.id === over.id);
    const ids = arrayMove(local, from, to).map((i) => i.id);
    setOverride({ signature, ids });
    const okay = await onReorder(ids);
    if (!okay) setOverride(null);
  }

  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={local.map((i) => i.id)} strategy={rectSortingStrategy} disabled={disabled}>
        <div className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6", className)}>
          {local.map((item) => (
            <GridCell key={item.id} id={item.id} disabled={disabled}>
              {(handle, dragging) => renderItem(item, handle, dragging)}
            </GridCell>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
