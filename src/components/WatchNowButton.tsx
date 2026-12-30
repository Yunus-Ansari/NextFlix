"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useSelectedSeason } from "@/components/SelectedSeason";

interface HistoryItem {
  tmdbId: number;
  mediaType: "movie" | "tv";
  season?: number;
  episode?: number;
  progressSeconds?: number;
  durationSeconds?: number;
}

interface EpisodeRef {
  season: number;
  episode: number;
}

export interface WatchSeasonInfo {
  season_number: number;
  episode_count: number;
}

interface WatchNowButtonProps {
  tmdbId: number;
  mediaType: "movie" | "tv";
  /** Where to go when there is nothing to resume and no season was picked */
  defaultHref: string;
  seasons?: WatchSeasonInfo[];
  lastAired?: EpisodeRef | null;
}

interface WatchTarget {
  href: string;
  label: string;
}

/** The episode after `current`, or null if there isn't one that has aired. */
function getNextEpisode(
  current: EpisodeRef,
  seasons: WatchSeasonInfo[],
  lastAired?: EpisodeRef | null
): EpisodeRef | null {
  const thisSeason = seasons.find((s) => s.season_number === current.season);
  let next: EpisodeRef | null = null;
  if (thisSeason && current.episode < thisSeason.episode_count) {
    next = { season: current.season, episode: current.episode + 1 };
  } else if (
    seasons.some(
      (s) => s.season_number === current.season + 1 && s.episode_count > 0
    )
  ) {
    next = { season: current.season + 1, episode: 1 };
  }

  if (!next) return null;
  const hasAired =
    !lastAired ||
    next.season < lastAired.season ||
    (next.season === lastAired.season && next.episode <= lastAired.episode);
  return hasAired ? next : null;
}

function getResumeTarget(
  item: HistoryItem,
  { tmdbId, mediaType, seasons = [], lastAired }: WatchNowButtonProps
): (WatchTarget & { season?: number }) | null {
  const progress = item.progressSeconds ?? 0;
  const duration = item.durationSeconds ?? 0;
  // Same thresholds as the Continue Watching row
  const finished = duration > 0 && progress / duration >= 0.92;
  const resumeAt =
    duration > 0 && !finished && progress >= 10 ? Math.floor(progress) : null;

  if (mediaType === "movie") {
    return resumeAt
      ? { href: `/movie/${tmdbId}/watch?t=${resumeAt}`, label: "Resume" }
      : null;
  }

  const current = { season: item.season ?? 1, episode: item.episode ?? 1 };
  const target = finished
    ? getNextEpisode(current, seasons, lastAired)
    : current;
  if (!target) return null;

  return {
    href: `/tv/${tmdbId}/watch?s=${target.season}&e=${target.episode}${
      resumeAt ? `&t=${resumeAt}` : ""
    }`,
    label: `${finished ? "Watch" : "Resume"} S${target.season} E${target.episode}`,
    season: target.season,
  };
}

/**
 * Main Watch button on the details pages. Continues from the saved position,
 * unless the viewer picked a different season below.
 */
export function WatchNowButton(props: WatchNowButtonProps) {
  const { tmdbId, mediaType, defaultHref } = props;
  const { user } = useAuth();
  const pickedSeason = useSelectedSeason()?.season ?? null;
  const [lastWatched, setLastWatched] = useState<HistoryItem | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    fetch("/api/history", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: HistoryItem[] } | null) => {
        if (!active) return;
        // Newest first, so this is the episode watched most recently
        setLastWatched(
          data?.items?.find(
            (i) => i.tmdbId === tmdbId && i.mediaType === mediaType
          ) ?? null
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user, tmdbId, mediaType]);

  const resume = user && lastWatched ? getResumeTarget(lastWatched, props) : null;

  let target: WatchTarget = resume ?? { href: defaultHref, label: "Watch Now" };
  if (pickedSeason !== null && pickedSeason !== resume?.season) {
    target = {
      href: `/tv/${tmdbId}/watch?s=${pickedSeason}&e=1`,
      label: pickedSeason === 0 ? "Watch Specials" : `Watch S${pickedSeason} E1`,
    };
  }

  return (
    <Link
      href={target.href}
      data-spatial-default="true"
      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-white shadow-[0_12px_28px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98] sm:min-h-[48px] sm:w-auto"
    >
      <Play className="h-4 w-4 fill-white" />
      <span>{target.label}</span>
    </Link>
  );
}
