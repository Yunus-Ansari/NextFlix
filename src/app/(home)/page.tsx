import { BrowseClient } from "@/components/BrowseClient";
import { getTodayIsoDate } from "@/lib/media";
import {
  discoverMedia,
  filterVerifiedReleased,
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

/** Keeps one failed TMDB request from emptying the whole page. */
async function loadOr<T>(name: string, request: Promise<T>, fallback: T): Promise<T> {
  try {
    return await request;
  } catch (error) {
    console.error(`Failed to load ${name} from TMDB:`, error);
    return fallback;
  }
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

  const noPage = { results: [] as MediaItem[], total_pages: 1 };

  const [
    mediaRes,
    movieGenres,
    tvGenres,
    topTenAll,
    topTenMovies,
    topTenTv,
    upcoming,
    newlyArrivedItems,
    curatedCollections,
  ] = await Promise.all([
    loadOr<{ results: MediaItem[]; total_pages: number }>(
      "titles",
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
      noPage
    ),
    loadOr<Genre[]>("movie genres", getGenres("movie"), []),
    loadOr<Genre[]>("series genres", getGenres("tv"), []),
    loadOr<MediaItem[]>("top 10", getTopTen("all"), []),
    loadOr<MediaItem[]>("top 10 movies", getTopTen("movie"), []),
    loadOr<MediaItem[]>("top 10 series", getTopTen("tv"), []),
    loadOr<{ results: MediaItem[] }>("upcoming", getUpcomingMedia(1), noPage),
    loadOr<MediaItem[]>(
      "new arrivals",
      getNewlyArrived(
        initialType === "movie" || initialType === "tv" ? initialType : "all"
      ),
      []
    ),
    loadOr<CuratedCollectionData[]>("collections", getCuratedCollections(), []),
  ]);

  const initialItems =
    !initialQuery && initialType === "all"
      ? await loadOr(
          "release dates",
          filterVerifiedReleased(mediaRes.results, todayIso),
          mediaRes.results
        )
      : mediaRes.results;

  return (
    <BrowseClient
      key={`${initialType}-${initialQuery}`}
      initialItems={initialItems}
      initialTotalPages={mediaRes.total_pages}
      movieGenres={movieGenres}
      tvGenres={tvGenres}
      topTenAll={topTenAll}
      topTenMovies={topTenMovies}
      topTenTv={topTenTv}
      upcomingItems={upcoming.results}
      newlyArrivedItems={newlyArrivedItems}
      curatedCollections={curatedCollections}
      todayIso={todayIso}
      currentYear={currentYear}
      initialType={initialType}
      initialQuery={initialQuery}
    />
  );
}
