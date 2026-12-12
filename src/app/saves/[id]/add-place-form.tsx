"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/format";

export function AddPlaceForm({ saveId }: { saveId: Id<"saves"> }) {
  const add = useMutation(api.places.addManualMention);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState<Category>("restaurant");

  if (!open) {
    return (
      <Button variant="ghost" className="mt-4 rounded-full" onClick={() => setOpen(true)}>
        <Plus /> Add a place
      </Button>
    );
  }

  return (
    <form
      className="mt-4 grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-border/60 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        await add({ saveId, name, category, city: city || undefined, country: country || undefined });
        toast.success(`Added ${name}`);
        setName("");
        setCity("");
        setCountry("");
        setOpen(false);
      }}
    >
      <Input autoFocus placeholder="Place name" value={name} onChange={(e) => setName(e.target.value)} className="sm:col-span-2" />
      <Input placeholder="City (optional)" value={city} onChange={(e) => setCity(e.target.value)} />
      <Input placeholder="Country (optional)" value={country} onChange={(e) => setCountry(e.target.value)} />
      <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {CATEGORIES.map((c) => (
            <SelectItem key={c} value={c}>{CATEGORY_LABEL[c]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex gap-2 sm:justify-end">
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button type="submit" disabled={!name.trim()}>Add place</Button>
      </div>
    </form>
  );
}
