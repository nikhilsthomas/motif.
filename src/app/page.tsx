"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { ArrowRight, Bookmark, CalendarDays, MapPin, Sparkles } from "lucide-react";
import { api } from "@convex/_generated/api";
import { SaveForm } from "@/components/motif/save-form";
import { SaveCard } from "@/components/motif/save-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: Bookmark, title: "Save it", body: "Share or paste any travel, food or hotel video link." },
  { icon: Sparkles, title: "MOTIF reads it", body: "Places named in the post are found, verified and sent to you to confirm." },
  { icon: MapPin, title: "See it on your map", body: "Every confirmed place is organised by city and category." },
  { icon: CalendarDays, title: "Make it happen", body: "Turn your saves into a day-by-day trip. Coming next." },
];

export default function HomePage() {
  const saves = useQuery(api.saves.list, { limit: 8 });
  const thumbs = (saves ?? []).filter((s) => s.thumbnailUrl).slice(0, 3);

  return (
    <div className="space-y-16 md:space-y-24">
      <section className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="mb-4 text-xs font-medium tracking-[0.25em] text-sage uppercase">Travel &amp; food inspiration</p>
          <h1 className="text-5xl leading-[1.05] md:text-7xl">
            Save it.
            <br />
            <span className="italic text-sage">MOTIF</span> makes it happen.
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Turn the reels, TikToks and videos you save into places you can actually visit, organised and ready
            for your next trip.
          </p>
          <div className="mt-8 max-w-xl">
            <SaveForm size="hero" showNote={false} />
          </div>
        </div>

        <div className="relative hidden aspect-[4/5] md:block">
          {thumbs.length > 0 ? (
            <div className={cn("grid h-full gap-3", thumbs.length > 1 && "grid-cols-2", thumbs.length > 2 && "grid-rows-2")}>
              {thumbs.map((s, i) => (
                <Link
                  key={s._id}
                  href={`/saves/${s._id}`}
                  className={cn("overflow-hidden rounded-3xl bg-secondary", i === 0 && thumbs.length > 2 && "row-span-2")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.thumbnailUrl} alt={s.title ?? ""} referrerPolicy="no-referrer" className="size-full object-cover" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex h-full flex-col justify-end rounded-[2rem] bg-[linear-gradient(160deg,var(--accent),var(--secondary))] p-8">
              <p className="font-heading text-3xl leading-tight">
                Your saved videos become a living travel collection.
              </p>
              <p className="mt-3 text-sm text-muted-foreground">Save your first link to see it here.</p>
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="rounded-2xl bg-card p-6 ring-1 ring-border/60">
              <div className="mb-6 flex items-center justify-between">
                <Icon className="size-5 text-sage" />
                <span className="font-heading text-sm text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="text-xl">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-3xl md:text-4xl">Recently saved</h2>
          {saves && saves.length > 0 && (
            <Link href="/saves" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              All saves <ArrowRight className="size-4" />
            </Link>
          )}
        </div>
        {saves === undefined ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/6] rounded-2xl" />
            ))}
          </div>
        ) : saves.length === 0 ? (
          <p className="rounded-2xl bg-secondary/60 p-8 text-center text-muted-foreground">
            Nothing saved yet. Paste a link above to get started.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {saves.map((s) => (
              <SaveCard key={s._id} save={s} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
