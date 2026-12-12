import Link from "next/link";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@convex/_generated/api";
import { PLATFORM_LABEL, hostname } from "@/lib/format";
import { PlatformIcon } from "./platform-icon";
import { StatusBadge } from "./status-badge";

export type SaveListItem = FunctionReturnType<typeof api.saves.list>[number];

export function SaveCard({ save }: { save: SaveListItem }) {
  return (
    <Link
      href={`/saves/${save._id}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-card shadow-[0_1px_2px_rgba(20,30,50,0.06)] ring-1 ring-border/60 transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-secondary">
        {save.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={save.thumbnailUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <PlatformIcon platform={save.platform} className="size-8 text-muted-foreground/50" />
          </div>
        )}
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium backdrop-blur">
          <PlatformIcon platform={save.platform} className="size-3.5" />
          {PLATFORM_LABEL[save.platform]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge status={save.status} />
          {save.confirmedCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {save.confirmedCount} place{save.confirmedCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <h3 className="line-clamp-2 font-heading text-lg leading-snug">
          {save.title ?? hostname(save.sourceUrl)}
        </h3>
        {save.authorName && <p className="text-sm text-muted-foreground">{save.authorName}</p>}
        {save.placeNames.length > 0 && (
          <p className="mt-auto line-clamp-1 pt-1 text-xs text-muted-foreground">{save.placeNames.join(" · ")}</p>
        )}
      </div>
    </Link>
  );
}
