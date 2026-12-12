import { supabaseUrl } from "./env";

/**
 * Public URL for a stored media path.
 *  - "/templates/x.jpg"  legacy path, served by the existing backend / CDN (LEGACY_MEDIA_BASE_URL)
 *  - "templates/x.jpg"   object in the Supabase Storage bucket "media"
 */
export function mediaUrl(path: string | null | undefined, legacyBase = process.env.NEXT_PUBLIC_LEGACY_MEDIA_BASE_URL ?? "") {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/")) return `${legacyBase.replace(/\/+$/, "")}${path}`;
  return `${supabaseUrl}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export const isVideoPath = (p: string | null | undefined) => !!p && /\.(mp4|webm|mov|m4v)$/i.test(p);
