"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

const url = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = url ? new ConvexReactClient(url) : null;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!convex) {
    return (
      <div className="mx-auto max-w-lg p-10 text-center">
        <h1 className="text-2xl">Backend not configured</h1>
        <p className="mt-2 text-muted-foreground">
          Set <code>NEXT_PUBLIC_CONVEX_URL</code> by running <code>npx convex dev</code>.
        </p>
      </div>
    );
  }
  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
