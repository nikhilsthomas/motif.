"use client";

import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { Compass } from "lucide-react";
import { api } from "@convex/_generated/api";
import { EmptyState, PageHeader } from "@/components/motif/empty-state";
import { PlaceCard, type ConfirmedPlace } from "@/components/motif/place-groups";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function ExplorePage() {
  const places = useQuery(api.places.listConfirmed, {});
  const [category, setCategory] = useState<Category | "all">("all");

  const groups = useMemo(() => {
    const map = new Map<string, ConfirmedPlace[]>();
    for (const p of places ?? []) {
      if (category !== "all" && p.category !== category) continue;
      const key = p.country ? (p.city ? `${p.city}, ${p.country}` : p.country) : p.city ?? "Location unknown";
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [places, category]);

  const present = new Set((places ?? []).map((p) => p.category));

  return (
    <div>
      <PageHeader title="Explore" description="Your confirmed places, organised by where they are and what they are." />
      {places === undefined ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-26 rounded-2xl" />)}
        </div>
      ) : places.length === 0 ? (
        <EmptyState icon={Compass} title="Nothing to explore yet">
          Confirm places on your saves and they will appear here, grouped by city and category.
        </EmptyState>
      ) : (
        <>
          <div className="-mx-5 mb-8 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
            {(["all", ...CATEGORIES.filter((c) => present.has(c))] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-sm ring-1 ring-border",
                  category === c ? "bg-primary text-primary-foreground ring-primary" : "bg-card hover:bg-secondary",
                )}
              >
                {c === "all" ? "All" : CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          <div className="space-y-10">
            {groups.map(([location, items]) => (
              <section key={location}>
                <h2 className="mb-4 text-2xl">{location}</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {items.map((p) => <PlaceCard key={p._id} place={p} />)}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
