"use client";

import Link from "next/link";
import type { FunctionReturnType } from "convex/server";
import { MapPin } from "lucide-react";
import type { api } from "@convex/_generated/api";
import { CATEGORY_LABEL } from "@/lib/format";

export type ConfirmedPlace = FunctionReturnType<typeof api.places.listConfirmed>[number];

export function PlaceCard({ place }: { place: ConfirmedPlace }) {
  const thumb = place.saves.find((s) => s.thumbnailUrl)?.thumbnailUrl;
  return (
    <div className="flex gap-4 rounded-2xl bg-card p-3 ring-1 ring-border/60">
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        )}
      </div>
      <div className="min-w-0 py-0.5">
        <p className="text-xs text-sage">{CATEGORY_LABEL[place.category]}</p>
        <h3 className="truncate font-sans text-base font-medium">{place.name}</h3>
        {(place.address || place.city || place.country) && (
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{place.address ?? [place.city, place.country].filter(Boolean).join(", ")}</span>
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          From{" "}
          {place.saves.slice(0, 2).map((s, i) => (
            <span key={s._id}>
              {i > 0 && ", "}
              <Link href={`/saves/${s._id}`} className="underline-offset-4 hover:underline">
                {s.title ? (s.title.length > 32 ? `${s.title.slice(0, 32)}…` : s.title) : "a save"}
              </Link>
            </span>
          ))}
          {place.saves.length > 2 && ` +${place.saves.length - 2}`}
        </p>
      </div>
    </div>
  );
}
