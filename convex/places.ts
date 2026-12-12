import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { placeCategory } from "./schema";
import { refreshReviewStatus } from "./lib/reviews";
import { verificationProviderId } from "./providers/verification";

async function ensurePlace(ctx: MutationCtx, mentionId: Id<"placeMentions">) {
  const mention = await ctx.db.get(mentionId);
  if (!mention) throw new ConvexError("Place not found.");
  if (mention.placeId) return mention;
  const now = Date.now();
  const placeId = await ctx.db.insert("places", {
    name: mention.name,
    category: mention.category,
    city: mention.city,
    country: mention.country,
    verification: "unverified",
    createdAt: now,
    updatedAt: now,
  });
  await ctx.db.patch(mentionId, { placeId, updatedAt: now });
  return { ...mention, placeId };
}

export const confirmMention = mutation({
  args: { mentionId: v.id("placeMentions") },
  handler: async (ctx, { mentionId }) => {
    const mention = await ensurePlace(ctx, mentionId);
    const now = Date.now();
    // A shared place takes the category the user confirmed.
    const place = mention.placeId ? await ctx.db.get(mention.placeId) : null;
    if (place && place.category !== mention.category) {
      await ctx.db.patch(place._id, { category: mention.category, updatedAt: now });
    }
    await ctx.db.patch(mentionId, { reviewStatus: "confirmed", updatedAt: now });
    await refreshReviewStatus(ctx, mention.saveId);
  },
});

export const rejectMention = mutation({
  args: { mentionId: v.id("placeMentions") },
  handler: async (ctx, { mentionId }) => {
    const mention = await ctx.db.get(mentionId);
    if (!mention) return;
    await ctx.db.patch(mentionId, { reviewStatus: "rejected", updatedAt: Date.now() });
    await refreshReviewStatus(ctx, mention.saveId);
  },
});

export const addManualMention = mutation({
  args: {
    saveId: v.id("saves"),
    name: v.string(),
    category: placeCategory,
    city: v.optional(v.string()),
    country: v.optional(v.string()),
  },
  handler: async (ctx, { saveId, name, category, city, country }) => {
    if (!name.trim()) throw new ConvexError("Enter a place name.");
    const now = Date.now();
    const mentionId = await ctx.db.insert("placeMentions", {
      saveId,
      name: name.trim(),
      category,
      city: city?.trim() || undefined,
      country: country?.trim() || undefined,
      origin: "manual",
      reviewStatus: "confirmed",
      createdAt: now,
      updatedAt: now,
    });
    if (verificationProviderId()) {
      await ctx.scheduler.runAfter(0, internal.processing.verifyManualMention, { saveId });
    } else {
      await ensurePlace(ctx, mentionId);
    }
    await refreshReviewStatus(ctx, saveId);
    return mentionId;
  },
});

export const ensureConfirmedPlaces = internalMutation({
  args: { saveId: v.id("saves") },
  handler: async (ctx, { saveId }) => {
    const mentions = await ctx.db
      .query("placeMentions")
      .withIndex("by_save", (q) => q.eq("saveId", saveId))
      .collect();
    for (const m of mentions) {
      if (m.reviewStatus === "confirmed" && !m.placeId) await ensurePlace(ctx, m._id);
    }
  },
});

/** Places the user has confirmed in at least one save. */
export const listConfirmed = query({
  args: { category: v.optional(placeCategory) },
  handler: async (ctx, { category }) => {
    const mentions = (await ctx.db.query("placeMentions").collect()).filter(
      (m) => m.reviewStatus === "confirmed" && m.placeId,
    );
    const byPlace = new Map<Id<"places">, Id<"saves">[]>();
    for (const m of mentions) {
      const list = byPlace.get(m.placeId!) ?? [];
      list.push(m.saveId);
      byPlace.set(m.placeId!, list);
    }
    const places = await Promise.all(
      [...byPlace.entries()].map(async ([placeId, saveIds]) => {
        const place = await ctx.db.get(placeId);
        if (!place) return null;
        const saves = await Promise.all([...new Set(saveIds)].map((id) => ctx.db.get(id)));
        return {
          ...place,
          saves: saves
            .filter((s) => s !== null)
            .map((s) => ({ _id: s._id, title: s.title, thumbnailUrl: s.thumbnailUrl, platform: s.platform })),
        };
      }),
    );
    return places
      .filter((p) => p !== null)
      .filter((p) => !category || p.category === category)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});
