import type { Doc } from "@convex/_generated/dataModel";

export type Save = Doc<"saves">;
export type SaveStatus = Save["status"];
export type StageStatus = Save["metadataStatus"];
export type Category = Doc<"places">["category"];

export const PLATFORM_LABEL: Record<Save["platform"], string> = {
  youtube: "YouTube",
  tiktok: "TikTok",
  instagram: "Instagram",
  web: "Web",
};

export const STATUS_LABEL: Record<SaveStatus, string> = {
  queued: "Queued",
  fetching_metadata: "Reading link",
  extracting: "Finding places",
  verifying: "Verifying places",
  needs_review: "Needs review",
  ready: "Saved",
  failed: "Failed",
};

export const STAGE_LABEL: Record<StageStatus, string> = {
  pending: "Pending",
  completed: "Done",
  unavailable: "Unavailable",
  not_configured: "Not configured",
  failed: "Failed",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  destination: "Destination",
  hotel: "Hotel",
  restaurant: "Restaurant",
  attraction: "Attraction",
  food: "Food",
  experience: "Experience",
  other: "Other",
};

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export function isProcessing(status: SaveStatus) {
  return status === "queued" || status === "fetching_metadata" || status === "extracting" || status === "verifying";
}

export function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatDate(ts: number) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ts);
}
