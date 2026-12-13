"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Play,
  Star,
  Tv,
  X,
} from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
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

function parseNonNegativeInt(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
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

  // Format 1: MEDIA_DATA keyed by TMDB ID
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

  // Format 2: PLAYER_EVENT or episodeChange with direct or nested season/episode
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

  // playerSeason/playerEpisode drive the iframe src (changed by episode clicks or source switch).
  // displaySeason/displayEpisode represent the active playing episode (header, URL, history).
  // browsingSeason controls which season's episode list is visible so switching seasons
  // to browse never interrupts playback or resets the watching episode.
  const [playerSeason, setPlayerSeason] = useState(initialSeason);
  const [playerEpisode, setPlayerEpisode] = useState(initialEpisode);
  const [displaySeason, setDisplaySeason] = useState(initialSeason);
  const [displayEpisode, setDisplayEpisode] = useState(initialEpisode);
  const [browsingSeason, setBrowsingSeason] = useState(initialSeason);
  const [loadingSeason, setLoadingSeason] = useState(false);
  const [mobileSeasonOpen, setMobileSeasonOpen] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const displaySeasonRef = useRef(displaySeason);
  const browsingSeasonRef = useRef(browsingSeason);
  useEffect(() => {
    displaySeasonRef.current = displaySeason;
  }, [displaySeason]);
  useEffect(() => {
    browsingSeasonRef.current = browsingSeason;
  }, [browsingSeason]);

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

  const desktopStripRef = useRef<HTMLDivElement>(null);
  const activeDesktopPillRef = useRef<HTMLButtonElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    didDrag: boolean;
  }>({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const mobileSeasonListRef = useRef<HTMLDivElement>(null);
  const activeMobileSeasonRef = useRef<HTMLButtonElement | null>(null);

  // Lock background page scroll while mobile Netflix-style season overlay is open
  useBodyScrollLock(mobileSeasonOpen);

  useEffect(() => {
    if (!mobileSeasonOpen) return;

    const list = mobileSeasonListRef.current;
    const activeEl = activeMobileSeasonRef.current;
    if (list && activeEl) {
      list.scrollTop =
        activeEl.offsetTop - list.clientHeight / 2 + activeEl.clientHeight / 2;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileSeasonOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileSeasonOpen]);

  const updateDesktopArrowState = useCallback(() => {
    const strip = desktopStripRef.current;
    if (!strip) return;
    const maxScroll = strip.scrollWidth - strip.clientWidth;
    setCanScrollLeft(strip.scrollLeft > 4);
    setCanScrollRight(maxScroll > 4 && strip.scrollLeft < maxScroll - 4);
  }, []);

  // Enable mouse-wheel horizontal scrolling and keep arrow states updated on desktop strip
  useEffect(() => {
    const strip = desktopStripRef.current;
    if (!strip) return;

    const rafId = requestAnimationFrame(updateDesktopArrowState);

    function handleWheel(e: WheelEvent) {
      if (!strip || strip.scrollWidth <= strip.clientWidth) return;
      if (Math.abs(e.deltaY) >= Math.abs(e.deltaX) && e.deltaY !== 0) {
        e.preventDefault();
        strip.scrollLeft += e.deltaY;
      }
    }

    strip.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("resize", updateDesktopArrowState);
    return () => {
      cancelAnimationFrame(rafId);
      strip.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", updateDesktopArrowState);
    };
  }, [orderedSeasons.length, updateDesktopArrowState]);

  // Center the active season pill horizontally inside the desktop slider only
  useEffect(() => {
    const strip = desktopStripRef.current;
    const pill = activeDesktopPillRef.current;
    if (!strip || !pill) return;

    const targetLeft =
      pill.offsetLeft - strip.clientWidth / 2 + pill.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }, [browsingSeason]);

  function handleDesktopMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const strip = desktopStripRef.current;
    if (!strip) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.pageX,
      startScrollLeft: strip.scrollLeft,
      didDrag: false,
    };
  }

  function handleDesktopMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const strip = desktopStripRef.current;
    const drag = dragStateRef.current;
    if (!strip || !drag.isDown) return;
    const dx = e.pageX - drag.startX;
    if (Math.abs(dx) > 5) {
      drag.didDrag = true;
    }
    if (drag.didDrag) {
      strip.scrollLeft = drag.startScrollLeft - dx;
    }
  }

  function stopDesktopDrag() {
    dragStateRef.current.isDown = false;
  }

  function scrollDesktopStrip(direction: -1 | 1) {
    const strip = desktopStripRef.current;
    if (!strip) return;
    const amount = Math.max(220, Math.round(strip.clientWidth * 0.65));
    strip.scrollBy({ left: direction * amount, behavior: "smooth" });
  }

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

      const prevPlayingSeason = displaySeasonRef.current;
      setDisplaySeason(parsed.season);
      setDisplayEpisode(parsed.episode);
      if (browsingSeasonRef.current === prevPlayingSeason) {
        setBrowsingSeason(parsed.season);
      }
      if (prevPlayingSeason !== parsed.season) {
        void ensureSeasonLoaded(parsed.season);
      }
      syncUrl(parsed.season, parsed.episode);
    }

    window.addEventListener("message", handleEmbedMessage);
    return () => window.removeEventListener("message", handleEmbedMessage);
  }, [tvId, ensureSeasonLoaded, syncUrl]);

  const playingSeasonDetails = seasonCache[displaySeason];
  const playingEpisodes = playingSeasonDetails?.episodes ?? [];
  const activeEpisodeObj = playingEpisodes.find(
    (ep) => ep.episode_number === displayEpisode
  );

  const browsedSeasonDetails = seasonCache[browsingSeason];
  const episodes = browsedSeasonDetails?.episodes ?? [];

  const embedUrl = getTvEmbedUrl(tvId, playerSeason, playerEpisode);
  const sources = getStreamSources({
    mediaType: "tv",
    tmdbId: tvId,
    season: playerSeason,
    episode: playerEpisode,
  });

  async function handleSeasonBrowse(seasonNumber: number) {
    setBrowsingSeason(seasonNumber);
    await ensureSeasonLoaded(seasonNumber);
  }

  function handleEpisodeSelect(
    episodeNumber: number,
    targetSeason = browsingSeason
  ) {
    setPlayerSeason(targetSeason);
    setPlayerEpisode(episodeNumber);
    setDisplaySeason(targetSeason);
    setDisplayEpisode(episodeNumber);
    setBrowsingSeason(targetSeason);
    syncUrl(targetSeason, episodeNumber);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const currentEpisodeIndex = playingEpisodes.findIndex(
    (ep) => ep.episode_number === displayEpisode
  );
  const hasPrev = currentEpisodeIndex > 0;
  const hasNext =
    currentEpisodeIndex >= 0 &&
    currentEpisodeIndex < playingEpisodes.length - 1;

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

      {/* Quick Episode Navigation + Responsive Season Selector */}
      <div className="nf-glass rounded-[24px] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                Episodes
              </h3>
              {browsingSeason !== displaySeason && (
                <button
                  type="button"
                  onClick={() => setBrowsingSeason(displaySeason)}
                  className="cursor-pointer rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] transition hover:border-[var(--accent)]"
                >
                  Playing S{displaySeason} E{displayEpisode}
                </button>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {browsingSeason === 0 ? "Specials" : `Season ${browsingSeason}`}{" "}
              · {episodes.length} Episodes
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() =>
                hasPrev &&
                handleEpisodeSelect(
                  playingEpisodes[currentEpisodeIndex - 1].episode_number,
                  displaySeason
                )
              }
              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[38px]"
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
                  playingEpisodes[currentEpisodeIndex + 1].episode_number,
                  displaySeason
                )
              }
              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[38px]"
            >
              Next Ep
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile: Minimal Netflix-style "Season X ▾" trigger */}
        {orderedSeasons.length > 1 && (
          <div className="mt-3.5 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileSeasonOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={mobileSeasonOpen}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition active:scale-[0.98]"
            >
              <span>
                {browsingSeason === 0
                  ? "Specials"
                  : `Season ${browsingSeason}`}
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            </button>
          </div>
        )}

        {/* Desktop: Mouse-scrollable & draggable horizontal season slider with arrow buttons */}
        {orderedSeasons.length > 1 && (
          <div className="mt-4 hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollDesktopStrip(-1)}
              disabled={!canScrollLeft}
              aria-label="Scroll seasons left"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30 disabled:hover:border-[var(--border-subtle)] disabled:hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div
              ref={desktopStripRef}
              onScroll={updateDesktopArrowState}
              onMouseDown={handleDesktopMouseDown}
              onMouseMove={handleDesktopMouseMove}
              onMouseUp={stopDesktopDrag}
              onMouseLeave={stopDesktopDrag}
              className="flex flex-1 cursor-grab select-none items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing"
            >
              {orderedSeasons.map((season) => {
                const isActive = season.season_number === browsingSeason;
                return (
                  <button
                    key={season.id}
                    ref={isActive ? activeDesktopPillRef : undefined}
                    type="button"
                    onClick={() => {
                      if (dragStateRef.current.didDrag) {
                        dragStateRef.current.didDrag = false;
                        return;
                      }
                      handleSeasonBrowse(season.season_number);
                    }}
                    className={`flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                      isActive
                        ? "bg-[var(--accent)] text-white shadow-md shadow-[var(--accent-glow)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>
                      {season.season_number === 0
                        ? "Specials"
                        : `Season ${season.season_number}`}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                      }`}
                    >
                      {season.episode_count}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollDesktopStrip(1)}
              disabled={!canScrollRight}
              aria-label="Scroll seasons right"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30 disabled:hover:border-[var(--border-subtle)] disabled:hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Mobile Full-Screen Netflix-Style Season Picker Overlay */}
        {mobileSeasonOpen && orderedSeasons.length > 1 && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select season"
            className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-md sm:hidden"
          >
            <div
              ref={mobileSeasonListRef}
              onClick={() => setMobileSeasonOpen(false)}
              className="flex-1 overflow-y-auto overscroll-contain px-6 pb-28 pt-20"
            >
              <div className="flex min-h-full flex-col items-center justify-center gap-6">
                {orderedSeasons.map((season) => {
                  const isActive = season.season_number === browsingSeason;
                  return (
                    <button
                      key={season.id}
                      ref={isActive ? activeMobileSeasonRef : undefined}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMobileSeasonOpen(false);
                        handleSeasonBrowse(season.season_number);
                      }}
                      className={`cursor-pointer px-6 py-1.5 text-center transition ${
                        isActive
                          ? "text-2xl font-bold tracking-tight text-white"
                          : "text-lg font-medium text-white/55 hover:text-white/90"
                      }`}
                    >
                      {season.season_number === 0
                        ? "Specials"
                        : `Season ${season.season_number}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom fade + centered circular X close button (Netflix mobile style) */}
            <div className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black via-black/85 to-transparent pb-8 pt-10">
              <button
                type="button"
                onClick={() => setMobileSeasonOpen(false)}
                aria-label="Close season selector"
                className="pointer-events-auto flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white text-black shadow-2xl transition active:scale-95"
              >
                <X className="h-6 w-6" strokeWidth={2.2} />
              </button>
            </div>
          </div>
        )}

        {/* Episodes Grid */}
        {loadingSeason ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading Season {browsingSeason} episodes...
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
              const isPlaying =
                browsingSeason === displaySeason &&
                ep.episode_number === displayEpisode;
              const stillUrl = getTmdbImageUrl(ep.still_path, "w500");

              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => handleEpisodeSelect(ep.episode_number)}
                  className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border text-left transition ${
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
