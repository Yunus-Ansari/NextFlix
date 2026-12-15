"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Info, Star } from "lucide-react";
import { ShareButton } from "@/components/ShareButton";
import { TrailerModal } from "@/components/TrailerModal";
import { WatchlistButton } from "@/components/WatchlistButton";
import type { Genre } from "@/types/tmdb";

interface MinimalWatchBarProps {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  overview?: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate?: string | null;
  voteAverage: number;
  metaText: string;
  episodeLabel?: string;
  genres: Genre[];
  trailerKey?: string | null;
  detailsHref: string;
  shareSubtitle: string;
  sharePath: string;
}

/**
 * YouTube / Hotstar-style Watch Info Card shown directly beneath the player:
 * displays clear title, live episode chip, expandable 2-line overview,
 * and balanced thumb-friendly quick actions without a redundant poster card.
 */
export function MinimalWatchBar({
  tmdbId,
  mediaType,
  title,
  overview,
  posterPath,
  backdropPath,
  releaseDate,
  voteAverage,
  metaText,
  episodeLabel,
  genres,
  trailerKey,
  detailsHref,
  shareSubtitle,
  sharePath,
}: MinimalWatchBarProps) {
  const [expanded, setExpanded] = useState(false);
  const canExpand = Boolean(overview && overview.length > 110);

  return (
    <section className="nf-glass space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)] sm:text-xl">
            {title}
          </h1>
          {episodeLabel && (
            <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-text)]">
              {episodeLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          {voteAverage > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-400">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {voteAverage.toFixed(1)}
            </span>
          )}
          <span className="text-[var(--text-muted)]">{metaText}</span>
          {genres.slice(0, 3).map((g) => (
            <span
              key={g.id}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]"
            >
              {g.name}
            </span>
          ))}
        </div>

        {overview && (
          <div>
            <p
              className={`text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm ${
                expanded ? "" : "line-clamp-2"
              }`}
            >
              {overview}
            </p>
            {canExpand && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                <span>{expanded ? "Show less" : "More"}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    expanded ? "rotate-180" : ""
                  }`}
                />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Balanced Quick Action Grid on mobile (2x2 or 2+1 full-width), clean row on desktop */}
      <div
        className={`grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)]/70 pt-3 sm:flex sm:flex-wrap sm:items-center [&>*]:min-h-[42px] [&>*]:w-full [&>*]:justify-center [&>*]:whitespace-nowrap sm:[&>*]:min-h-[40px] sm:[&>*]:w-auto ${
          trailerKey ? "" : "[&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1"
        }`}
      >
        <WatchlistButton
          tmdbId={tmdbId}
          mediaType={mediaType}
          title={title}
          posterPath={posterPath}
          backdropPath={backdropPath}
          releaseDate={releaseDate || undefined}
          voteAverage={voteAverage}
          variant="pill"
        />

        {trailerKey && <TrailerModal trailerKey={trailerKey} title={title} />}

        <ShareButton
          label="Share"
          mediaTitle={title}
          mediaSubtitle={shareSubtitle}
          sharePath={sharePath}
        />

        <Link
          href={detailsHref}
          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:min-h-[40px] sm:text-sm"
        >
          <Info className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>Full Details</span>
        </Link>
      </div>
    </section>
  );
}
