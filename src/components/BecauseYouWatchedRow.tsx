"use client";

import { Sparkles } from "lucide-react";
import { MediaCarouselRow } from "@/components/MediaCarouselRow";
import type { BecauseYouWatchedSection } from "@/hooks/useBecauseYouWatched";

interface BecauseYouWatchedRowProps {
  section?: BecauseYouWatchedSection;
  todayIso: string;
}

export function BecauseYouWatchedRow({
  section,
  todayIso,
}: BecauseYouWatchedRowProps) {
  if (!section || section.recommendations.length === 0) {
    return null;
  }

  return (
    <MediaCarouselRow
      eyebrow="Because You Watched"
      title={section.source.title}
      icon={<Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
      items={section.recommendations}
      todayIso={todayIso}
      keyPrefix={`byw-${section.source.tmdbId}`}
    />
  );
}
