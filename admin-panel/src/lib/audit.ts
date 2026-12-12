import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import type { Session } from "@/lib/auth";

export async function audit(
  session: Pick<Session, "userId" | "email"> | null,
  entry: { action: string; entity: string; entityId?: string | null; summary?: string; details?: unknown },
) {
  const { error } = await adminClient().from("audit_logs").insert({
    actor_id: session?.userId ?? null,
    actor_email: session?.email ?? null,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId ?? null,
    summary: entry.summary ?? null,
    details: entry.details ?? null,
  });
  if (error) console.error("audit log failed:", error.message);
}
