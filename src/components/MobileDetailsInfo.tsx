"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { Genre } from "@/types/tmdb";

interface MobileDetailsInfoProps {
  mediaType: "movie" | "tv";
  tagline?: string;
  overview?: string;
  genres: Genre[];
}

const MOBILE_GENRE_PREVIEW_COUNT = 3;

/**
 * Renders tagline, genre pills, and overview with a mobile-only "More info"
 * toggle so the hero card stays within a single mobile screen while keeping
 * desktop metadata fully expanded.
 */
export function MobileDetailsInfo({
  mediaType,
  tagline,
  overview,
  genres,
}: MobileDetailsInfoProps) {
  const [expanded, setExpanded] = useState(false);

  const overviewText = overview || "No overview available for this title.";
  const hasLongOverview = overviewText.length > 105;
  const hasHiddenGenres = genres.length > MOBILE_GENRE_PREVIEW_COUNT;
  const hasExpandableDetails = Boolean(
    tagline || hasLongOverview || hasHiddenGenres
  );

  return (
    <div className="space-y-2.5 md:space-y-4">
      {tagline && (
        <p
          className={`${
            expanded ? "block" : "hidden md:block"
          } text-xs italic text-zinc-300 sm:text-sm`}
        >
          “{tagline}”
        </p>
      )}

      {genres.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {genres.map((g, idx) => (
            <Link
              key={g.id}
              href={`/?type=${mediaType}&genre=${g.id}`}
              className={`${
                !expanded && idx >= MOBILE_GENRE_PREVIEW_COUNT
                  ? "hidden md:inline-flex"
                  : "inline-flex"
              } rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition hover:border-[var(--accent)]/60 hover:bg-[var(--accent-soft)] hover:text-white md:px-3 md:py-1 md:text-xs`}
            >
              {g.name}
            </Link>
          ))}
        </div>
      )}

      <div>
        <p
          className={`max-w-3xl text-[13px] leading-relaxed text-zinc-200 sm:text-sm md:text-base ${
            expanded ? "" : "line-clamp-2 md:line-clamp-none"
          }`}
        >
          {overviewText}
        </p>

        {hasExpandableDetails && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-zinc-100 backdrop-blur-md transition hover:border-[var(--accent)]/60 hover:text-white md:hidden"
          >
            <span>{expanded ? "Show less" : "More info"}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
