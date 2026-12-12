import "server-only";
import { z } from "zod";
import { PermissionError } from "@/lib/auth";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T>(data: T = undefined as T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult<never> => ({ ok: false, error, fieldErrors });

export function zodFail(err: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) fieldErrors[issue.path.join(".") || "form"] ??= issue.message;
  return fail(Object.values(fieldErrors)[0] ?? "Invalid input", fieldErrors);
}

/** Wraps an action body so permission and database errors become friendly results instead of crashes. */
export async function guard<T>(body: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await body();
  } catch (e) {
    if (e instanceof PermissionError) return fail(e.message);
    console.error(e);
    return fail(e instanceof Error ? e.message : "Something went wrong.");
  }
}

/** Translates common Postgres errors into messages an editor can act on. */
export function dbError(error: { code?: string; message: string }): ActionResult<never> {
  if (error.code === "23505") return fail("That slug / id is already used. Pick a different one.", { slug: "Already in use" });
  if (error.code === "23503") return fail("This item is still referenced by other content.");
  return fail(error.message);
}

export const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
export const slugRe = /^[A-Za-z0-9_-]{1,64}$/;

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}
