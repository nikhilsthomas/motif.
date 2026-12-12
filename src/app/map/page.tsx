"use client";

import { useQuery } from "convex/react";
import { ExternalLink, Map as MapIcon } from "lucide-react";
import { api } from "@convex/_generated/api";
import { EmptyState, PageHeader } from "@/components/motif/empty-state";
import { PlaceCard } from "@/components/motif/place-groups";
import { Skeleton } from "@/components/ui/skeleton";

export default function MapPage() {
  const places = useQuery(api.places.listConfirmed, {});
  const located = (places ?? []).filter((p) => typeof p.lat === "number" && typeof p.lng === "number");
  const unlocated = (places ?? []).filter((p) => typeof p.lat !== "number");

  return (
    <div>
      <PageHeader title="My Map" description="Every verified place you've saved, pinned where it actually is." />
      {places === undefined ? (
        <Skeleton className="h-80 rounded-3xl" />
      ) : places.length === 0 ? (
        <EmptyState icon={MapIcon} title="Your map is empty">
          Confirmed places with verified coordinates will be pinned here.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          <div className="rounded-3xl bg-secondary/60 p-6 text-sm text-muted-foreground">
            An interactive map will appear here once a map provider is connected. Until then, verified places link
            out to their map location.
          </div>
          {located.length > 0 && (
            <section>
              <h2 className="mb-4 text-2xl">Verified locations</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {located.map((p) => (
                  <div key={p._id} className="relative">
                    <PlaceCard place={p} />
                    <a
                      href={p.providerUrl ?? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute top-3 right-3 rounded-full bg-secondary p-1.5 text-muted-foreground hover:text-foreground"
                      aria-label={`Open ${p.name} in maps`}
                    >
                      <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}
          {unlocated.length > 0 && (
            <section>
              <h2 className="mb-1 text-2xl">Not yet located</h2>
              <p className="mb-4 text-sm text-muted-foreground">
                These places haven&apos;t been verified, so MOTIF doesn&apos;t show coordinates for them.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {unlocated.map((p) => <PlaceCard key={p._id} place={p} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
