import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { extractUrl, normalizeUrl } from "./lib/urls";
import { platform } from "./schema";

const IN_PROGRESS: string[] = ["queued", "fetching_metadata", "extracting", "verifying"];

export const create = mutation({
  args: { input: v.string(), note: v.optional(v.string()) },
  handler: async (ctx, { input, note }) => {
    const raw = extractUrl(input);
    if (!raw) throw new ConvexError("That doesn't look like a link. Paste a full video or web URL.");
    let parsed;
    try {
      parsed = normalizeUrl(raw);
    } catch {
      throw new ConvexError("That link couldn't be read. Check it and try again.");
    }

    const existing = await ctx.db
      .query("saves")
      .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", parsed.normalized))
      .first();
    if (existing) {
      // A caption pasted with a re-shared link is new text for extraction to read.
      const extra = note?.trim();
      if (extra && !existing.note?.includes(extra)) {
        await ctx.db.patch(existing._id, {
          // Newest caption first so it survives prompt length limits.
          note: existing.note ? `${extra}\n\n${existing.note}` : extra,
          updatedAt: Date.now(),
        });
        if (!IN_PROGRESS.includes(existing.status)) {
          await ctx.db.patch(existing._id, { status: "queued", attempts: 0, lastError: undefined });
          await ctx.scheduler.runAfter(0, internal.processing.processSave, { saveId: existing._id });
        }
      }
      return { saveId: existing._id, duplicate: true };
    }

    const now = Date.now();
    const saveId = await ctx.db.insert("saves", {
      sourceUrl: raw,
      normalizedUrl: parsed.normalized,
      platform: parsed.platform,
      status: "queued",
      note: note?.trim() || undefined,
      metadataStatus: "pending",
      extractionStatus: "pending",
      verificationStatus: "pending",
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.processing.processSave, { saveId });
    return { saveId, duplicate: false };
  },
});

export const list = query({
  args: { platform: v.optional(platform), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const saves = await ctx.db.query("saves").order("desc").take(args.limit ?? 200);
    const filtered = args.platform ? saves.filter((s) => s.platform === args.platform) : saves;
    return Promise.all(
      filtered.map(async (save) => {
        const mentions = await ctx.db
          .query("placeMentions")
          .withIndex("by_save", (q) => q.eq("saveId", save._id))
          .collect();
        const visible = mentions.filter((m) => m.reviewStatus !== "rejected");
        return {
          ...save,
          placeNames: visible.map((m) => m.name),
          pendingCount: mentions.filter((m) => m.reviewStatus === "pending").length,
          confirmedCount: mentions.filter((m) => m.reviewStatus === "confirmed").length,
        };
      }),
    );
  },
});

export const get = query({
  args: { id: v.id("saves") },
  handler: async (ctx, { id }) => {
    const save = await ctx.db.get(id);
    if (!save) return null;
    const mentions = await ctx.db
      .query("placeMentions")
      .withIndex("by_save", (q) => q.eq("saveId", id))
      .collect();
    const withPlaces = await Promise.all(
      mentions.map(async (m) => ({ ...m, place: m.placeId ? await ctx.db.get(m.placeId) : null })),
    );
    return { save, mentions: withPlaces };
  },
});

export const retry = mutation({
  args: { id: v.id("saves") },
  handler: async (ctx, { id }) => {
    const save = await ctx.db.get(id);
    if (!save) throw new ConvexError("Save not found.");
    if (IN_PROGRESS.includes(save.status)) return;
    await ctx.db.patch(id, {
      status: "queued",
      attempts: 0,
      lastError: undefined,
      updatedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.processing.processSave, { saveId: id });
  },
});

export const updateNote = mutation({
  args: { id: v.id("saves"), note: v.string() },
  handler: async (ctx, { id, note }) => {
    await ctx.db.patch(id, { note: note.trim() || undefined, updatedAt: Date.now() });
  },
});

export const remove = mutation({
  args: { id: v.id("saves") },
  handler: async (ctx, { id }) => {
    const mentions = await ctx.db
      .query("placeMentions")
      .withIndex("by_save", (q) => q.eq("saveId", id))
      .collect();
    await Promise.all(mentions.map((m) => ctx.db.delete(m._id)));
    await ctx.db.delete(id);
  },
});
