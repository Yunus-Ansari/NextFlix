"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MinimalWatchBar } from "@/components/MinimalWatchBar";
import { TvEpisodesPanel } from "@/components/TvEpisodesPanel";
import { VidfastPlayer } from "@/components/VidfastPlayer";
import { WatchHistoryTracker } from "@/components/WatchHistoryTracker";
import {
  getStreamSources,
  getTmdbImageUrl,
  getTvEmbedUrl,
  isEpisodeAired,
  isVidRiftOrigin,
} from "@/lib/media";
import type { Genre, SeasonDetails, SeasonSummary } from "@/types/tmdb";

interface TvEpisodeSelectorProps {
  tvId: number;
  showName: string;
  overview?: string;
  posterPath: string | null;
  backdropPath: string | null;
  seasons: SeasonSummary[];
  initialSeason: number;
  initialEpisode: number;
  initialSeasonDetails: SeasonDetails | null;
  startAt?: number;
  todayIso: string;
  releaseDate?: string | null;
  voteAverage: number;
  metaText: string;
  genres: Genre[];
  trailerKey?: string | null;
  shareSubtitle: string;
}

function parseNonNegativeInt(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/**
 * Extracts { season, episode } from VidFast / CineSrc / Vidora / VidLink / VidCore postMessage payloads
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
  // VidFast announces that a next episode exists; it has not switched to it
  if (obj.type === "NEXT_EPISODE_AVAILABLE") return null;
  const nested =
    obj.data && typeof obj.data === "object"
      ? (obj.data as Record<string, unknown>)
      : null;

  if (nested) {
    const mediaEntry =
      (nested[String(tvId)] as Record<string, unknown> | undefined) ??
      (nested[`tv_${tvId}`] as Record<string, unknown> | undefined);
    if (mediaEntry && typeof mediaEntry === "object") {
      const s = parseNonNegativeInt(
        mediaEntry.last_season_watched ??
        mediaEntry.season ??
        mediaEntry.currentSeason ??
        mediaEntry.s
      );
      const e = parseNonNegativeInt(
        mediaEntry.last_episode_watched ??
        mediaEntry.episode ??
        mediaEntry.currentEpisode ??
        mediaEntry.e
      );
      if (s !== null && e !== null && e >= 1) return { season: s, episode: e };
    }
  }

  const candidate = nested ?? obj;
  const s = parseNonNegativeInt(
    candidate.season ??
    candidate.seasonNumber ??
    candidate.currentSeason ??
    candidate.last_season_watched ??
    candidate.s ??
    obj.season
  );
  const e = parseNonNegativeInt(
    candidate.episode ??
    candidate.episodeNumber ??
    candidate.currentEpisode ??
    candidate.last_episode_watched ??
    candidate.e ??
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
  overview,
  posterPath,
  backdropPath,
  seasons,
  initialSeason,
  initialEpisode,
  initialSeasonDetails,
  startAt,
  todayIso,
  releaseDate,
  voteAverage,
  metaText,
  genres,
  trailerKey,
  shareSubtitle,
}: TvEpisodeSelectorProps) {
  const [playerSeason, setPlayerSeason] = useState(initialSeason);
  const [playerEpisode, setPlayerEpisode] = useState(initialEpisode);
  const [displaySeason, setDisplaySeason] = useState(initialSeason);
  const [displayEpisode, setDisplayEpisode] = useState(initialEpisode);
  const [browsingSeason, setBrowsingSeason] = useState(initialSeason);
  // Bumped on every pick made on this page, so re-picking the episode the iframe was
  // originally opened on still reloads it after the embed moved on by itself.
  const [playRequestId, setPlayRequestId] = useState(0);

  const displaySeasonRef = useRef(displaySeason);
  const displayEpisodeRef = useRef(displayEpisode);
  const browsingSeasonRef = useRef(browsingSeason);
  useEffect(() => {
    displaySeasonRef.current = displaySeason;
    displayEpisodeRef.current = displayEpisode;
  }, [displaySeason, displayEpisode]);
  useEffect(() => {
    browsingSeasonRef.current = browsingSeason;
  }, [browsingSeason]);

  const [seasonCache, setSeasonCache] = useState<Record<number, SeasonDetails>>(
    () =>
      initialSeasonDetails
        ? { [initialSeason]: initialSeasonDetails }
        : {}
  );

  const syncUrl = useCallback((season: number, episode: number) => {
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("s", String(season));
      url.searchParams.set("e", String(episode));
      // The resume time belonged to the previous episode
      url.searchParams.delete("t");
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  // Listen for episode changes emitted by VidRift / VidFast / CineSrc / Vidora / VidLink / VidCore inside the iframe
  useEffect(() => {
    function handleEmbedMessage(event: MessageEvent) {
      const origin = (event.origin || "").toLowerCase();
      const fromVidRift = isVidRiftOrigin(origin);
      if (
        !fromVidRift &&
        !origin.includes("vidfast") &&
        !origin.includes("cinesrc") &&
        !origin.includes("vidora") &&
        !origin.includes("vidlink") &&
        !origin.includes("vidcore")
      ) {
        return;
      }

      // Only react to explicit episode transitions on VidRift (not every progress/state tick)
      if (fromVidRift) {
        const msg = event.data as Record<string, unknown> | null;
        if (!msg || typeof msg !== "object" || msg.type !== "vidrift:episode") {
          return;
        }
      }

      const parsed = extractEpisodeFromMessage(event.data, tvId);
      if (!parsed) return;

      const prevPlayingSeason = displaySeasonRef.current;
      if (
        parsed.season === prevPlayingSeason &&
        parsed.episode === displayEpisodeRef.current
      ) {
        return;
      }
      setDisplaySeason(parsed.season);
      setDisplayEpisode(parsed.episode);
      if (browsingSeasonRef.current === prevPlayingSeason) {
        setBrowsingSeason(parsed.season);
      }
      syncUrl(parsed.season, parsed.episode);
    }

    window.addEventListener("message", handleEmbedMessage);
    return () => window.removeEventListener("message", handleEmbedMessage);
  }, [tvId, syncUrl]);

  const handleSeasonLoaded = useCallback(
    (seasonNum: number, details: SeasonDetails) => {
      setSeasonCache((prev) => ({ ...prev, [seasonNum]: details }));
    },
    []
  );

  const playingEpisodes = seasonCache[displaySeason]?.episodes ?? [];
  const activeEpisodeObj = playingEpisodes.find(
    (ep) => ep.episode_number === displayEpisode
  );

  const embedUrl = getTvEmbedUrl(tvId, playerSeason, playerEpisode);
  const sources = getStreamSources({
    mediaType: "tv",
    tmdbId: tvId,
    season: playerSeason,
    episode: playerEpisode,
  });

  function handleEpisodeSelect(targetSeason: number, episodeNumber: number) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (targetSeason === displaySeason && episodeNumber === displayEpisode) {
      return;
    }
    setPlayRequestId((id) => id + 1);
    setPlayerSeason(targetSeason);
    setPlayerEpisode(episodeNumber);
    setDisplaySeason(targetSeason);
    setDisplayEpisode(episodeNumber);
    setBrowsingSeason(targetSeason);
    syncUrl(targetSeason, episodeNumber);
  }

  const currentEpisodeIndex = playingEpisodes.findIndex(
    (ep) => ep.episode_number === displayEpisode
  );
  const hasPrev = currentEpisodeIndex > 0;
  const isLastOfSeason =
    currentEpisodeIndex >= 0 &&
    currentEpisodeIndex === playingEpisodes.length - 1;

  // After a season finale, continue with the next regular season (specials never roll over)
  const followingSeason =
    isLastOfSeason && displaySeason > 0
      ? seasons
          .filter((s) => s.season_number > displaySeason && s.episode_count > 0)
          .sort((a, b) => a.season_number - b.season_number)[0]?.season_number
      : undefined;

  const nextSeason = isLastOfSeason ? followingSeason : displaySeason;
  const nextSeasonEpisodes =
    nextSeason !== undefined ? (seasonCache[nextSeason]?.episodes ?? []) : [];
  const nextCandidate = isLastOfSeason
    ? nextSeasonEpisodes[0]
    : currentEpisodeIndex >= 0
      ? playingEpisodes[currentEpisodeIndex + 1]
      : undefined;
  const nextEpisodeObj =
    nextCandidate &&
    (isEpisodeAired(nextCandidate, nextSeasonEpisodes, todayIso) ||
      // Older shows can lack every air date on TMDB; keep Next working inside the season
      (!isLastOfSeason && playingEpisodes.every((ep) => !ep.air_date)))
      ? nextCandidate
      : null;
  const hasNext = nextEpisodeObj !== null;

  // Load whichever season is needed to work out the next episode
  const missingSeason = !seasonCache[displaySeason]
    ? displaySeason
    : followingSeason !== undefined && !seasonCache[followingSeason]
      ? followingSeason
      : null;
  useEffect(() => {
    if (missingSeason === null) return;
    let cancelled = false;
    fetch(`/api/tmdb/tv/${tvId}/season/${missingSeason}`)
      .then((res) =>
        res.ok ? (res.json() as Promise<SeasonDetails>) : Promise.reject()
      )
      .then((data) => {
        if (!cancelled) handleSeasonLoaded(missingSeason, data);
      })
      .catch(() => {
        // Next Episode simply stays unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [handleSeasonLoaded, missingSeason, tvId]);

  function playNextEpisode() {
    if (nextEpisodeObj && nextSeason !== undefined) {
      handleEpisodeSelect(nextSeason, nextEpisodeObj.episode_number);
    }
  }

  const nextEpisodeInfo =
    nextEpisodeObj && nextSeason !== undefined
    ? {
        season: nextSeason,
        episode: nextEpisodeObj.episode_number,
        name: nextEpisodeObj.name,
        still: getTmdbImageUrl(nextEpisodeObj.still_path, "w300"),
      }
    : null;

  return (
    <div className="space-y-5">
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
        posterUrl={getTmdbImageUrl(
          activeEpisodeObj?.still_path || backdropPath,
          "w1280"
        )}
        nextEpisode={nextEpisodeInfo}
        onNextEpisode={hasNext ? playNextEpisode : undefined}
        startAt={startAt}
        playRequestId={playRequestId}
        tracking={{
          tmdbId: tvId,
          mediaType: "tv",
          title: showName,
          posterPath,
          backdropPath,
          season: displaySeason,
          episode: displayEpisode,
          episodeTitle: activeEpisodeObj?.name,
        }}
        onBeforeReload={() => {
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
        shareSubtitle={`S${displaySeason} E${displayEpisode}${activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ""
          }`}
        sharePath={`/tv/${tvId}/watch?s=${displaySeason}&e=${displayEpisode}`}
        backHref={`/tv/${tvId}`}
        backLabel={`Back to ${showName}`}
      />

      {/* Minimal Metadata Strip below player with live episode pill */}
      <MinimalWatchBar
        tmdbId={tvId}
        mediaType="tv"
        title={showName}
        overview={overview}
        posterPath={posterPath}
        backdropPath={backdropPath}
        releaseDate={releaseDate}
        voteAverage={voteAverage}
        metaText={metaText}
        episodeLabel={`S${displaySeason} E${displayEpisode}${activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ""
          }`}
        genres={genres}
        trailerKey={trailerKey}
        detailsHref={`/tv/${tvId}`}
        shareSubtitle={shareSubtitle}
        sharePath={`/tv/${tvId}`}
      />

      {/* Responsive Season & Episode Selector */}
      <TvEpisodesPanel
        tvId={tvId}
        seasons={seasons}
        initialSeason={initialSeason}
        initialSeasonDetails={initialSeasonDetails}
        mode="watch"
        activeSeason={displaySeason}
        activeEpisode={displayEpisode}
        browsingSeason={browsingSeason}
        onBrowsingSeasonChange={setBrowsingSeason}
        onSelectEpisode={handleEpisodeSelect}
        onSeasonLoaded={handleSeasonLoaded}
        hasPrev={hasPrev}
        hasNext={hasNext}
        onPrevEpisode={() =>
          hasPrev &&
          handleEpisodeSelect(
            displaySeason,
            playingEpisodes[currentEpisodeIndex - 1].episode_number
          )
        }
        onNextEpisode={playNextEpisode}
      />
    </div>
  );
}
