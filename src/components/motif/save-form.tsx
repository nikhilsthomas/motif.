"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { api } from "@convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function errorMessage(err: unknown) {
  if (err instanceof ConvexError) return String(err.data);
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/Uncaught Error: (.*?)(\n|$)/);
  return match ? match[1] : "Something went wrong. Please try again.";
}

export function SaveForm({
  initialUrl = "",
  initialNote = "",
  showNote = true,
  size = "default",
  onSaved,
}: {
  initialUrl?: string;
  initialNote?: string;
  showNote?: boolean;
  size?: "default" | "hero";
  onSaved?: () => void;
}) {
  const router = useRouter();
  const create = useMutation(api.saves.create);
  const [url, setUrl] = useState(initialUrl);
  const [note, setNote] = useState(initialNote);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setPending(true);
    try {
      const { saveId, duplicate } = await create({ input: url, note: note || undefined });
      if (duplicate) toast.info("Already in your saves — opening it.");
      else toast.success("Saved. MOTIF is reading it now.");
      setUrl("");
      setNote("");
      onSaved?.();
      router.push(`/saves/${saveId}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  const hero = size === "hero";
  return (
    <form onSubmit={submit} className="space-y-3">
      <div
        className={cn(
          "flex items-center gap-2 rounded-2xl border bg-card p-1.5 shadow-sm focus-within:ring-3 focus-within:ring-ring/30",
          hero && "p-2",
        )}
      >
        <Input
          type="text"
          inputMode="url"
          autoComplete="off"
          aria-label="Video or web link"
          placeholder="Paste an Instagram, TikTok, YouTube or web link"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className={cn("border-0 bg-transparent shadow-none focus-visible:ring-0", hero ? "h-12 text-base" : "h-10")}
        />
        <Button type="submit" disabled={pending || !url.trim()} className={cn("rounded-xl px-4", hero ? "h-12" : "h-10")}>
          {pending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          <span className={cn(hero ? "inline" : "sr-only sm:not-sr-only")}>Save to MOTIF</span>
        </Button>
      </div>
      {showNote && (
        <Textarea
          placeholder="Optional: paste the caption or add a note (helps MOTIF find places when the platform hides them)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          className="resize-none rounded-xl bg-card"
        />
      )}
    </form>
  );
}
