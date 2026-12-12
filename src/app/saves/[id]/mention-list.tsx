"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Check, ExternalLink, Loader2, MapPin, X } from "lucide-react";
import { api } from "@convex/_generated/api";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

type Mention = NonNullable<FunctionReturnType<typeof api.saves.get>>["mentions"][number];

export function MentionList({ mentions, processing }: { mentions: Mention[]; processing: boolean }) {
  const confirm = useMutation(api.places.confirmMention);
  const reject = useMutation(api.places.rejectMention);
  const visible = mentions
    .filter((m) => m.reviewStatus !== "rejected")
    .sort((a, b) => Number(b.reviewStatus === "pending") - Number(a.reviewStatus === "pending"));
  const rejected = mentions.length - visible.length;

  if (visible.length === 0) {
    return (
      <div className="rounded-2xl bg-secondary/60 p-6 text-sm text-muted-foreground">
        {processing ? (
          <span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Looking for places…</span>
        ) : (
          "No places yet. Add the places from this video below."
        )}
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {visible.map((m) => {
          const place = m.place;
          const verified = place?.verification === "verified";
          return (
            <li
              key={m._id}
              className={cn(
                "flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border/60 sm:flex-row sm:items-start",
                m.reviewStatus === "pending" && "ring-clay/40",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-sans text-base font-medium">{place?.name ?? m.name}</h3>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">{CATEGORY_LABEL[m.category]}</span>
                  {verified ? (
                    <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">Verified</span>
                  ) : (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">Unverified</span>
                  )}
                </div>
                {(place?.address || m.city || m.country) && (
                  <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" />
                    {place?.address ?? [m.city, m.country].filter(Boolean).join(", ")}
                  </p>
                )}
                {m.evidence && <p className="mt-2 text-xs text-muted-foreground italic">“{m.evidence}”</p>}
                <p className="mt-2 text-xs text-muted-foreground">
                  {m.origin === "ai" ? `Suggested by ${m.originProvider ?? "AI"}` : "Added by you"}
                  {typeof m.confidence === "number" && ` · ${Math.round(m.confidence * 100)}% confidence`}
                  {place?.providerUrl && (
                    <>
                      {" · "}
                      <a href={place.providerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline-offset-4 hover:underline">
                        View on map <ExternalLink className="size-3" />
                      </a>
                    </>
                  )}
                </p>
              </div>
              {m.reviewStatus === "pending" ? (
                <div className="flex gap-2">
                  <Button size="sm" className="rounded-full" onClick={() => confirm({ mentionId: m._id })}>
                    <Check /> Confirm
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => reject({ mentionId: m._id })}>
                    <X /> Not right
                  </Button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-sage"><Check className="size-3.5" /> Confirmed</span>
              )}
            </li>
          );
        })}
      </ul>
      {rejected > 0 && <p className="mt-3 text-xs text-muted-foreground">{rejected} suggestion{rejected === 1 ? "" : "s"} dismissed.</p>}
    </>
  );
}
