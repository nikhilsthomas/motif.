"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SaveForm } from "./save-form";

export function SaveDialog({ trigger }: { trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">Save to MOTIF</DialogTitle>
          <DialogDescription>
            Paste a link to a travel, food, hotel or destination video. MOTIF uses only publicly available
            information.
          </DialogDescription>
        </DialogHeader>
        <SaveForm onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
