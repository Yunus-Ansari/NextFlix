"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Play,
  Star,
  Tv,
} from "lucide-react";
import { getTmdbImageUrl, getTvEmbedUrl } from "@/lib/media";
import { VidfastPlayer } from "@/components/VidfastPlayer";
import { WatchHistoryTracker } from "@/components/WatchHistoryTracker";
import type { SeasonDetails, SeasonSummary } from "@/types/tmdb";

interface TvEpisodeSelectorProps {
  tvId: number;
  showName: string;
  posterPath: string | null;
  backdropPath: string | null;
  seasons: SeasonSummary[];
  initialSeason: number;
  initialEpisode: number;
  initialSeasonDetails: SeasonDetails | null;
}

export function TvEpisodeSelector({
  tvId,
  showName,
  posterPath,
  backdropPath,
  seasons,
  initialSeason,
  initialEpisode,
  initialSeasonDetails,
}: TvEpisodeSelectorProps) {
  // Sort regular seasons first (1, 2, 3...) and put Specials (season 0) at the end
  const orderedSeasons = useMemo(() => {
    const regular = seasons
      .filter((s) => s.season_number > 0)
      .sort((a, b) => a.season_number - b.season_number);
    const specials = seasons.filter((s) => s.season_number === 0);
    return [...regular, ...specials];
  }, [seasons]);

  const [selectedSeason, setSelectedSeason] = useState(initialSeason);
  const [selectedEpisode, setSelectedEpisode] = useState(initialEpisode);
  const [loadingSeason, setLoadingSeason] = useState(false);

  // Cache loaded seasons so switching back and forth doesn't refetch
  const [seasonCache, setSeasonCache] = useState<Record<number, SeasonDetails>>(
    () =>
      initialSeasonDetails
        ? { [initialSeason]: initialSeasonDetails }
        : {}
  );

  const currentSeasonDetails = seasonCache[selectedSeason];
  const episodes = currentSeasonDetails?.episodes ?? [];
  const activeEpisodeObj = episodes.find(
    (ep) => ep.episode_number === selectedEpisode
  );

  // Build the exact Vidfast TV embed URL: https://vidfast.vc/tv/{id}/{season}/{episode}
  const embedUrl = getTvEmbedUrl(tvId, selectedSeason, selectedEpisode);

  function syncUrl(season: number, episode: number) {
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("s", String(season));
      url.searchParams.set("e", String(episode));
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleSeasonChange(seasonNumber: number, targetEpisode = 1) {
    setSelectedSeason(seasonNumber);
    setSelectedEpisode(targetEpisode);
    syncUrl(seasonNumber, targetEpisode);

    if (seasonCache[seasonNumber]) {
      return;
    }

    setLoadingSeason(true);
    try {
      const res = await fetch(`/api/tmdb/tv/${tvId}/season/${seasonNumber}`);
      if (!res.ok) throw new Error("Failed to fetch season");
      const data: SeasonDetails = await res.json();
      setSeasonCache((prev) => ({ ...prev, [seasonNumber]: data }));
    } catch (error) {
      console.error("Error loading season:", error);
    } finally {
      setLoadingSeason(false);
    }
  }

  function handleEpisodeSelect(episodeNumber: number) {
    setSelectedEpisode(episodeNumber);
    syncUrl(selectedSeason, episodeNumber);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const currentEpisodeIndex = episodes.findIndex(
    (ep) => ep.episode_number === selectedEpisode
  );
  const hasPrev = currentEpisodeIndex > 0;
  const hasNext =
    currentEpisodeIndex >= 0 && currentEpisodeIndex < episodes.length - 1;

  return (
    <div className="space-y-6">
      {/* Automatically records current season/episode for signed-in users */}
      <WatchHistoryTracker
        tmdbId={tvId}
        mediaType="tv"
        title={showName}
        posterPath={posterPath}
        backdropPath={backdropPath}
        season={selectedSeason}
        episode={selectedEpisode}
        episodeTitle={activeEpisodeObj?.name}
      />

      {/* Embedded Vidfast Player */}
      <VidfastPlayer
        embedUrl={embedUrl}
        title={`${showName} — S${selectedSeason} E${selectedEpisode}`}
        subtitle={
          activeEpisodeObj
            ? activeEpisodeObj.name
            : `Season ${selectedSeason}, Episode ${selectedEpisode}`
        }
        shareTitle={showName}
        shareSubtitle={`S${selectedSeason} E${selectedEpisode}${
          activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ""
        }`}
        sharePath={`/tv/${tvId}?s=${selectedSeason}&e=${selectedEpisode}`}
      />

      {/* Quick Episode Navigation + Season Selector */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              Episodes
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Select a season and click any episode to play it immediately
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() =>
                hasPrev &&
                handleEpisodeSelect(
                  episodes[currentEpisodeIndex - 1].episode_number
                )
              }
              className="flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px] sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev Ep
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() =>
                hasNext &&
                handleEpisodeSelect(
                  episodes[currentEpisodeIndex + 1].episode_number
                )
              }
              className="flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px] sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
            >
              Next Ep
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Season Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {orderedSeasons.map((season) => {
            const isActive = season.season_number === selectedSeason;
            return (
              <button
                key={season.id}
                type="button"
                onClick={() => handleSeasonChange(season.season_number, 1)}
                className={`min-h-[44px] cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[var(--accent)] text-white shadow-md"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {season.season_number === 0
                  ? "Specials"
                  : `Season ${season.season_number}`}
                <span className="ml-1.5 text-[11px] opacity-75">
                  ({season.episode_count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Episodes Grid */}
        {loadingSeason ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading Season {selectedSeason} episodes...
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-56 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70"
                />
              ))}
            </div>
          </div>
        ) : episodes.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            No episode information found for this season on TMDB.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {episodes.map((ep) => {
              const isPlaying = ep.episode_number === selectedEpisode;
              const stillUrl = getTmdbImageUrl(ep.still_path, "w500");

              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => handleEpisodeSelect(ep.episode_number)}
                  className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition ${
                    isPlaying
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-[var(--accent)]"
                  }`}
                >
                  {/* Episode Thumbnail */}
                  <div className="relative aspect-video w-full overflow-hidden bg-zinc-800">
                    {stillUrl ? (
                      <Image
                        src={stillUrl}
                        alt={ep.name}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-500">
                        <Tv className="h-8 w-8" />
                      </div>
                    )}

                    <div className="absolute top-2 left-2 rounded-md bg-black/75 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-md">
                      E{ep.episode_number}
                    </div>

                    {isPlaying ? (
                      <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-white shadow">
                        <Play className="h-3 w-3 fill-white" />
                        Now Playing
                      </div>
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg">
                          <Play className="ml-0.5 h-4 w-4 fill-white" />
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Episode Metadata */}
                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)]">
                        {ep.episode_number}. {ep.name}
                      </h4>
                      {ep.vote_average > 0 && (
                        <span className="flex shrink-0 items-center gap-1 text-xs text-amber-500">
                          <Star className="h-3 w-3 fill-amber-500" />
                          {ep.vote_average.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      {ep.overview || "No episode description available."}
                    </p>

                    <div className="mt-auto flex items-center gap-3 pt-2.5 text-[11px] text-[var(--text-muted)]">
                      {ep.runtime && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {ep.runtime}m
                        </span>
                      )}
                      {ep.air_date && <span>{ep.air_date}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
