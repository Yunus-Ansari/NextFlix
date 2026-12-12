"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  X,
  Play,
  Star,
  Info,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { MediaCard } from "@/components/MediaCard";
import { getMediaDisplayInfo, getTmdbImageUrl } from "@/lib/media";
import type { Genre, MediaItem } from "@/types/tmdb";

interface BrowseClientProps {
  initialItems: MediaItem[];
  initialTotalPages: number;
  movieGenres: Genre[];
  tvGenres: Genre[];
  currentYear: number;
  initialType?: "all" | "movie" | "tv";
  initialQuery?: string;
}

export function BrowseClient({
  initialItems,
  initialTotalPages,
  movieGenres,
  tvGenres,
  currentYear,
  initialType = "all",
  initialQuery = "",
}: BrowseClientProps) {
  const [type, setType] = useState<"all" | "movie" | "tv">(initialType);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  const [genre, setGenre] = useState("");
  const [sortBy, setSortBy] = useState("popularity.desc");
  const [year, setYear] = useState("");
  const [minRating, setMinRating] = useState("");

  const [items, setItems] = useState<MediaItem[]>(initialItems);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFirstRender = useRef(true);

  const yearOptions = useMemo(
    () => Array.from({ length: 45 }, (_, i) => String(currentYear - i)),
    [currentYear]
  );

  // Pick genre options based on selected media type
  const availableGenres = useMemo(() => {
    if (type === "movie") return movieGenres;
    if (type === "tv") return tvGenres;
    const merged = new Map<number, Genre>();
    for (const g of [...movieGenres, ...tvGenres]) {
      if (!merged.has(g.id)) merged.set(g.id, g);
    }
    return Array.from(merged.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [type, movieGenres, tvGenres]);

  // Fetch page 1 whenever filters or an explicitly applied search query change
  useEffect(() => {
    if (
      isFirstRender.current &&
      type === initialType &&
      appliedQuery === initialQuery &&
      !genre &&
      !year &&
      !minRating &&
      sortBy === "popularity.desc"
    ) {
      isFirstRender.current = false;
      return;
    }
    isFirstRender.current = false;

    const controller = new AbortController();

    async function loadFilteredResults() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          type,
          sortBy,
          page: "1",
        });
        if (appliedQuery) params.set("query", appliedQuery);
        if (genre) params.set("genre", genre);
        if (year) params.set("year", year);
        if (minRating) params.set("minRating", minRating);

        const res = await fetch(`/api/tmdb/discover?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to fetch results");
        }

        setItems(data.results || []);
        setPage(1);
        setTotalPages(data.total_pages || 1);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(
            err instanceof Error ? err.message : "Could not load titles"
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadFilteredResults();
    return () => controller.abort();
  }, [
    type,
    appliedQuery,
    genre,
    sortBy,
    year,
    minRating,
    initialType,
    initialQuery,
  ]);

  async function handleLoadMore() {
    if (loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        type,
        sortBy,
        page: String(nextPage),
      });
      if (appliedQuery) params.set("query", appliedQuery);
      if (genre) params.set("genre", genre);
      if (year) params.set("year", year);
      if (minRating) params.set("minRating", minRating);

      const res = await fetch(`/api/tmdb/discover?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load more");

      setItems((prev) => {
        const seen = new Set(prev.map((i) => `${i.media_type}-${i.id}`));
        const fresh = (data.results || []).filter(
          (i: MediaItem) => !seen.has(`${i.media_type}-${i.id}`)
        );
        return [...prev, ...fresh];
      });
      setPage(nextPage);
      setTotalPages(data.total_pages || totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load more");
    } finally {
      setLoadingMore(false);
    }
  }

  function resetFilters() {
    setType("all");
    setAppliedQuery("");
    setGenre("");
    setSortBy("popularity.desc");
    setYear("");
    setMinRating("");
    syncUrlType("all", "");
  }

  const hasActiveFilters = Boolean(
    appliedQuery ||
      type !== "all" ||
      genre ||
      year ||
      minRating ||
      sortBy !== "popularity.desc"
  );

  // Pick featured hero item from current items (falling back to initial hero)
  // so switching Discover / Movies / Series or filters NEVER removes the hero or jumps the page.
  const fallbackHero = useMemo(
    () => initialItems.find((item) => Boolean(item.backdrop_path)) || null,
    [initialItems]
  );

  const heroItem = useMemo(
    () => items.find((item) => Boolean(item.backdrop_path)) || fallbackHero,
    [items, fallbackHero]
  );

  const heroInfo = heroItem ? getMediaDisplayInfo(heroItem) : null;
  const heroBackdrop = heroItem
    ? getTmdbImageUrl(heroItem.backdrop_path, "w1280")
    : null;

  function syncUrlType(nextType: "all" | "movie" | "tv", nextQuery = appliedQuery) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextType === "all") url.searchParams.delete("type");
    else url.searchParams.set("type", nextType);
    if (nextQuery) url.searchParams.set("query", nextQuery);
    else url.searchParams.delete("query");
    window.history.replaceState({}, "", url.toString());
  }

  function handleSelectType(nextType: "all" | "movie" | "tv") {
    setType(nextType);
    setGenre("");
    syncUrlType(nextType, appliedQuery);
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar
        activeType={type}
        showSearchButton={false}
        onTypeSelect={handleSelectType}
        externalSearchOpen={searchModalOpen}
        onExternalSearchOpenChange={setSearchModalOpen}
        onApplySearchToPage={(queryTerm, searchType) => {
          setType(searchType);
          setAppliedQuery(queryTerm);
          syncUrlType(searchType, queryTerm);
        }}
      />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        {/* Featured Hero Banner (persistent height so switching tabs/filters never jumps the page) */}
        {heroItem && heroInfo && heroBackdrop && (
          <section className="relative mb-6 overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-zinc-900 sm:mb-8">
            <div className="relative h-[270px] w-full sm:h-[380px] md:h-[420px]">
              <Image
                src={heroBackdrop}
                alt={heroInfo.title}
                fill
                priority
                sizes="100vw"
                className={`object-cover object-center transition duration-500 ${
                  loading ? "opacity-50 scale-[1.01]" : "opacity-100"
                }`}
              />
              {/* Dark overlay so hero white text always stays readable in any theme */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/70 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-black/20" />

              {loading && (
                <div className="absolute top-4 right-4 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                  Updating...
                </div>
              )}

              <div className="relative z-10 flex h-full max-w-2xl flex-col justify-end p-5 sm:p-10">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold sm:mb-3 sm:gap-2.5 sm:text-xs">
                  <span className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-white">
                    <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    {type === "movie"
                      ? "Featured Movie"
                      : type === "tv"
                      ? "Featured Series"
                      : "Trending Now"}
                  </span>
                  <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-zinc-200 backdrop-blur-md">
                    {heroInfo.type === "tv" ? "TV Series" : "Movie"} ·{" "}
                    {heroInfo.year}
                  </span>
                  <span className="flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-amber-400 backdrop-blur-md">
                    <Star className="h-3 w-3 fill-amber-400 sm:h-3.5 sm:w-3.5" />
                    {heroItem.vote_average.toFixed(1)}
                  </span>
                </div>

                <h1 className="line-clamp-1 text-2xl font-extrabold tracking-tight text-white sm:line-clamp-2 sm:text-4xl lg:text-5xl">
                  {heroInfo.title}
                </h1>

                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-200 sm:mt-3 sm:line-clamp-3 sm:text-base">
                  {heroItem.overview}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3">
                  <Link
                    href={
                      heroInfo.type === "tv"
                        ? `/tv/${heroItem.id}`
                        : `/movie/${heroItem.id}`
                    }
                    className="flex min-h-[42px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_28px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] sm:min-h-[46px] sm:px-5 sm:py-3 sm:text-sm"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Watch Now
                  </Link>
                  <Link
                    href={
                      heroInfo.type === "tv"
                        ? `/tv/${heroItem.id}`
                        : `/movie/${heroItem.id}`
                    }
                    className="flex min-h-[42px] items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20 sm:min-h-[46px] sm:px-5 sm:py-3 sm:text-sm"
                  >
                    <Info className="h-4 w-4" />
                    Details
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Search Trigger + Filter Control Panel */}
        <section className="nf-glass mb-8 rounded-[26px] p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Clicking this opens the YouTube/Google-style Search Modal */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-left text-sm text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span className="truncate">
                  {appliedQuery
                    ? `Searched: "${appliedQuery}" — click to search again`
                    : "Search any movie or TV series..."}
                </span>
              </span>
              <kbd className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] sm:inline-block">
                /
              </kbd>
            </button>

            {/* Type Toggle Buttons */}
            <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5">
              {(["all", "movie", "tv"] as const).map((mediaOption) => (
                <button
                  key={mediaOption}
                  type="button"
                  onClick={() => handleSelectType(mediaOption)}
                  className={`min-h-[44px] flex-1 cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-initial ${
                    type === mediaOption
                      ? "bg-[var(--accent)] text-white shadow-[0_6px_18px_-6px_var(--accent-glow)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {mediaOption === "all"
                    ? "All"
                    : mediaOption === "movie"
                    ? "Movies"
                    : "TV Series"}
                </button>
              ))}
            </div>
          </div>

          {/* Filter Dropdowns */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <span className="col-span-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] sm:col-span-1">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
              Filters
            </span>

            {/* Genre Select */}
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              aria-label="Filter by genre"
              className="min-h-[44px] w-full cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] sm:w-auto"
            >
              <option value="">All Genres</option>
              {availableGenres.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            {/* Sort Select */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              disabled={Boolean(appliedQuery)}
              aria-label="Sort results"
              className="min-h-[44px] w-full cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <option value="popularity.desc">Most Popular</option>
              <option value="vote_average.desc">Top Rated</option>
              <option value="primary_release_date.desc">Newest Release</option>
            </select>

            {/* Year Select */}
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              aria-label="Filter by release year"
              className="min-h-[44px] w-full cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] sm:w-auto"
            >
              <option value="">Any Year</option>
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            {/* Minimum Rating Select */}
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              aria-label="Filter by minimum rating"
              className="min-h-[44px] w-full cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] sm:w-auto"
            >
              <option value="">Any Rating</option>
              <option value="6">6.0+ Stars</option>
              <option value="7">7.0+ Stars</option>
              <option value="8">8.0+ Stars</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-text)] transition hover:opacity-90 sm:col-span-1 sm:ml-auto"
              >
                <X className="h-4 w-4" />
                Reset
              </button>
            )}
          </div>
        </section>

        {/* Section Heading */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            {appliedQuery
              ? `Search results for "${appliedQuery}"`
              : type === "movie"
              ? "Explore Movies"
              : type === "tv"
              ? "Explore TV Series"
              : hasActiveFilters
              ? "Filtered Results"
              : "Trending Movies & Series"}
          </h2>
          {loading ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading titles...
            </span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              Showing {items.length} titles
            </span>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
            {error}
          </div>
        )}

        {/* Results Grid or Skeletons */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[2/3] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 text-center">
            <p className="text-base font-semibold text-[var(--text-primary)]">
              No movies or series matched your search.
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Try clearing some filters or searching with a different keyword.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 cursor-pointer rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {items.map((item) => (
                <MediaCard
                  key={`${item.media_type ?? "media"}-${item.id}`}
                  item={item}
                />
              ))}
            </div>

            {/* Pagination / Load More */}
            {page < totalPages && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:opacity-50 sm:w-auto"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading more...
                    </>
                  ) : (
                    "Load More Titles"
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
