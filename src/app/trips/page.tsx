import { Plane } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/motif/empty-state";

export const metadata = { title: "My Trips" };

export default function TripsPage() {
  return (
    <div>
      <PageHeader title="My Trips" description="Turn saved inspiration into a day-by-day plan." />
      <EmptyState icon={Plane} title="Trip planning is coming next">
        Soon you&apos;ll be able to pick saved places, choose dates and get a day-by-day itinerary. Flight, hotel and
        activity prices will appear only when a connected provider returns them, and will always be labelled as live
        or estimated.
      </EmptyState>
    </div>
  );
}
