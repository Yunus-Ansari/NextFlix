"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Search,
  SlidersHorizontal,
  X,
  Loader2,
  Sparkles,
  Flame,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { FilterSelect } from "@/components/FilterSelect";
import { HeroCarousel } from "@/components/HeroCarousel";
import { MediaCard } from "@/components/MediaCard";
import { MediaCarouselRow } from "@/components/MediaCarouselRow";
import { TopTenRow } from "@/components/TopTenRow";
import { ContinueWatchingRow } from "@/components/ContinueWatchingRow";
import { BecauseYouWatchedRow } from "@/components/BecauseYouWatchedRow";
import {
  POPULAR_LANGUAGES,
  PopularGenresRow,
  PopularLanguagesRow,
  PopularPlatformsRow,
} from "@/components/ExplorePillsRows";
import { UpcomingRow } from "@/components/UpcomingRow";
import { useBecauseYouWatched } from "@/hooks/useBecauseYouWatched";
import { getMediaDisplayInfo } from "@/lib/media";
import { STREAMING_PLATFORMS } from "@/lib/platforms";
import type { Genre, MediaItem } from "@/types/tmdb";

type BrowseType = "all" | "movie" | "tv" | "upcoming";

interface BrowseClientProps {
  initialItems: MediaItem[];
  initialTotalPages: number;
  movieGenres: Genre[];
  tvGenres: Genre[];
  topTenAll: MediaItem[];
  topTenMovies: MediaItem[];
  topTenTv: MediaItem[];
  upcomingItems: MediaItem[];
  newlyArrivedItems: MediaItem[];
  todayIso: string;
  currentYear: number;
  initialType?: BrowseType;
  initialQuery?: string;
}

export function BrowseClient({
  initialItems,
  initialTotalPages,
  movieGenres,
  tvGenres,
  topTenAll,
  topTenMovies,
  topTenTv,
  upcomingItems,
  newlyArrivedItems,
  todayIso,
  currentYear,
  initialType = "all",
  initialQuery = "",
}: BrowseClientProps) {
  const router = useRouter();
  const [type, setType] = useState<BrowseType>(initialType);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [expandedGrid, setExpandedGrid] = useState(false);

  const [genre, setGenre] = useState("");
  const [language, setLanguage] = useState("");
  const [platform, setPlatform] = useState("");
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
  const resultsHeadingRef = useRef<HTMLDivElement>(null);

  const yearOptions = useMemo(() => {
    if (type === "upcoming") {
      return [
        String(currentYear + 2),
        String(currentYear + 1),
        String(currentYear),
      ];
    }
    return Array.from({ length: 45 }, (_, i) => String(currentYear - i));
  }, [currentYear, type]);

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

  const genreSelectOptions = useMemo(
    () => [
      { value: "", label: "All Genres" },
      ...availableGenres.map((g) => ({ value: String(g.id), label: g.name })),
    ],
    [availableGenres]
  );

  const sortSelectOptions = useMemo(
    () => [
      { value: "popularity.desc", label: "Most Popular" },
      { value: "vote_average.desc", label: "Top Rated" },
      { value: "primary_release_date.desc", label: "Newest Release" },
    ],
    []
  );

  const yearSelectOptions = useMemo(
    () => [
      { value: "", label: "Any Year" },
      ...yearOptions.map((yr) => ({ value: yr, label: yr })),
    ],
    [yearOptions]
  );

  const ratingSelectOptions = useMemo(
    () => [
      { value: "", label: "Any Rating" },
      { value: "6", label: "6.0+ Stars" },
      { value: "7", label: "7.0+ Stars" },
      { value: "8", label: "8.0+ Stars" },
    ],
    []
  );

  const languageSelectOptions = useMemo(
    () => [
      { value: "", label: "All Languages" },
      ...POPULAR_LANGUAGES.map((l) => ({ value: l.code, label: l.label })),
    ],
    []
  );

  const platformSelectOptions = useMemo(
    () => [
      { value: "", label: "All Studios" },
      ...STREAMING_PLATFORMS.map((p) => ({ value: p.id, label: p.label })),
    ],
    []
  );

  // Fetch page 1 whenever filters or an explicitly applied search query change
  useEffect(() => {
    if (
      isFirstRender.current &&
      type === initialType &&
      appliedQuery === initialQuery &&
      !genre &&
      !language &&
      !platform &&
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
        if (language) params.set("language", language);
        if (platform) params.set("platform", platform);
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
    language,
    platform,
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
      if (language) params.set("language", language);
      if (platform) params.set("platform", platform);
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
    setLanguage("");
    setPlatform("");
    setSortBy("popularity.desc");
    setYear("");
    setMinRating("");
    setExpandedGrid(false);
    syncUrlType("all", "");
  }

  const activeFilterCount =
    (genre ? 1 : 0) +
    (language ? 1 : 0) +
    (platform ? 1 : 0) +
    (year ? 1 : 0) +
    (minRating ? 1 : 0) +
    (sortBy !== "popularity.desc" ? 1 : 0);

  const hasActiveFilters = Boolean(
    appliedQuery || type !== "all" || activeFilterCount > 0
  );

  // Collect up to 5 featured slides with backdrop images for the swipeable Hero Carousel
  const fallbackSlides = useMemo(
    () => initialItems.filter((item) => Boolean(item.backdrop_path)).slice(0, 5),
    [initialItems]
  );

  const heroSlides = useMemo(() => {
    const active = items.filter((item) => Boolean(item.backdrop_path)).slice(0, 5);
    return active.length > 0 ? active : fallbackSlides;
  }, [items, fallbackSlides]);

  function syncUrlType(nextType: BrowseType, nextQuery = appliedQuery) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextType === "all") url.searchParams.delete("type");
    else url.searchParams.set("type", nextType);
    if (nextQuery) url.searchParams.set("query", nextQuery);
    else url.searchParams.delete("query");
    window.history.replaceState({}, "", url.toString());
  }

  function handleSelectType(nextType: BrowseType) {
    setType(nextType);
    setGenre("");
    setYear("");
    setExpandedGrid(false);
    syncUrlType(nextType, appliedQuery);
  }

  function scrollToResults() {
    setTimeout(() => {
      resultsHeadingRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
  }

  const showHomeShelves =
    !appliedQuery &&
    !genre &&
    !language &&
    !platform &&
    !year &&
    !minRating &&
    sortBy === "popularity.desc" &&
    type !== "upcoming";

  const showCarouselHome = showHomeShelves && !expandedGrid;

  const mainSectionHeading = appliedQuery
    ? `Search results for "${appliedQuery}"`
    : type === "upcoming"
    ? "Upcoming Movies & Series"
    : type === "movie"
    ? "Explore Movies"
    : type === "tv"
    ? "Explore TV Series"
    : hasActiveFilters
    ? "Filtered Results"
    : "Trending Movies & Series";

  const scopedMediaType: "all" | "movie" | "tv" =
    type === "movie" ? "movie" : type === "tv" ? "tv" : "all";

  const {
    continueWatching,
    watchlist,
    sections: bywSections,
  } = useBecauseYouWatched(showHomeShelves, scopedMediaType);

  const watchlistKeys = useMemo(
    () =>
      new Set(
        watchlist.map(
          (item) => `${getMediaDisplayInfo(item).type}-${item.id}`
        )
      ),
    [watchlist]
  );

  const scopedUpcomingItems = useMemo(() => {
    if (scopedMediaType === "all") return upcomingItems;
    return upcomingItems.filter(
      (item) => getMediaDisplayInfo(item).type === scopedMediaType
    );
  }, [upcomingItems, scopedMediaType]);

  const scopedNewlyArrivedItems = useMemo(() => {
    if (scopedMediaType === "all") return newlyArrivedItems;
    return newlyArrivedItems.filter(
      (item) => getMediaDisplayInfo(item).type === scopedMediaType
    );
  }, [newlyArrivedItems, scopedMediaType]);

  const newlyArrivedTitle =
    scopedMediaType === "movie"
      ? "Newly Arrived Movies"
      : scopedMediaType === "tv"
      ? "Newly Arrived Series"
      : "Newly Arrived";

  const upcomingRowTitle =
    scopedMediaType === "movie"
      ? "Upcoming Movies"
      : scopedMediaType === "tv"
      ? "Upcoming Series"
      : "Upcoming Releases";

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar
        activeType={type === "upcoming" ? "all" : type}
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
        {/* Swipeable Hero Card Deck on Mobile + Spotlight Carousel on Desktop */}
        <HeroCarousel
          slides={heroSlides}
          todayIso={todayIso}
          browseType={type}
          loading={loading}
          watchlistKeys={watchlistKeys}
        />

        {/* Search Trigger + Filter Control Panel (compact on mobile) */}
        <section className="nf-glass relative z-30 mb-6 rounded-[24px] p-3.5 sm:mb-8 sm:rounded-[26px] sm:p-5">
          <div className="flex flex-col gap-2.5 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 items-center gap-2">
              {/* Clicking this opens the YouTube/Google-style Search Modal */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left text-sm text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] sm:min-h-[48px] sm:px-4 sm:py-3"
              >
                <span className="flex min-w-0 items-center gap-2.5 truncate">
                  <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span className="truncate text-xs sm:text-sm">
                    {appliedQuery
                      ? `Searched: "${appliedQuery}"`
                      : "Search movies or series..."}
                  </span>
                </span>
                <kbd className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] sm:inline-block">
                  /
                </kbd>
              </button>

              {/* Mobile Collapsible Filters Toggle */}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                aria-label="Toggle filters"
                className={`flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition sm:hidden ${
                  mobileFiltersOpen || activeFilterCount > 0
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {/* Single-Row Compact Type Toggle Buttons */}
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 sm:flex sm:items-center sm:gap-1.5 sm:p-1.5">
              {(["all", "movie", "tv", "upcoming"] as const).map(
                (mediaOption) => (
                  <button
                    key={mediaOption}
                    type="button"
                    onClick={() => handleSelectType(mediaOption)}
                    className={`min-h-[38px] cursor-pointer truncate rounded-xl px-2 py-2 text-xs font-semibold transition sm:min-h-[44px] sm:flex-initial sm:px-4 sm:py-2.5 sm:text-sm ${
                      type === mediaOption
                        ? "bg-[var(--accent)] text-white shadow-[0_6px_18px_-6px_var(--accent-glow)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {mediaOption === "all" ? (
                      "All"
                    ) : mediaOption === "movie" ? (
                      "Movies"
                    ) : mediaOption === "tv" ? (
                      <>
                        <span className="sm:hidden">Series</span>
                        <span className="hidden sm:inline">TV Series</span>
                      </>
                    ) : (
                      "Upcoming"
                    )}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Filter Dropdowns (collapsed by default on mobile; always visible on sm+) */}
          <div
            className={`mt-3.5 grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-3.5 sm:mt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:pt-4 ${
              mobileFiltersOpen ? "grid" : "hidden sm:flex"
            }`}
          >
            <div className="col-span-2 flex items-center justify-between sm:col-span-1 sm:w-auto">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                Filters
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex cursor-pointer items-center gap-1 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)] transition hover:opacity-90 sm:hidden"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>

            {/* Custom Genre Filter */}
            <FilterSelect
              label="Genre"
              value={genre}
              options={genreSelectOptions}
              onChange={setGenre}
              isActive={Boolean(genre)}
              mobileColumns={2}
            />

            {/* Custom Language Filter */}
            <FilterSelect
              label="Language"
              value={language}
              options={languageSelectOptions}
              onChange={setLanguage}
              isActive={Boolean(language)}
              mobileColumns={2}
            />

            {/* Custom Streaming Studio Filter */}
            <FilterSelect
              label="Studio"
              value={platform}
              options={platformSelectOptions}
              onChange={setPlatform}
              disabled={Boolean(appliedQuery) || type === "upcoming"}
              isActive={Boolean(platform)}
              mobileColumns={2}
            />

            {/* Custom Sort Filter */}
            <FilterSelect
              label="Sort By"
              value={sortBy}
              options={sortSelectOptions}
              onChange={setSortBy}
              disabled={Boolean(appliedQuery)}
              isActive={sortBy !== "popularity.desc"}
              mobileColumns={1}
            />

            {/* Custom Year Filter */}
            <FilterSelect
              label="Release Year"
              value={year}
              options={yearSelectOptions}
              onChange={setYear}
              isActive={Boolean(year)}
              mobileColumns={3}
            />

            {/* Custom Minimum Rating Filter */}
            <FilterSelect
              label="Minimum Rating"
              value={minRating}
              options={ratingSelectOptions}
              onChange={setMinRating}
              isActive={Boolean(minRating)}
              mobileColumns={1}
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="hidden min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-text)] transition hover:opacity-90 sm:ml-auto sm:flex"
              >
                <X className="h-4 w-4" />
                Reset
              </button>
            )}
          </div>
        </section>

        {/* Default Homepage Horizontal Shelves Flow (Scattered Categories + Media Shelves) */}
        {showCarouselHome ? (
          <>
            <ContinueWatchingRow items={continueWatching} />

            <TopTenRow
              allItems={topTenAll}
              movieItems={topTenMovies}
              tvItems={topTenTv}
              activeBrowseType={type}
            />

            <PopularLanguagesRow
              selectedLanguage={language}
              onSelectLanguage={(code) => {
                setLanguage(code);
                if (code) scrollToResults();
              }}
            />

            <BecauseYouWatchedRow
              section={bywSections[0]}
              todayIso={todayIso}
            />

            <MediaCarouselRow
              title={mainSectionHeading}
              icon={<Sparkles className="h-5 w-5 shrink-0 text-[var(--accent)]" />}
              items={items}
              todayIso={todayIso}
              keyPrefix="trending"
              actionLabel="View All Titles"
              mobileActionLabel="View All"
              onAction={() => setExpandedGrid(true)}
            />

            <PopularPlatformsRow
              selectedPlatform={platform}
              onSelectPlatform={(platformId) => {
                setPlatform(platformId);
                if (platformId) scrollToResults();
              }}
            />

            <MediaCarouselRow
              title={newlyArrivedTitle}
              subtitle="Fresh releases from the last 45 days"
              icon={<Flame className="h-5 w-5 shrink-0 text-[var(--accent)]" />}
              items={scopedNewlyArrivedItems}
              todayIso={todayIso}
              keyPrefix="newly-arrived"
            />

            <MediaCarouselRow
              title="My Watchlist"
              icon={
                <Bookmark className="h-5 w-5 shrink-0 text-[var(--accent)]" />
              }
              items={watchlist}
              todayIso={todayIso}
              keyPrefix="watchlist"
              actionLabel="Manage List"
              mobileActionLabel="View All"
              onAction={() => router.push("/history?tab=watchlist")}
            />

            <PopularGenresRow
              genres={availableGenres}
              selectedGenre={genre}
              onSelectGenre={(idStr) => {
                setGenre(idStr);
                if (idStr) scrollToResults();
              }}
            />

            <BecauseYouWatchedRow
              section={bywSections[1]}
              todayIso={todayIso}
            />

            <UpcomingRow
              title={upcomingRowTitle}
              items={scopedUpcomingItems}
              todayIso={todayIso}
              onSeeAll={() => handleSelectType("upcoming")}
            />

            <BecauseYouWatchedRow
              section={bywSections[2]}
              todayIso={todayIso}
            />
          </>
        ) : (
          <>
            {/* Expanded / Filtered Multi-Column Catalog Grid */}
            <div
              ref={resultsHeadingRef}
              className="mb-5 flex scroll-mt-24 flex-wrap items-center justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                  {mainSectionHeading}
                </h2>
                {expandedGrid && showHomeShelves && (
                  <button
                    type="button"
                    onClick={() => setExpandedGrid(false)}
                    className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    Back to Shelves
                  </button>
                )}
              </div>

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

            {error && (
              <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
                {error}
              </div>
            )}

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
                      todayIso={todayIso}
                    />
                  ))}
                </div>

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
          </>
        )}
      </main>
    </div>
  );
}
