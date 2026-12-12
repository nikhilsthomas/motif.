import { SaveDetail } from "./save-detail";
import type { Id } from "@convex/_generated/dataModel";

export default async function SaveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SaveDetail id={id as Id<"saves">} />;
}
