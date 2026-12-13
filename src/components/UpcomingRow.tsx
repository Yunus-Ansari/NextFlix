"use client";

import { CalendarClock } from "lucide-react";
import { MediaCarouselRow } from "@/components/MediaCarouselRow";
import type { MediaItem } from "@/types/tmdb";

interface UpcomingRowProps {
  title?: string;
  items: MediaItem[];
  todayIso: string;
  onSeeAll: () => void;
}

export function UpcomingRow({
  title = "Upcoming Releases",
  items,
  todayIso,
  onSeeAll,
}: UpcomingRowProps) {
  return (
    <MediaCarouselRow
      title={title}
      subtitle="Details only until release day · unlocks automatically when out"
      icon={
        <CalendarClock className="h-5 w-5 shrink-0 text-[var(--accent)]" />
      }
      items={items.slice(0, 15)}
      todayIso={todayIso}
      keyPrefix="upcoming"
      actionLabel="View All Upcoming"
      mobileActionLabel="View All"
      onAction={onSeeAll}
    />
  );
}
