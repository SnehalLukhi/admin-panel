import { Badge } from "@/components/ui/badge";

export function PublishBadge({ published, active }: { published: boolean; active: boolean }) {
  if (!active) return <Badge variant="outline" className="text-muted-foreground">Disabled</Badge>;
  return published ? (
    <Badge className="border-success/25 bg-success/12 text-success">
      <span className="size-1.5 rounded-full bg-success" />
      Published
    </Badge>
  ) : (
    <Badge variant="secondary">Draft</Badge>
  );
}

const ACTION_TONE: Record<string, string> = {
  create: "border-success/25 bg-success/12 text-success",
  import: "border-success/25 bg-success/12 text-success",
  update: "border-primary/25 bg-primary/10 text-primary",
  reorder: "border-primary/25 bg-primary/10 text-primary",
  publish: "border-primary/25 bg-primary/10 text-primary",
  delete: "border-destructive/25 bg-destructive/10 text-destructive",
  login: "border-border bg-muted text-muted-foreground",
};

/** Colour-coded audit action. */
export function ActionBadge({ action }: { action: string }) {
  return <Badge className={`capitalize ${ACTION_TONE[action] ?? "border-border bg-muted text-muted-foreground"}`}>{action}</Badge>;
}

/** Generation status with a coloured dot. */
export function GenStatus({ status }: { status?: string | null }) {
  const s = status ?? "–";
  const tone = s === "success" ? "bg-success" : s === "failed" ? "bg-destructive" : "bg-warning";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize">
      <span className={`size-1.5 rounded-full ${tone}`} />
      {s}
    </span>
  );
}
