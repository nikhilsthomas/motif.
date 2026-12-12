import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const platform = v.union(
  v.literal("youtube"),
  v.literal("tiktok"),
  v.literal("instagram"),
  v.literal("web"),
);

export const saveStatus = v.union(
  v.literal("queued"),
  v.literal("fetching_metadata"),
  v.literal("extracting"),
  v.literal("verifying"),
  v.literal("needs_review"),
  v.literal("ready"),
  v.literal("failed"),
);

/** Outcome of one pipeline stage. `not_configured` = provider credentials missing. */
export const stageStatus = v.union(
  v.literal("pending"),
  v.literal("completed"),
  v.literal("unavailable"),
  v.literal("not_configured"),
  v.literal("failed"),
);

export const placeCategory = v.union(
  v.literal("destination"),
  v.literal("hotel"),
  v.literal("restaurant"),
  v.literal("attraction"),
  v.literal("food"),
  v.literal("experience"),
  v.literal("other"),
);

/** Every price shown to a user must declare where it came from. */
export const priceDataKind = v.union(
  v.literal("live"),
  v.literal("estimate"),
  v.literal("sample"),
);

export default defineSchema({
  saves: defineTable({
    sourceUrl: v.string(),
    normalizedUrl: v.string(),
    platform,
    status: saveStatus,
    note: v.optional(v.string()),

    title: v.optional(v.string()),
    description: v.optional(v.string()),
    authorName: v.optional(v.string()),
    authorUrl: v.optional(v.string()),
    thumbnailUrl: v.optional(v.string()),
    siteName: v.optional(v.string()),

    metadataStatus: stageStatus,
    metadataProvider: v.optional(v.string()),
    metadataMessage: v.optional(v.string()),
    metadataFetchedAt: v.optional(v.number()),

    extractionStatus: stageStatus,
    extractionProvider: v.optional(v.string()),
    extractionMessage: v.optional(v.string()),
    extractedAt: v.optional(v.number()),

    verificationStatus: stageStatus,
    verificationProvider: v.optional(v.string()),
    verificationMessage: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),

    attempts: v.number(),
    lastError: v.optional(v.string()),
    lastAttemptAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_normalizedUrl", ["normalizedUrl"])
    .index("by_status", ["status"]),

  /** A place mentioned in a save, as proposed by AI or added by the user. */
  placeMentions: defineTable({
    saveId: v.id("saves"),
    name: v.string(),
    category: placeCategory,
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    evidence: v.optional(v.string()),
    confidence: v.optional(v.number()),
    origin: v.union(v.literal("ai"), v.literal("manual")),
    originProvider: v.optional(v.string()),
    reviewStatus: v.union(v.literal("pending"), v.literal("confirmed"), v.literal("rejected")),
    placeId: v.optional(v.id("places")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_save", ["saveId"])
    .index("by_place", ["placeId"]),

  /** Canonical places. Address/coordinates only come from a verification provider. */
  places: defineTable({
    name: v.string(),
    category: placeCategory,
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    address: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    verification: v.union(v.literal("unverified"), v.literal("verified"), v.literal("not_found")),
    provider: v.optional(v.string()),
    providerPlaceId: v.optional(v.string()),
    providerUrl: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_providerPlaceId", ["provider", "providerPlaceId"])
    .index("by_category", ["category"]),

  trips: defineTable({
    name: v.string(),
    destination: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    travellers: v.optional(v.number()),
    status: v.union(v.literal("draft"), v.literal("planned"), v.literal("archived")),
    createdAt: v.number(),
    updatedAt: v.number(),
  }),

  itineraryItems: defineTable({
    tripId: v.id("trips"),
    day: v.number(),
    order: v.number(),
    placeId: v.optional(v.id("places")),
    title: v.string(),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_trip", ["tripId", "day", "order"]),

  priceQuotes: defineTable({
    tripId: v.id("trips"),
    kind: v.union(v.literal("flight"), v.literal("hotel"), v.literal("activity")),
    dataKind: priceDataKind,
    provider: v.string(),
    description: v.string(),
    amount: v.number(),
    currency: v.string(),
    bookingUrl: v.optional(v.string()),
    retrievedAt: v.number(),
    expiresAt: v.optional(v.number()),
  }).index("by_trip", ["tripId"]),
});
