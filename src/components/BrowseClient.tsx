"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Bookmark,
  CalendarClock,
  Clapperboard,
  Flame,
  Loader2,
  Orbit,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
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
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { getMediaDisplayInfo, isMediaUnreleased } from "@/lib/media";
import { STREAMING_PLATFORMS } from "@/lib/platforms";
import type {
  CuratedCollectionData,
  CuratedCollectionId,
  Genre,
  MediaItem,
} from "@/types/tmdb";

type BrowseType = "all" | "movie" | "tv" | "upcoming";

const CURATED_COLLECTION_ICONS: Record<
  CuratedCollectionId,
  typeof Award
> = {
  "devs-choice": Award,
  marvel: Zap,
  dc: Shield,
  "walking-dead": Skull,
  "star-wars": Orbit,
  anime: Clapperboard,
};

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
  curatedCollections?: CuratedCollectionData[];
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
  curatedCollections = [],
  todayIso,
  currentYear,
  initialType = "all",
  initialQuery = "",
}: BrowseClientProps) {
  const router = useRouter();
  const [type, setType] = useState<BrowseType>(initialType);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);
  const [expandedGrid, setExpandedGrid] = useState(false);

  useBodyScrollLock(filtersModalOpen);

  useEffect(() => {
    if (!filtersModalOpen) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector('[role="listbox"]')) {
        setFiltersModalOpen(false);
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [filtersModalOpen]);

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
  const tabCacheRef = useRef<
    Partial<Record<BrowseType, { items: MediaItem[]; totalPages: number }>>
  >(
    initialQuery
      ? {}
      : {
          [initialType]: {
            items: initialItems,
            totalPages: initialTotalPages,
          },
        }
  );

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

    const isDefaultTabView =
      !appliedQuery &&
      !genre &&
      !language &&
      !platform &&
      !year &&
      !minRating &&
      sortBy === "popularity.desc";

    // Instant 0ms switch when returning to a previously loaded tab
    if (isDefaultTabView && tabCacheRef.current[type]) {
      const cached = tabCacheRef.current[type]!;
      setItems(cached.items);
      setPage(1);
      setTotalPages(cached.totalPages);
      setLoading(false);
      setError(null);
      return;
    }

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

        const nextItems = data.results || [];
        const nextTotalPages = data.total_pages || 1;
        if (isDefaultTabView) {
          tabCacheRef.current[type] = {
            items: nextItems,
            totalPages: nextTotalPages,
          };
        }
        setItems(nextItems);
        setPage(1);
        setTotalPages(nextTotalPages);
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

  // Collect up to 5 released featured slides with backdrop images for the swipeable Hero Carousel
  const fallbackSlides = useMemo(
    () =>
      initialItems
        .filter(
          (item) =>
            Boolean(item.backdrop_path) && !isMediaUnreleased(item, todayIso)
        )
        .slice(0, 5),
    [initialItems, todayIso]
  );

  const heroSlides = useMemo(() => {
    const active = items
      .filter(
        (item) =>
          Boolean(item.backdrop_path) && !isMediaUnreleased(item, todayIso)
      )
      .slice(0, 5);
    return active.length > 0 ? active : fallbackSlides;
  }, [items, fallbackSlides, todayIso]);

  const syncUrlType = useCallback(
    (nextType: BrowseType, nextQuery = appliedQuery) => {
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      if (nextType === "all") url.searchParams.delete("type");
      else url.searchParams.set("type", nextType);
      if (nextQuery) url.searchParams.set("query", nextQuery);
      else url.searchParams.delete("query");
      window.history.replaceState({}, "", url.toString());
    },
    [appliedQuery]
  );

  const handleSelectType = useCallback(
    (nextType: BrowseType) => {
      setType(nextType);
      setGenre("");
      setYear("");
      setExpandedGrid(false);
      syncUrlType(nextType, appliedQuery);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("nextflix:type-changed", { detail: nextType })
        );
      }
    },
    [appliedQuery, syncUrlType]
  );

  // Instant 0ms tab switching from MobileBottomNav when already on Home
  useEffect(() => {
    function handleExternalTypeSet(event: Event) {
      const next = (event as CustomEvent<BrowseType>).detail;
      if (next === "all" || next === "movie" || next === "tv") {
        setType(next);
        setAppliedQuery("");
        setGenre("");
        setYear("");
        setExpandedGrid(false);
        syncUrlType(next, "");
        window.dispatchEvent(
          new CustomEvent("nextflix:type-changed", { detail: next })
        );
      }
    }
    window.addEventListener("nextflix:set-type", handleExternalTypeSet);
    return () =>
      window.removeEventListener("nextflix:set-type", handleExternalTypeSet);
  }, [syncUrlType]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onClear: () => void }> = [];
    if (appliedQuery) {
      chips.push({
        id: "query",
        label: `Search: "${appliedQuery}"`,
        onClear: () => {
          setAppliedQuery("");
          syncUrlType(type, "");
        },
      });
    }
    if (type === "upcoming") {
      chips.push({
        id: "upcoming",
        label: "Upcoming",
        onClear: () => handleSelectType("all"),
      });
    }
    if (genre) {
      const label =
        genreSelectOptions.find((o) => o.value === genre)?.label ?? "Genre";
      chips.push({
        id: "genre",
        label,
        onClear: () => setGenre(""),
      });
    }
    if (language) {
      const label =
        languageSelectOptions.find((o) => o.value === language)?.label ??
        language;
      chips.push({
        id: "language",
        label,
        onClear: () => setLanguage(""),
      });
    }
    if (platform) {
      const label =
        platformSelectOptions.find((o) => o.value === platform)?.label ??
        platform;
      chips.push({
        id: "platform",
        label,
        onClear: () => setPlatform(""),
      });
    }
    if (year) {
      chips.push({
        id: "year",
        label: `Year: ${year}`,
        onClear: () => setYear(""),
      });
    }
    if (minRating) {
      chips.push({
        id: "rating",
        label: `${minRating}+ ★`,
        onClear: () => setMinRating(""),
      });
    }
    if (sortBy !== "popularity.desc") {
      const label =
        sortSelectOptions.find((o) => o.value === sortBy)?.label ?? sortBy;
      chips.push({
        id: "sort",
        label,
        onClear: () => setSortBy("popularity.desc"),
      });
    }
    return chips;
  }, [
    appliedQuery,
    type,
    genre,
    language,
    platform,
    year,
    minRating,
    sortBy,
    genreSelectOptions,
    languageSelectOptions,
    platformSelectOptions,
    sortSelectOptions,
    handleSelectType,
    syncUrlType,
  ]);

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

  const scopedCuratedById = useMemo(() => {
    const map = new Map<CuratedCollectionId, CuratedCollectionData>();
    for (const col of curatedCollections) {
      const filteredItems =
        scopedMediaType === "all"
          ? col.items
          : col.items.filter(
              (item) => getMediaDisplayInfo(item).type === scopedMediaType
            );
      map.set(col.id, { ...col, items: filteredItems });
    }
    return map;
  }, [curatedCollections, scopedMediaType]);

  function renderCuratedShelf(collectionId: CuratedCollectionId) {
    const collection = scopedCuratedById.get(collectionId);
    if (!collection || collection.items.length === 0) return null;
    const Icon = CURATED_COLLECTION_ICONS[collectionId];

    return (
      <MediaCarouselRow
        title={collection.title}
        subtitle={collection.subtitle}
        icon={<Icon className="h-5 w-5 shrink-0 text-[var(--accent)]" />}
        items={collection.items}
        todayIso={todayIso}
        keyPrefix={`curated-${collection.id}`}
        highlighted={collection.highlighted}
        badgeText={collection.badge}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar
        activeType={type === "upcoming" ? "all" : type}
        showSearchButton
        onTypeSelect={handleSelectType}
        externalSearchOpen={searchModalOpen}
        onExternalSearchOpenChange={setSearchModalOpen}
        onApplySearchToPage={(queryTerm, searchType) => {
          setType(searchType);
          setAppliedQuery(queryTerm);
          syncUrlType(searchType, queryTerm);
        }}
      />

      <main className="mx-auto max-w-7xl px-4 pt-5 pb-24 sm:px-6 md:pb-12 lg:px-8">
        {/* Swipeable Hero Card Deck on Mobile + Spotlight Carousel on Desktop */}
        <HeroCarousel
          slides={heroSlides}
          todayIso={todayIso}
          browseType={type}
          loading={loading}
          watchlistKeys={watchlistKeys}
        />

        {/* Default Homepage Horizontal Shelves Flow (Hero flows directly into Continue Watching & Top 10) */}
        {showCarouselHome ? (
          <>
            <ContinueWatchingRow items={continueWatching} />

            <TopTenRow
              allItems={topTenAll}
              movieItems={topTenMovies}
              tvItems={topTenTv}
              activeBrowseType={type}
            />

            {/* Minimal Single-Row Explore & Filter Trigger (no heavy box below Hero) */}
            <div className="my-5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectType("upcoming")}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <CalendarClock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Upcoming</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedGrid(true)}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Browse All</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFiltersModalOpen(true)}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  activeFilterCount > 0
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {renderCuratedShelf("devs-choice")}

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

            {renderCuratedShelf("marvel")}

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

            {renderCuratedShelf("dc")}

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

            {renderCuratedShelf("walking-dead")}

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

            {renderCuratedShelf("star-wars")}

            <UpcomingRow
              title={upcomingRowTitle}
              items={scopedUpcomingItems}
              todayIso={todayIso}
              onSeeAll={() => handleSelectType("upcoming")}
            />

            {renderCuratedShelf("anime")}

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
              className="mt-6 mb-4 flex scroll-mt-24 flex-wrap items-center justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                  {mainSectionHeading}
                </h2>
                {expandedGrid && showHomeShelves && (
                  <button
                    type="button"
                    onClick={() => setExpandedGrid(false)}
                    className="min-h-11 cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    Back to Shelves
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {loading ? (
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading...
                  </span>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">
                    {items.length} titles
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setFiltersModalOpen(true)}
                  className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeFilterCount > 0
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {activeFilterChips.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={chip.onClear}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-4 text-xs font-semibold text-[var(--accent-text)] transition hover:opacity-85"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-11 cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  Reset All
                </button>
              </div>
            )}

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
                    className="mt-4 min-h-11 cursor-pointer rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)]"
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

      {/* Lazy-Mounted Filter Drawer / Modal (keeps homepage clean & fast) */}
      {filtersModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter movies and series"
          onClick={() => setFiltersModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[28px] border-t border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:border sm:p-6"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-subtle)] sm:hidden" />

            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  Filters & Sorting
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setFiltersModalOpen(false)}
                aria-label="Close filters"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Category
                </p>
                <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5">
                  {(["all", "movie", "tv", "upcoming"] as const).map(
                    (mediaOption) => (
                      <button
                        key={mediaOption}
                        type="button"
                        onClick={() => handleSelectType(mediaOption)}
                        className={`min-h-11 cursor-pointer truncate rounded-xl px-2 py-1.5 text-xs font-semibold transition sm:text-sm ${
                          type === mediaOption
                            ? "bg-[var(--accent)] text-white shadow-sm"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {mediaOption === "all"
                          ? "All"
                          : mediaOption === "movie"
                          ? "Movies"
                          : mediaOption === "tv"
                          ? "Series"
                          : "Upcoming"}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-2.5 gap-y-3.5 sm:grid-cols-3 sm:gap-x-3">
                <FilterSelect
                  label="Genre"
                  value={genre}
                  options={genreSelectOptions}
                  onChange={setGenre}
                  isActive={Boolean(genre)}
                  mobileColumns={2}
                />
                <FilterSelect
                  label="Language"
                  value={language}
                  options={languageSelectOptions}
                  onChange={setLanguage}
                  isActive={Boolean(language)}
                  mobileColumns={2}
                />
                <FilterSelect
                  label="Studio"
                  value={platform}
                  options={platformSelectOptions}
                  onChange={setPlatform}
                  disabled={Boolean(appliedQuery) || type === "upcoming"}
                  isActive={Boolean(platform)}
                  mobileColumns={2}
                />
                <FilterSelect
                  label="Sort By"
                  value={sortBy}
                  options={sortSelectOptions}
                  onChange={setSortBy}
                  disabled={Boolean(appliedQuery)}
                  isActive={sortBy !== "popularity.desc"}
                  mobileColumns={1}
                />
                <FilterSelect
                  label="Release Year"
                  value={year}
                  options={yearSelectOptions}
                  onChange={setYear}
                  isActive={Boolean(year)}
                  mobileColumns={3}
                />
                <FilterSelect
                  label="Minimum Rating"
                  value={minRating}
                  options={ratingSelectOptions}
                  onChange={setMinRating}
                  isActive={Boolean(minRating)}
                  mobileColumns={1}
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={resetFilters}
                disabled={!hasActiveFilters}
                className="min-h-11 cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setFiltersModalOpen(false)}
                className="min-h-11 flex-1 cursor-pointer rounded-xl bg-[var(--accent)] px-5 text-xs font-bold text-white shadow-[0_8px_20px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] sm:flex-initial sm:text-sm"
              >
                Show Titles
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
