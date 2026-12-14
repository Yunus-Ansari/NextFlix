import { BrowseClient } from "@/components/BrowseClient";
import { getTodayIsoDate, isMediaUnreleased } from "@/lib/media";
import {
  discoverMedia,
  getCuratedCollections,
  getGenres,
  getNewlyArrived,
  getTopTen,
  getTrending,
  getUpcomingMedia,
  searchMedia,
} from "@/lib/tmdb";
import type { CuratedCollectionData, Genre, MediaItem } from "@/types/tmdb";

export const revalidate = 1800;

interface HomePageProps {
  searchParams: Promise<{
    type?: string;
    query?: string;
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedParams = await searchParams;
  const rawType = resolvedParams.type;
  const initialType: "all" | "movie" | "tv" | "upcoming" =
    rawType === "movie" || rawType === "tv" || rawType === "upcoming"
      ? rawType
      : "all";
  const initialQuery = (resolvedParams.query || "").trim();
  const currentYear = new Date().getFullYear();
  const todayIso = getTodayIsoDate();

  let initialItems: MediaItem[] = [];
  let initialTotalPages = 1;
  let movieGenres: Genre[] = [];
  let tvGenres: Genre[] = [];
  let topTenAll: MediaItem[] = [];
  let topTenMovies: MediaItem[] = [];
  let topTenTv: MediaItem[] = [];
  let upcomingItems: MediaItem[] = [];
  let newlyArrivedItems: MediaItem[] = [];
  let curatedCollections: CuratedCollectionData[] = [];

  try {
    const [
      mediaRes,
      fetchedMovieGenres,
      fetchedTvGenres,
      fetchedTopAll,
      fetchedTopMovies,
      fetchedTopTv,
      fetchedUpcoming,
      fetchedNewlyArrived,
      fetchedCuratedCollections,
    ] = await Promise.all([
      initialQuery
        ? searchMedia({
            query: initialQuery,
            type: initialType === "upcoming" ? "all" : initialType,
            page: 1,
          })
        : initialType === "upcoming"
        ? getUpcomingMedia(1)
        : initialType === "all"
        ? getTrending("all", "week", 1)
        : discoverMedia({ type: initialType, page: 1, onlyReleased: true }),
      getGenres("movie"),
      getGenres("tv"),
      getTopTen("all"),
      getTopTen("movie"),
      getTopTen("tv"),
      getUpcomingMedia(1),
      getNewlyArrived(
        initialType === "movie" || initialType === "tv" ? initialType : "all"
      ),
      getCuratedCollections(),
    ]);

    initialItems =
      !initialQuery && initialType === "all"
        ? mediaRes.results.filter((item) => !isMediaUnreleased(item, todayIso))
        : mediaRes.results;
    initialTotalPages = mediaRes.total_pages;
    movieGenres = fetchedMovieGenres;
    tvGenres = fetchedTvGenres;
    topTenAll = fetchedTopAll;
    topTenMovies = fetchedTopMovies;
    topTenTv = fetchedTopTv;
    upcomingItems = fetchedUpcoming.results;
    newlyArrivedItems = fetchedNewlyArrived;
    curatedCollections = fetchedCuratedCollections;
  } catch (error) {
    console.error("Failed to load initial TMDB data:", error);
  }

  return (
    <BrowseClient
      key={`${initialType}-${initialQuery}`}
      initialItems={initialItems}
      initialTotalPages={initialTotalPages}
      movieGenres={movieGenres}
      tvGenres={tvGenres}
      topTenAll={topTenAll}
      topTenMovies={topTenMovies}
      topTenTv={topTenTv}
      upcomingItems={upcomingItems}
      newlyArrivedItems={newlyArrivedItems}
      curatedCollections={curatedCollections}
      todayIso={todayIso}
      currentYear={currentYear}
      initialType={initialType}
      initialQuery={initialQuery}
    />
  );
}
