import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { fetchMetadata, type MetadataResult } from "./providers/metadata";
import { extractPlaces, placeKey } from "./providers/extraction";
import { verificationProviderId, verifyPlace } from "./providers/verification";
import { TransientProviderError } from "./providers/http";
import { placeCategory, saveStatus, stageStatus } from "./schema";
import { refreshReviewStatus } from "./lib/reviews";

const MAX_ATTEMPTS = 3;


export const getSave = internalQuery({
  args: { saveId: v.id("saves") },
  handler: (ctx, { saveId }) => ctx.db.get(saveId),
});

export const pendingMentions = internalQuery({
  args: { saveId: v.id("saves") },
  handler: async (ctx, { saveId }) => {
    const mentions = await ctx.db
      .query("placeMentions")
      .withIndex("by_save", (q) => q.eq("saveId", saveId))
      .collect();
    const pending = [];
    for (const m of mentions) {
      if (m.reviewStatus === "rejected") continue;
      const place = m.placeId ? await ctx.db.get(m.placeId) : null;
      if (place?.verification !== "verified") pending.push(m);
    }
    return pending;
  },
});

export const patchSave = internalMutation({
  args: {
    saveId: v.id("saves"),
    status: v.optional(saveStatus),
    incrementAttempts: v.optional(v.boolean()),
    resetAttempts: v.optional(v.boolean()),
    replaceMetadata: v.optional(v.boolean()),
    lastError: v.optional(v.string()),
    clearError: v.optional(v.boolean()),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    authorName: v.optional(v.string()),
    authorUrl: v.optional(v.string()),
    thumbnailUrl: v.optional(v.string()),
    siteName: v.optional(v.string()),
    metadataStatus: v.optional(stageStatus),
    metadataProvider: v.optional(v.string()),
    metadataMessage: v.optional(v.string()),
    metadataFetchedAt: v.optional(v.number()),
    extractionStatus: v.optional(stageStatus),
    extractionProvider: v.optional(v.string()),
    extractionMessage: v.optional(v.string()),
    extractedAt: v.optional(v.number()),
    verificationStatus: v.optional(stageStatus),
    verificationProvider: v.optional(v.string()),
    verificationMessage: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),
  },
  handler: async (ctx, { saveId, incrementAttempts, resetAttempts, replaceMetadata, clearError, ...fields }) => {
    const save = await ctx.db.get(saveId);
    if (!save) return;
    const now = Date.now();
    // A fresh metadata fetch replaces every metadata field, including ones now absent.
    const cleared: Partial<Doc<"saves">> = replaceMetadata
      ? {
          title: undefined,
          description: undefined,
          authorName: undefined,
          authorUrl: undefined,
          thumbnailUrl: undefined,
          siteName: undefined,
          metadataMessage: undefined,
        }
      : {};
    const patch: Partial<Doc<"saves">> = { ...cleared, ...fields, updatedAt: now };
    if (incrementAttempts) {
      patch.attempts = save.attempts + 1;
      patch.lastAttemptAt = now;
    }
    if (resetAttempts) patch.attempts = 0;
    if (clearError) patch.lastError = undefined;
    await ctx.db.patch(saveId, patch);
  },
});

export const recordExtraction = internalMutation({
  args: {
    saveId: v.id("saves"),
    provider: v.string(),
    places: v.array(
      v.object({
        name: v.string(),
        category: placeCategory,
        city: v.optional(v.string()),
        country: v.optional(v.string()),
        evidence: v.optional(v.string()),
        confidence: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, { saveId, provider, places }) => {
    // The save may have been deleted while extraction was running.
    if (!(await ctx.db.get(saveId))) return;
    const existing = await ctx.db
      .query("placeMentions")
      .withIndex("by_save", (q) => q.eq("saveId", saveId))
      .collect();
    // Re-runs replace unreviewed AI suggestions but keep anything the user touched.
    for (const m of existing) {
      if (m.origin === "ai" && m.reviewStatus === "pending") await ctx.db.delete(m._id);
    }
    const kept = new Set(
      existing
        .filter((m) => m.origin === "manual" || m.reviewStatus !== "pending")
        .map((m) => placeKey(m)),
    );
    const now = Date.now();
    for (const p of places) {
      if (kept.has(placeKey(p))) continue;
      await ctx.db.insert("placeMentions", {
        saveId,
        ...p,
        origin: "ai",
        originProvider: provider,
        reviewStatus: "pending",
        createdAt: now,
        updatedAt: now,
      });
    }
  },
});

export const linkVerifiedPlace = internalMutation({
  args: {
    mentionId: v.id("placeMentions"),
    provider: v.string(),
    providerPlaceId: v.string(),
    name: v.string(),
    address: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    providerUrl: v.optional(v.string()),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
  },
  handler: async (ctx, { mentionId, city, country, ...place }) => {
    const mention = await ctx.db.get(mentionId);
    if (!mention) return;
    const now = Date.now();
    const current = mention.placeId ? await ctx.db.get(mention.placeId) : null;
    const existing = await ctx.db
      .query("places")
      .withIndex("by_providerPlaceId", (q) =>
        q.eq("provider", place.provider).eq("providerPlaceId", place.providerPlaceId),
      )
      .first();

    if (existing) {
      // A user-confirmed category wins over one copied from an earlier suggestion.
      if (mention.reviewStatus === "confirmed" && existing.category !== mention.category) {
        await ctx.db.patch(existing._id, { category: mention.category, updatedAt: now });
      }
      // Unverified places are created per mention, so the old one is now orphaned.
      if (current && current._id !== existing._id && current.verification !== "verified") {
        await ctx.db.delete(current._id);
      }
      await ctx.db.patch(mentionId, { placeId: existing._id, updatedAt: now });
      return;
    }

    const verified = {
      ...place,
      city: mention.city ?? city,
      country: mention.country ?? country,
      verification: "verified" as const,
      verifiedAt: now,
      updatedAt: now,
    };
    if (current && current.verification !== "verified") {
      await ctx.db.patch(current._id, verified);
      return;
    }
    const placeId = await ctx.db.insert("places", {
      ...verified,
      category: mention.category,
      createdAt: now,
    });
    await ctx.db.patch(mentionId, { placeId, updatedAt: now });
  },
});

export const finalize = internalMutation({
  args: { saveId: v.id("saves") },
  handler: async (ctx, { saveId }) => {
    await ctx.db.patch(saveId, { status: "needs_review", updatedAt: Date.now() });
    await refreshReviewStatus(ctx, saveId);
  },
});

/** Verifies unlinked mentions for a save. Returns the stage outcome. */
async function verifyMentions(
  ctx: ActionCtx,
  saveId: Doc<"saves">["_id"],
) {
  const provider = verificationProviderId();
  if (!provider) {
    return {
      verificationStatus: "not_configured" as const,
      verificationMessage: "Place verification needs GOOGLE_PLACES_API_KEY.",
    };
  }
  const mentions = await ctx.runQuery(internal.processing.pendingMentions, { saveId });
  let notFound = 0;
  for (const m of mentions) {
    const result = await verifyPlace(m);
    if (result.status === "found") {
      await ctx.runMutation(internal.processing.linkVerifiedPlace, {
        mentionId: m._id,
        ...result.place,
      });
    } else notFound++;
  }
  return {
    verificationStatus: "completed" as const,
    verificationProvider: provider,
    verificationMessage: notFound ? `${notFound} place(s) could not be matched.` : undefined,
    verifiedAt: Date.now(),
  };
}

export const processSave = internalAction({
  args: { saveId: v.id("saves") },
  handler: async (ctx, { saveId }) => {
    const save = await ctx.runQuery(internal.processing.getSave, { saveId });
    if (!save) return;

    await ctx.runMutation(internal.processing.patchSave, {
      saveId,
      status: "fetching_metadata",
      incrementAttempts: true,
    });

    try {
      let meta: Omit<MetadataResult, "status"> & { status: MetadataResult["status"] | "failed" };
      try {
        meta = await fetchMetadata(save.sourceUrl, save.platform);
      } catch (err) {
        // On the last attempt, keep going with the caption and any earlier metadata.
        if (!(err instanceof TransientProviderError) || save.attempts + 1 < MAX_ATTEMPTS) throw err;
        meta = {
          status: "failed",
          provider: "none",
          message: `Public details could not be loaded: ${err.message}`,
          title: save.title,
          description: save.description,
          authorName: save.authorName,
        };
      }
      if (meta.partial) meta.description ??= save.description;
      await ctx.runMutation(internal.processing.patchSave, {
        saveId,
        status: "extracting",
        metadataStatus: meta.status,
        replaceMetadata: meta.status === "completed",
        metadataProvider: meta.provider,
        metadataMessage: meta.message,
        metadataFetchedAt: Date.now(),
        title: meta.title,
        description: meta.description,
        authorName: meta.authorName,
        authorUrl: meta.authorUrl,
        thumbnailUrl: meta.thumbnailUrl,
        siteName: meta.siteName,
      });

      const extraction = await extractPlaces({
        platform: save.platform,
        title: meta.title,
        description: meta.description,
        authorName: meta.authorName,
        note: save.note,
      });
      if (extraction.status === "completed") {
        await ctx.runMutation(internal.processing.recordExtraction, {
          saveId,
          provider: extraction.provider,
          places: extraction.places,
        });
      }
      await ctx.runMutation(internal.processing.patchSave, {
        saveId,
        status: "verifying",
        extractionStatus: extraction.status,
        extractionProvider: extraction.provider,
        extractionMessage:
          extraction.status === "completed"
            ? extraction.places.length
              ? undefined
              : "No named places were found in the caption or title."
            : extraction.message,
        extractedAt: Date.now(),
      });

      const verification = await verifyMentions(ctx, saveId);
      await ctx.runMutation(internal.processing.patchSave, {
        saveId,
        clearError: true,
        ...verification,
      });
      await ctx.runMutation(internal.processing.finalize, { saveId });
      // A caption added while this run was in progress needs another pass.
      const latest = await ctx.runQuery(internal.processing.getSave, { saveId });
      if (latest && latest.note !== save.note) {
        await ctx.runMutation(internal.processing.patchSave, { saveId, status: "queued", resetAttempts: true });
        await ctx.scheduler.runAfter(0, internal.processing.processSave, { saveId });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const attempts = save.attempts + 1;
      if (err instanceof TransientProviderError && attempts < MAX_ATTEMPTS) {
        await ctx.runMutation(internal.processing.patchSave, {
          saveId,
          status: "queued",
          lastError: message,
        });
        await ctx.scheduler.runAfter(2 ** attempts * 5_000, internal.processing.processSave, {
          saveId,
        });
      } else {
        await ctx.runMutation(internal.processing.patchSave, {
          saveId,
          status: "failed",
          lastError: message,
        });
      }
    }
  },
});

export const verifyManualMention = internalAction({
  args: { saveId: v.id("saves") },
  handler: async (ctx, { saveId }) => {
    try {
      await verifyMentions(ctx, saveId);
    } catch {
      // Manual places stay unverified if the provider is unreachable.
    }
    await ctx.runMutation(internal.places.ensureConfirmedPlaces, { saveId });
  },
});
