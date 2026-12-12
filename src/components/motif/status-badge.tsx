import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, isProcessing, type SaveStatus } from "@/lib/format";

const TONE: Record<SaveStatus, string> = {
  queued: "bg-secondary text-muted-foreground",
  fetching_metadata: "bg-secondary text-muted-foreground",
  extracting: "bg-secondary text-muted-foreground",
  verifying: "bg-secondary text-muted-foreground",
  needs_review: "bg-clay/15 text-clay",
  ready: "bg-accent text-accent-foreground",
  failed: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status, className }: { status: SaveStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        TONE[status],
        className,
      )}
    >
      {isProcessing(status) && <Loader2 className="size-3 animate-spin" />}
      {STATUS_LABEL[status]}
    </span>
  );
}
