"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

const configured = process.env.NEXT_PUBLIC_CONVEX_URL;
// A path (e.g. "/__devin/port/3210") means the backend is proxied on the app's own origin.
const url =
  configured?.startsWith("/")
    ? `${typeof window === "undefined" ? "http://localhost" : window.location.origin}${configured}`
    : configured;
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
