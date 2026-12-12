"use client";

import { useQuery } from "convex/react";
import { Check, CircleDashed } from "lucide-react";
import { api } from "@convex/_generated/api";
import { PageHeader } from "@/components/motif/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProfilePage() {
  const integrations = useQuery(api.integrations.status, {});
  return (
    <div className="max-w-3xl">
      <PageHeader title="Profile" description="Account settings and connected data providers." />

      <section className="mb-10 rounded-2xl bg-secondary/60 p-5 text-sm text-muted-foreground">
        Accounts and sign-in aren&apos;t enabled yet. Everything is saved to this workspace.
      </section>

      <h2 className="mb-4 text-2xl">Data providers</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        MOTIF only uses official, public data from each platform. Credentials are set on the server and never shown
        here.
      </p>
      {integrations === undefined ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : (
        <ul className="divide-y divide-border/60 rounded-2xl bg-card ring-1 ring-border/60">
          {integrations.map((i) => (
            <li key={i.id} className="flex items-start gap-3 p-4">
              {i.configured ? (
                <Check className="mt-0.5 size-4 shrink-0 text-sage" />
              ) : (
                <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{i.label}</p>
                <p className="text-xs text-muted-foreground">{i.purpose}</p>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                {i.configured ? "Active" : `Needs ${i.envVars.join(" or ")}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
