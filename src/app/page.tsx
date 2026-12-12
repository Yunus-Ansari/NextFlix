import { BrowseClient } from "@/components/BrowseClient";
import {
  discoverMedia,
  getGenres,
  getTrending,
  searchMedia,
} from "@/lib/tmdb";
import type { Genre, MediaItem } from "@/types/tmdb";

interface HomePageProps {
  searchParams: Promise<{
    type?: string;
    query?: string;
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedParams = await searchParams;
  const rawType = resolvedParams.type;
  const initialType: "all" | "movie" | "tv" =
    rawType === "movie" || rawType === "tv" ? rawType : "all";
  const initialQuery = (resolvedParams.query || "").trim();
  const currentYear = new Date().getFullYear();

  let initialItems: MediaItem[] = [];
  let initialTotalPages = 1;
  let movieGenres: Genre[] = [];
  let tvGenres: Genre[] = [];

  try {
    const [mediaRes, fetchedMovieGenres, fetchedTvGenres] = await Promise.all([
      initialQuery
        ? searchMedia({ query: initialQuery, type: initialType, page: 1 })
        : initialType === "all"
        ? getTrending("all", "week", 1)
        : discoverMedia({ type: initialType, page: 1 }),
      getGenres("movie"),
      getGenres("tv"),
    ]);

    initialItems = mediaRes.results;
    initialTotalPages = mediaRes.total_pages;
    movieGenres = fetchedMovieGenres;
    tvGenres = fetchedTvGenres;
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
      currentYear={currentYear}
      initialType={initialType}
      initialQuery={initialQuery}
    />
  );
}
