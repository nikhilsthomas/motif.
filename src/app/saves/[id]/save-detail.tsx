"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink, RotateCw, Trash2 } from "lucide-react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PlatformIcon } from "@/components/motif/platform-icon";
import { StatusBadge } from "@/components/motif/status-badge";
import { PLATFORM_LABEL, STAGE_LABEL, formatDate, hostname, isProcessing, type Save } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MentionList } from "./mention-list";
import { AddPlaceForm } from "./add-place-form";

function Stage({ label, status, provider, message }: {
  label: string;
  status: Save["metadataStatus"];
  provider?: string;
  message?: string;
}) {
  return (
    <li className="flex gap-3 py-3">
      <span
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          status === "completed" ? "bg-sage" : status === "pending" ? "bg-border" : "bg-clay",
        )}
      />
      <div className="min-w-0 text-sm">
        <p>
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground"> · {STAGE_LABEL[status]}</span>
        </p>
        {provider && provider !== "none" && <p className="text-xs text-muted-foreground">Source: {provider}</p>}
        {message && <p className="mt-0.5 text-xs text-muted-foreground">{message}</p>}
      </div>
    </li>
  );
}

export function SaveDetail({ id }: { id: Id<"saves"> }) {
  const router = useRouter();
  const data = useQuery(api.saves.get, { id });
  const retry = useMutation(api.saves.retry);
  const remove = useMutation(api.saves.remove);

  if (data === undefined) {
    return (
      <div className="grid gap-8 md:grid-cols-[320px_1fr]">
        <Skeleton className="aspect-[4/5] rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }
  if (data === null) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-3xl">Save not found</h1>
        <Link href="/saves" className="mt-4 inline-block text-sage underline">Back to My Saves</Link>
      </div>
    );
  }

  const { save, mentions } = data;
  const processing = isProcessing(save.status);

  return (
    <div>
      <Link href="/saves" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> My Saves
      </Link>

      <div className="grid gap-10 md:grid-cols-[320px_1fr]">
        <aside className="space-y-5">
          <div className="overflow-hidden rounded-3xl bg-secondary ring-1 ring-border/60">
            {save.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={save.thumbnailUrl} alt="" referrerPolicy="no-referrer" className="aspect-[4/5] w-full object-cover" />
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center">
                <PlatformIcon platform={save.platform} className="size-10 text-muted-foreground/50" />
              </div>
            )}
          </div>
          <Button asChild variant="outline" className="h-10 w-full rounded-full">
            <a href={save.sourceUrl} target="_blank" rel="noopener noreferrer">
              <PlatformIcon platform={save.platform} /> Open on {PLATFORM_LABEL[save.platform]} <ExternalLink />
            </a>
          </Button>

          <div className="rounded-2xl bg-card p-4 ring-1 ring-border/60">
            <h3 className="mb-1 font-sans text-xs font-medium tracking-wider text-muted-foreground uppercase">Processing</h3>
            <ul className="divide-y divide-border/60">
              <Stage label="Link metadata" status={save.metadataStatus} provider={save.metadataProvider} message={save.metadataMessage} />
              <Stage label="AI place extraction" status={save.extractionStatus} provider={save.extractionProvider} message={save.extractionMessage} />
              <Stage label="Place verification" status={save.verificationStatus} provider={save.verificationProvider} message={save.verificationMessage} />
            </ul>
            {save.lastError && <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">{save.lastError}</p>}
            <div className="mt-3 flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={processing}
                onClick={() => retry({ id }).then(() => toast.success("Reprocessing"))}
              >
                <RotateCw /> Reprocess
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={async () => {
                  if (!confirm("Delete this save?")) return;
                  await remove({ id });
                  toast.success("Save deleted");
                  router.push("/saves");
                }}
              >
                <Trash2 /> Delete
              </Button>
            </div>
          </div>

          <dl className="space-y-1 px-1 text-xs text-muted-foreground">
            <div><dt className="inline">Saved: </dt><dd className="inline">{formatDate(save.createdAt)}</dd></div>
            {save.metadataFetchedAt && (
              <div><dt className="inline">Metadata retrieved: </dt><dd className="inline">{formatDate(save.metadataFetchedAt)}</dd></div>
            )}
            <div className="break-all"><dt className="inline">Original URL: </dt><dd className="inline">{save.sourceUrl}</dd></div>
          </dl>
        </aside>

        <section className="min-w-0">
          <div className="mb-3 flex items-center gap-3">
            <StatusBadge status={save.status} />
            <span className="text-sm text-muted-foreground">{save.siteName ?? hostname(save.sourceUrl)}</span>
          </div>
          <h1 className="text-3xl leading-tight md:text-4xl">{save.title ?? hostname(save.sourceUrl)}</h1>
          {save.authorName && (
            <p className="mt-2 text-muted-foreground">
              by{" "}
              {save.authorUrl ? (
                <a href={save.authorUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                  {save.authorName}
                </a>
              ) : (
                save.authorName
              )}
            </p>
          )}
          {save.description && save.description !== save.title && (
            <p className="mt-5 line-clamp-6 whitespace-pre-line text-sm text-muted-foreground">{save.description}</p>
          )}
          {save.note && (
            <p className="mt-5 rounded-xl bg-secondary/70 p-4 text-sm"><span className="font-medium">Your note: </span>{save.note}</p>
          )}

          <div className="mt-10">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-2xl">Places</h2>
              <span className="text-sm text-muted-foreground">
                {mentions.filter((m) => m.reviewStatus === "pending").length > 0 && "Confirm what MOTIF found"}
              </span>
            </div>
            <MentionList mentions={mentions} processing={processing} />
            <AddPlaceForm saveId={id} />
          </div>
        </section>
      </div>
    </div>
  );
}
