import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

/** After processing, a save is "needs_review" while any mention is unreviewed. */
export async function refreshReviewStatus(ctx: MutationCtx, saveId: Id<"saves">) {
  const save = await ctx.db.get(saveId);
  if (!save || (save.status !== "needs_review" && save.status !== "ready")) return;
  const mentions = await ctx.db
    .query("placeMentions")
    .withIndex("by_save", (q) => q.eq("saveId", saveId))
    .collect();
  const status = mentions.some((m) => m.reviewStatus === "pending") ? "needs_review" : "ready";
  if (status !== save.status) await ctx.db.patch(saveId, { status, updatedAt: Date.now() });
}
