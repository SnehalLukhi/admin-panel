import type { Platform } from "@/lib/types";

// Android / iOS / Both for categories, templates and home screen items.
// Stored as a platforms array: ["android"], ["ios"] or ["android","ios"] (Both, the default).

export type PlatformChoice = "android" | "ios" | "both";

export const BOTH: Platform[] = ["android", "ios"];

export const PLATFORM_LABEL: Record<PlatformChoice, string> = { android: "Android", ios: "iOS", both: "Both" };

/** Missing or empty (rows saved before the column existed) counts as Both. */
export function choiceOf(platforms: readonly Platform[] | null | undefined): PlatformChoice {
  const p = platforms?.length ? platforms : BOTH;
  return p.includes("android") && p.includes("ios") ? "both" : p.includes("ios") ? "ios" : "android";
}

export function platformsOf(choice: PlatformChoice): Platform[] {
  return choice === "both" ? [...BOTH] : [choice];
}

/** True when the item is shown in that app. */
export function showsIn(platforms: readonly Platform[] | null | undefined, platform: Platform): boolean {
  return !platforms?.length || platforms.includes(platform);
}

/** Choices a template can take inside a category shown in `categoryPlatforms`. */
export function allowedChoices(categoryPlatforms: readonly Platform[] | null | undefined): PlatformChoice[] {
  const c = choiceOf(categoryPlatforms);
  return c === "both" ? ["android", "ios", "both"] : [c];
}

export const otherPlatform = (p: Platform): Platform => (p === "android" ? "ios" : "android");
