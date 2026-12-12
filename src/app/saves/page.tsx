"use client";

import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { Bookmark, Plus, Search } from "lucide-react";
import { api } from "@convex/_generated/api";
import { PageHeader, EmptyState } from "@/components/motif/empty-state";
import { SaveCard } from "@/components/motif/save-card";
import { SaveDialog } from "@/components/motif/save-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { PLATFORM_LABEL, hostname, type Save } from "@/lib/format";

const FILTERS = ["all", "needs_review", "youtube", "tiktok", "instagram", "web"] as const;
type Filter = (typeof FILTERS)[number];

export default function SavesPage() {
  const saves = useQuery(api.saves.list, {});
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (saves ?? []).filter((s) => {
      if (filter === "needs_review" && s.status !== "needs_review") return false;
      if (filter !== "all" && filter !== "needs_review" && s.platform !== filter) return false;
      if (!term) return true;
      return [s.title ?? hostname(s.sourceUrl), s.authorName, s.description, s.note, ...s.placeNames]
        .filter(Boolean)
        .some((t) => t!.toLowerCase().includes(term));
    });
  }, [saves, filter, q]);

  const reviewCount = saves?.filter((s) => s.status === "needs_review").length ?? 0;

  return (
    <div>
      <PageHeader title="My Saves" description="Everything you've saved, with the places MOTIF found in each one." />

      {saves && saves.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-sm ring-1 ring-border transition-colors",
                  filter === f ? "bg-primary text-primary-foreground ring-primary" : "bg-card hover:bg-secondary",
                )}
              >
                {f === "all" ? "All" : f === "needs_review" ? `Needs review${reviewCount ? ` (${reviewCount})` : ""}` : PLATFORM_LABEL[f as Save["platform"]]}
              </button>
            ))}
          </div>
          <div className="relative md:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search saves and places"
              className="h-10 rounded-full bg-card pl-9"
            />
          </div>
        </div>
      )}

      {saves === undefined ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/6] rounded-2xl" />
          ))}
        </div>
      ) : saves.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No saves yet"
          action={
            <SaveDialog trigger={<Button className="rounded-full"><Plus /> Save to MOTIF</Button>} />
          }
        >
          Save a travel or food video and MOTIF will pull out the destinations, hotels, restaurants and experiences
          in it.
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">No saves match this filter.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((s) => (
            <SaveCard key={s._id} save={s} />
          ))}
        </div>
      )}
    </div>
  );
}
