"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  getStreamSources,
  getTmdbImageUrl,
  getTvEmbedUrl,
} from "@/lib/media";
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

function parsePositiveInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/**
 * Extracts { season, episode } from VidFast / CineSrc postMessage payloads
 * when the user advances episodes using controls inside the iframe.
 */
function extractEpisodeFromMessage(
  rawData: unknown,
  tvId: number
): { season: number; episode: number } | null {
  let payload = rawData;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return null;
    }
  }

  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;
  const nested =
    obj.data && typeof obj.data === "object"
      ? (obj.data as Record<string, unknown>)
      : null;

  // Format 1: MEDIA_DATA keyed by TMDB ID (e.g. VidFast: { type: "MEDIA_DATA", data: { "95396": { last_season_watched, last_episode_watched } } })
  if (nested) {
    const mediaEntry =
      (nested[String(tvId)] as Record<string, unknown> | undefined) ??
      (nested[`tv_${tvId}`] as Record<string, unknown> | undefined);
    if (mediaEntry && typeof mediaEntry === "object") {
      const s = parsePositiveInt(
        mediaEntry.last_season_watched ?? mediaEntry.season
      );
      const e = parsePositiveInt(
        mediaEntry.last_episode_watched ?? mediaEntry.episode
      );
      if (s !== null && e !== null && e >= 1) return { season: s, episode: e };
    }
  }

  // Format 2: PLAYER_EVENT or episodeChange with direct or nested season/episode
  const candidate = nested ?? obj;
  const s = parsePositiveInt(
    candidate.season ??
      candidate.seasonNumber ??
      candidate.last_season_watched ??
      obj.season
  );
  const e = parsePositiveInt(
    candidate.episode ??
      candidate.episodeNumber ??
      candidate.last_episode_watched ??
      obj.episode
  );

  if (s !== null && e !== null && e >= 1) {
    return { season: s, episode: e };
  }

  return null;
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
  const orderedSeasons = useMemo(() => {
    const regular = seasons
      .filter((s) => s.season_number > 0)
      .sort((a, b) => a.season_number - b.season_number);
    const specials = seasons.filter((s) => s.season_number === 0);
    return [...regular, ...specials];
  }, [seasons]);

  // playerSeason/playerEpisode drive the iframe src (changed by outside clicks).
  // displaySeason/displayEpisode drive the header, episode highlight, URL, and history
  // so internal iframe "Next" clicks sync the UI without reloading the iframe.
  const [playerSeason, setPlayerSeason] = useState(initialSeason);
  const [playerEpisode, setPlayerEpisode] = useState(initialEpisode);
  const [displaySeason, setDisplaySeason] = useState(initialSeason);
  const [displayEpisode, setDisplayEpisode] = useState(initialEpisode);
  const [loadingSeason, setLoadingSeason] = useState(false);

  const [seasonCache, setSeasonCache] = useState<Record<number, SeasonDetails>>(
    () =>
      initialSeasonDetails
        ? { [initialSeason]: initialSeasonDetails }
        : {}
  );

  const seasonCacheRef = useRef(seasonCache);
  useEffect(() => {
    seasonCacheRef.current = seasonCache;
  }, [seasonCache]);

  const syncUrl = useCallback((season: number, episode: number) => {
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("s", String(season));
      url.searchParams.set("e", String(episode));
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const ensureSeasonLoaded = useCallback(
    async (seasonNumber: number) => {
      if (seasonCacheRef.current[seasonNumber]) return;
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
    },
    [tvId]
  );

  // Listen for episode changes emitted by VidFast / CineSrc inside the iframe
  useEffect(() => {
    function handleEmbedMessage(event: MessageEvent) {
      const origin = (event.origin || "").toLowerCase();
      if (!origin.includes("vidfast") && !origin.includes("cinesrc")) {
        return;
      }

      const parsed = extractEpisodeFromMessage(event.data, tvId);
      if (!parsed) return;

      setDisplaySeason((prevSeason) => {
        if (prevSeason !== parsed.season) {
          void ensureSeasonLoaded(parsed.season);
        }
        return parsed.season;
      });
      setDisplayEpisode(parsed.episode);
      syncUrl(parsed.season, parsed.episode);
    }

    window.addEventListener("message", handleEmbedMessage);
    return () => window.removeEventListener("message", handleEmbedMessage);
  }, [tvId, ensureSeasonLoaded, syncUrl]);

  const currentSeasonDetails = seasonCache[displaySeason];
  const episodes = currentSeasonDetails?.episodes ?? [];
  const activeEpisodeObj = episodes.find(
    (ep) => ep.episode_number === displayEpisode
  );

  const embedUrl = getTvEmbedUrl(tvId, playerSeason, playerEpisode);
  const sources = getStreamSources({
    mediaType: "tv",
    tmdbId: tvId,
    season: playerSeason,
    episode: playerEpisode,
  });

  async function handleSeasonChange(seasonNumber: number, targetEpisode = 1) {
    setPlayerSeason(seasonNumber);
    setPlayerEpisode(targetEpisode);
    setDisplaySeason(seasonNumber);
    setDisplayEpisode(targetEpisode);
    syncUrl(seasonNumber, targetEpisode);
    await ensureSeasonLoaded(seasonNumber);
  }

  function handleEpisodeSelect(episodeNumber: number) {
    setPlayerSeason(displaySeason);
    setPlayerEpisode(episodeNumber);
    setDisplayEpisode(episodeNumber);
    syncUrl(displaySeason, episodeNumber);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const currentEpisodeIndex = episodes.findIndex(
    (ep) => ep.episode_number === displayEpisode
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
        season={displaySeason}
        episode={displayEpisode}
        episodeTitle={activeEpisodeObj?.name}
      />

      {/* Embedded Stream Player */}
      <VidfastPlayer
        embedUrl={embedUrl}
        sources={sources}
        onSourceChange={() => {
          setPlayerSeason(displaySeason);
          setPlayerEpisode(displayEpisode);
        }}
        title={`${showName} — S${displaySeason} E${displayEpisode}`}
        subtitle={
          activeEpisodeObj
            ? activeEpisodeObj.name
            : `Season ${displaySeason}, Episode ${displayEpisode}`
        }
        shareTitle={showName}
        shareSubtitle={`S${displaySeason} E${displayEpisode}${
          activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ""
        }`}
        sharePath={`/tv/${tvId}?s=${displaySeason}&e=${displayEpisode}`}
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
            const isActive = season.season_number === displaySeason;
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
              Loading Season {displaySeason} episodes...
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
              const isPlaying = ep.episode_number === displayEpisode;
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
