"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bookmark,
  Clock,
  Film,
  History,
  Info,
  Loader2,
  Play,
  RotateCcw,
  Star,
  Trash2,
  Tv,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { SignedOutCard } from "@/components/SignedOutCard";
import { clearBecauseYouWatchedCache } from "@/hooks/useBecauseYouWatched";
import { getTmdbImageUrl } from "@/lib/media";

export interface HistoryEntry {
  id: string;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  progressSeconds?: number;
  durationSeconds?: number;
  isCompleted?: boolean;
  watchedAt: string;
}

export interface WatchlistEntry {
  id: string;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate?: string;
  voteAverage?: number;
  addedAt: string;
}

interface LibraryCardProps {
  title: string;
  mediaType: "movie" | "tv";
  posterPath: string | null;
  playHref: string;
  detailsHref: string;
  playLabel: string;
  isRewatch?: boolean;
  badgeLabel: string;
  subtitle?: string;
  metaRight: React.ReactNode;
  removeLabel: string;
  onRemove: () => void;
}

function LibraryCard({
  title,
  mediaType,
  posterPath,
  playHref,
  detailsHref,
  playLabel,
  isRewatch = false,
  badgeLabel,
  subtitle,
  metaRight,
  removeLabel,
  onRemove,
}: LibraryCardProps) {
  const posterUrl = getTmdbImageUrl(posterPath, "w185");

  return (
    <div className="nf-glass flex items-stretch gap-3.5 rounded-3xl p-3.5 transition duration-300 hover:-translate-y-0.5 hover:border-[var(--accent)]/50 sm:gap-4 sm:p-4">
      <Link
        href={playHref}
        className="relative aspect-[2/3] w-[82px] shrink-0 overflow-hidden rounded-2xl bg-zinc-800 shadow-md sm:w-24"
      >
        <ImageWithFallback
          src={posterUrl}
          alt={title}
          fill
          sizes="(max-width: 640px) 82px, 96px"
          className="object-cover"
          fallback={
            <div className="flex h-full w-full items-center justify-center text-zinc-500">
              {mediaType === "tv" ? (
                <Tv className="h-6 w-6" />
              ) : (
                <Film className="h-6 w-6" />
              )}
            </div>
          }
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[var(--accent-text)]">
              {badgeLabel}
            </span>
            {metaRight}
          </div>

          <Link
            href={playHref}
            className="mt-1.5 block truncate text-sm font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)] sm:text-base"
          >
            {title}
          </Link>

          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
              {subtitle}
            </p>
          )}
        </div>

        <div className="mt-3 grid grid-cols-[1fr_40px_40px] gap-2">
          <Link
            href={playHref}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-bold text-white shadow-[0_6px_18px_-4px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            {isRewatch ? (
              <RotateCcw className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-white" />
            )}
            {playLabel}
          </Link>
          <Link
            href={detailsHref}
            aria-label={`View details for ${title}`}
            title="Details"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--text-primary)] active:scale-95"
          >
            <Info className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={onRemove}
            aria-label={removeLabel}
            title="Remove"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 active:scale-95"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sectionTab: "history" | "watchlist" =
    searchParams.get("tab") === "watchlist" ? "watchlist" : "history";

  const { user, loading: authLoading } = useAuth();
  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);
  const [watchlistItems, setWatchlistItems] = useState<WatchlistEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "movie" | "tv">("all");
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;

    let cancelled = false;

    async function loadData() {
      setLoading(true);
      try {
        const [histRes, wlRes] = await Promise.all([
          fetch("/api/history", { cache: "no-store" }),
          fetch("/api/watchlist", { cache: "no-store" }),
        ]);
        if (histRes.ok && !cancelled) {
          const histData = await histRes.json();
          setHistoryItems(histData.items || []);
        }
        if (wlRes.ok && !cancelled) {
          const wlData = await wlRes.json();
          setWatchlistItems(wlData.items || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const activeItems =
    sectionTab === "watchlist" ? watchlistItems : historyItems;

  const filteredHistory = useMemo(() => {
    if (filter === "all") return historyItems;
    return historyItems.filter((item) => item.mediaType === filter);
  }, [historyItems, filter]);

  const filteredWatchlist = useMemo(() => {
    if (filter === "all") return watchlistItems;
    return watchlistItems.filter((item) => item.mediaType === filter);
  }, [watchlistItems, filter]);

  function switchSectionTab(next: "history" | "watchlist") {
    router.replace(next === "watchlist" ? "/history?tab=watchlist" : "/history");
  }

  async function handleRemoveHistory(id: string) {
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
    await fetch(`/api/history?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    clearBecauseYouWatchedCache();
  }

  async function handleRemoveWatchlist(id: string) {
    setWatchlistItems((prev) => prev.filter((item) => item.id !== id));
    await fetch(`/api/watchlist?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    clearBecauseYouWatchedCache();
    window.dispatchEvent(new CustomEvent("nextflix:watchlist-updated"));
  }

  async function handleClearAll() {
    setClearing(true);
    try {
      const endpoint =
        sectionTab === "watchlist"
          ? "/api/watchlist?clear=all"
          : "/api/history?clear=all";
      const res = await fetch(endpoint, { method: "DELETE" });
      if (res.ok) {
        if (sectionTab === "watchlist") {
          setWatchlistItems([]);
          window.dispatchEvent(new CustomEvent("nextflix:watchlist-updated"));
        } else {
          setHistoryItems([]);
        }
        clearBecauseYouWatchedCache();
      }
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      {authLoading || loading ? (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
          Loading your library...
        </div>
      ) : !user ? (
        <SignedOutCard
          icon="history"
          title="Save Watch History & Watchlist"
          description="Sign in or create a free account so NextFlix saves what you watch and lets you bookmark movies & series for later."
        />
      ) : (
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-12 lg:px-8">
          {/* Header + Clear Action */}
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/20 sm:h-12 sm:w-12">
                {sectionTab === "watchlist" ? (
                  <Bookmark className="h-5 w-5" />
                ) : (
                  <History className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  {sectionTab === "watchlist" ? "My Watchlist" : "Watch History"}
                </h1>
                <p className="truncate text-xs text-[var(--text-muted)] sm:text-sm">
                  {sectionTab === "watchlist"
                    ? "Movies & series you bookmarked to watch later"
                    : "Pick up right where you left off across movies and series"}
                </p>
              </div>
            </div>

            {activeItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                disabled={clearing}
                className="flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-muted)] transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50 sm:h-11 sm:px-4 sm:text-sm"
              >
                {clearing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                <span className="sm:hidden">Clear</span>
                <span className="hidden sm:inline">
                  {sectionTab === "watchlist"
                    ? "Clear Watchlist"
                    : "Clear All History"}
                </span>
              </button>
            )}
          </div>

          {/* Controls Grid: Section Switcher + Media Type Filter */}
          <div className="mb-6 grid grid-cols-1 gap-2.5 md:flex md:items-center md:justify-between md:gap-4">
            <div className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 md:inline-flex md:w-auto">
              <button
                type="button"
                onClick={() => switchSectionTab("history")}
                className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:px-4 sm:text-sm ${
                  sectionTab === "history"
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <History className="h-4 w-4 shrink-0" />
                <span className="truncate">History</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    sectionTab === "history"
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {historyItems.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => switchSectionTab("watchlist")}
                className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:px-4 sm:text-sm ${
                  sectionTab === "watchlist"
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Bookmark className="h-4 w-4 shrink-0" />
                <span className="truncate">Watchlist</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    sectionTab === "watchlist"
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {watchlistItems.length}
                </span>
              </button>
            </div>

            {/* Media Type Filter */}
            <div className="grid w-full grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 md:inline-flex md:w-auto">
              {(["all", "movie", "tv"] as const).map((tab) => {
                const Icon = tab === "movie" ? Film : tab === "tv" ? Tv : null;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                      filter === tab
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)] ring-1 ring-[var(--accent)]/40"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                    {tab === "all"
                      ? "All"
                      : tab === "movie"
                      ? "Movies"
                      : "Series"}
                  </button>
                );
              })}
            </div>
          </div>

          {sectionTab === "history" ? (
            filteredHistory.length === 0 ? (
              <div className="nf-glass rounded-[28px] py-16 text-center">
                <p className="text-base font-bold text-[var(--text-primary)]">
                  No watch history yet
                </p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Start watching a movie or series and it will appear here.
                </p>
                <Link
                  href="/"
                  className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
                >
                  Browse Titles
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredHistory.map((item) => {
                  const season = item.season || 1;
                  const episode = item.episode || 1;
                  const hasDuration =
                    typeof item.durationSeconds === "number" &&
                    item.durationSeconds > 0;
                  const rawProgress =
                    typeof item.progressSeconds === "number" &&
                    item.progressSeconds >= 0
                      ? item.progressSeconds
                      : 0;
                  const isEpisodeFinished =
                    hasDuration && rawProgress / item.durationSeconds! >= 0.92;
                  const isFullyWatched =
                    item.mediaType === "movie"
                      ? Boolean(item.isCompleted) || isEpisodeFinished
                      : Boolean(item.isCompleted);
                  const resumeSec =
                    !isFullyWatched &&
                    !isEpisodeFinished &&
                    hasDuration &&
                    rawProgress >= 10
                      ? Math.floor(rawProgress)
                      : undefined;

                  const baseHref =
                    item.mediaType === "tv"
                      ? isFullyWatched
                        ? `/tv/${item.tmdbId}/watch?s=1&e=1`
                        : `/tv/${item.tmdbId}/watch?s=${season}&e=${episode}`
                      : `/movie/${item.tmdbId}/watch`;
                  const resumeHref = resumeSec
                    ? `${baseHref}${item.mediaType === "tv" ? "&" : "?"}t=${resumeSec}`
                    : baseHref;
                  const detailsHref =
                    item.mediaType === "tv"
                      ? `/tv/${item.tmdbId}?s=${season}&e=${episode}`
                      : `/movie/${item.tmdbId}`;

                  return (
                    <LibraryCard
                      key={item.id}
                      title={item.title}
                      mediaType={item.mediaType}
                      posterPath={item.posterPath}
                      playHref={resumeHref}
                      detailsHref={detailsHref}
                      playLabel={isFullyWatched ? "Watch Again" : "Resume"}
                      isRewatch={isFullyWatched}
                      badgeLabel={
                        isFullyWatched
                          ? item.mediaType === "tv"
                            ? "Completed"
                            : "Watched"
                          : item.mediaType === "tv"
                          ? `S${season} E${episode}`
                          : "Movie"
                      }
                      subtitle={item.episodeTitle}
                      metaRight={
                        <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                          <Clock className="h-3 w-3" />
                          {new Date(item.watchedAt).toLocaleDateString()}
                        </span>
                      }
                      removeLabel={`Remove ${item.title} from history`}
                      onRemove={() => handleRemoveHistory(item.id)}
                    />
                  );
                })}
              </div>
            )
          ) : filteredWatchlist.length === 0 ? (
            <div className="nf-glass rounded-[28px] py-16 text-center">
              <p className="text-base font-bold text-[var(--text-primary)]">
                Your Watchlist is empty
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Tap the + Watchlist button on any movie or series to save it here.
              </p>
              <Link
                href="/"
                className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
              >
                Explore Titles
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredWatchlist.map((item) => {
                const detailsHref =
                  item.mediaType === "tv"
                    ? `/tv/${item.tmdbId}`
                    : `/movie/${item.tmdbId}`;
                const watchHref =
                  item.mediaType === "tv"
                    ? `/tv/${item.tmdbId}/watch`
                    : `/movie/${item.tmdbId}/watch`;

                return (
                  <LibraryCard
                    key={item.id}
                    title={item.title}
                    mediaType={item.mediaType}
                    posterPath={item.posterPath}
                    playHref={watchHref}
                    detailsHref={detailsHref}
                    playLabel="Watch"
                    badgeLabel={item.mediaType === "tv" ? "Series" : "Movie"}
                    metaRight={
                      <>
                        {item.releaseDate && (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {item.releaseDate.slice(0, 4)}
                          </span>
                        )}
                        {item.voteAverage ? (
                          <span className="flex items-center gap-0.5 text-[11px] font-semibold text-amber-400">
                            <Star className="h-3 w-3 fill-amber-400" />
                            {item.voteAverage.toFixed(1)}
                          </span>
                        ) : null}
                      </>
                    }
                    removeLabel={`Remove ${item.title} from watchlist`}
                    onRemove={() => handleRemoveWatchlist(item.id)}
                  />
                );
              })}
            </div>
          )}
        </main>
      )}
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
        </div>
      }
    >
      <LibraryContent />
    </Suspense>
  );
}
