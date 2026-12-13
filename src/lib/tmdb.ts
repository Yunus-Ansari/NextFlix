// Server-only TMDB API client.
// Never import this file in Client Components ("use client"), because it reads
// process.env.TMDB_READ_ACCESS_TOKEN which must stay on the server.

import { getTodayIsoDate, isMediaUnreleased } from "@/lib/media";
import type {
  Genre,
  MediaItem,
  MediaType,
  MovieDetails,
  PagedResponse,
  SeasonDetails,
  TvDetails,
} from "@/types/tmdb";

const TMDB_API_BASE = "https://api.themoviedb.org/3";

function getTmdbAuthHeaders(): HeadersInit {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error(
      "TMDB_READ_ACCESS_TOKEN is missing in .env. Please add your TMDB API Read Access Token."
    );
  }
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
}

/**
 * Low-level helper to call any TMDB v3 endpoint.
 * Caches responses for 1 hour (3600s) by default to keep navigation fast.
 */
async function tmdbFetch<T>(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined> = {},
  revalidateSeconds = 3600
): Promise<T> {
  const url = new URL(`${TMDB_API_BASE}${endpoint}`);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  // Fallback support in case a user removes the Read Access Token and only sets TMDB_API_KEY
  if (!process.env.TMDB_READ_ACCESS_TOKEN && process.env.TMDB_API_KEY) {
    url.searchParams.set("api_key", process.env.TMDB_API_KEY);
  }

  const response = await fetch(url.toString(), {
    headers: process.env.TMDB_READ_ACCESS_TOKEN
      ? getTmdbAuthHeaders()
      : { Accept: "application/json" },
    next: { revalidate: revalidateSeconds },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`TMDB API error (${response.status}): ${body}`);
  }

  return response.json() as Promise<T>;
}

/**
 * Fetches trending movies, TV shows, or both ("all").
 */
export async function getTrending(
  mediaType: "all" | MediaType = "all",
  timeWindow: "day" | "week" = "week",
  page = 1
): Promise<PagedResponse<MediaItem>> {
  const data = await tmdbFetch<PagedResponse<MediaItem>>(
    `/trending/${mediaType}/${timeWindow}`,
    { page }
  );

  // Filter out people results when mediaType === "all"
  return {
    ...data,
    results: data.results.filter(
      (item) => item.media_type !== "person" && (item.poster_path || item.backdrop_path)
    ),
  };
}

/**
 * Fetches official TMDB genre list for movies or TV series.
 */
export async function getGenres(type: MediaType): Promise<Genre[]> {
  const data = await tmdbFetch<{ genres: Genre[] }>(`/genre/${type}/list`, {
    language: "en-US",
  });
  return data.genres;
}

export interface DiscoverParams {
  type: MediaType;
  genre?: string;
  language?: string;
  providerIds?: string;
  watchRegion?: string;
  sortBy?: string;
  year?: string;
  minRating?: string;
  page?: number;
  onlyReleased?: boolean;
}

/**
 * Uses TMDB /discover/{movie|tv} to filter by genre, original language, watch provider, release year, rating, and sort order.
 */
export async function discoverMedia({
  type,
  genre,
  language,
  providerIds,
  watchRegion,
  sortBy = "popularity.desc",
  year,
  minRating,
  page = 1,
  onlyReleased = true,
}: DiscoverParams): Promise<PagedResponse<MediaItem>> {
  const todayIso = getTodayIsoDate();
  const params: Record<string, string | number | undefined> = {
    language: "en-US",
    include_adult: "false",
    sort_by: sortBy,
    with_genres: genre,
    with_original_language: language,
    with_watch_providers: providerIds,
    watch_region: providerIds ? watchRegion || "US" : undefined,
    "vote_average.gte": minRating,
    // Require a reasonable number of votes when sorting by rating so obscure 1-vote titles don't dominate
    "vote_count.gte": sortBy.includes("vote_average") ? 200 : 20,
    page,
  };

  if (onlyReleased) {
    if (type === "movie") {
      params["primary_release_date.lte"] = todayIso;
    } else {
      params["first_air_date.lte"] = todayIso;
    }
  }

  if (year) {
    if (type === "movie") {
      params.primary_release_year = year;
    } else {
      params.first_air_date_year = year;
    }
  }

  const data = await tmdbFetch<PagedResponse<MediaItem>>(
    `/discover/${type}`,
    params
  );

  const normalized = data.results.map((item) => ({
    ...item,
    media_type: type,
  }));

  return {
    ...data,
    results: onlyReleased
      ? normalized.filter((item) => !isMediaUnreleased(item, todayIso))
      : normalized,
  };
}

/**
 * Fetches Daily Top 10 released trending titles ("all", "movie", or "tv").
 */
export async function getTopTen(
  mediaType: "all" | MediaType = "all"
): Promise<MediaItem[]> {
  const todayIso = getTodayIsoDate();
  const page1 = await getTrending(mediaType, "day", 1);
  let released = page1.results
    .filter((item) => Boolean(item.poster_path) && !isMediaUnreleased(item, todayIso))
    .map((item) => ({
      ...item,
      media_type: item.media_type ?? (mediaType === "all" ? undefined : mediaType),
    }));

  if (released.length < 10 && page1.total_pages > 1) {
    const page2 = await getTrending(mediaType, "day", 2);
    const seen = new Set(released.map((i) => `${i.media_type}-${i.id}`));
    const extra = page2.results
      .filter(
        (item) =>
          Boolean(item.poster_path) &&
          !isMediaUnreleased(item, todayIso) &&
          !seen.has(`${item.media_type ?? mediaType}-${item.id}`)
      )
      .map((item) => ({
        ...item,
        media_type: item.media_type ?? (mediaType === "all" ? undefined : mediaType),
      }));
    released = [...released, ...extra];
  }

  return released.slice(0, 10);
}

function getTomorrowIsoDate(todayIso: string): string {
  const dt = new Date(`${todayIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Fetches upcoming (not yet released) movies & TV series strictly filtered
 * so titles automatically leave this list on their release date.
 */
export async function getUpcomingMedia(
  page = 1,
  genre?: string,
  sortBy = "popularity.desc",
  language?: string
): Promise<PagedResponse<MediaItem>> {
  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTomorrowIsoDate(todayIso);

  const movieSort =
    sortBy === "first_air_date.desc" ? "primary_release_date.desc" : sortBy;
  const tvSort =
    sortBy === "primary_release_date.desc" ? "first_air_date.desc" : sortBy;

  const [moviesRes, tvRes, trendingWeekRes] = await Promise.all([
    tmdbFetch<PagedResponse<MediaItem>>("/discover/movie", {
      language: "en-US",
      include_adult: "false",
      sort_by: movieSort,
      "primary_release_date.gte": tomorrowIso,
      with_genres: genre,
      with_original_language: language,
      page,
    }),
    tmdbFetch<PagedResponse<MediaItem>>("/discover/tv", {
      language: "en-US",
      include_adult: "false",
      sort_by: tvSort,
      "first_air_date.gte": tomorrowIso,
      with_genres: genre,
      with_original_language: language,
      page,
    }),
    page === 1 && !genre && !language
      ? getTrending("all", "week", 1)
      : Promise.resolve({ page: 1, results: [], total_pages: 1, total_results: 0 }),
  ]);

  const combined: MediaItem[] = [];
  const seen = new Set<string>();

  const candidates = [
    ...trendingWeekRes.results,
    ...moviesRes.results.map((item) => ({ ...item, media_type: "movie" as const })),
    ...tvRes.results.map((item) => ({ ...item, media_type: "tv" as const })),
  ];

  for (const item of candidates) {
    if (
      item.media_type === "person" ||
      !item.poster_path ||
      !isMediaUnreleased(item, todayIso)
    ) {
      continue;
    }
    const mediaType =
      item.media_type ?? (item.title ? "movie" : "tv");
    const key = `${mediaType}-${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({ ...item, media_type: mediaType });
  }

  combined.sort((a, b) => {
    if (sortBy === "primary_release_date.desc") {
      const dateA = a.release_date || a.first_air_date || "9999";
      const dateB = b.release_date || b.first_air_date || "9999";
      return dateA.localeCompare(dateB); // Soonest upcoming first
    }
    return b.popularity - a.popularity;
  });

  return {
    page,
    results: combined,
    total_pages: Math.max(moviesRes.total_pages, tvRes.total_pages),
    total_results: combined.length,
  };
}

function getPastIsoDate(todayIso: string, daysAgo: number): string {
  const dt = new Date(`${todayIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - daysAgo);
  return dt.toISOString().slice(0, 10);
}

/**
 * Fetches popular movies & TV series released within the last 45 days.
 */
export async function getNewlyArrived(
  mediaType: "all" | MediaType = "all"
): Promise<MediaItem[]> {
  const todayIso = getTodayIsoDate();
  const cutoffIso = getPastIsoDate(todayIso, 45);

  const [moviesRes, tvRes] = await Promise.all([
    mediaType === "tv"
      ? Promise.resolve({ results: [] as MediaItem[] })
      : tmdbFetch<PagedResponse<MediaItem>>("/discover/movie", {
          language: "en-US",
          include_adult: "false",
          sort_by: "popularity.desc",
          "primary_release_date.gte": cutoffIso,
          "primary_release_date.lte": todayIso,
          "vote_count.gte": 10,
          page: 1,
        }),
    mediaType === "movie"
      ? Promise.resolve({ results: [] as MediaItem[] })
      : tmdbFetch<PagedResponse<MediaItem>>("/discover/tv", {
          language: "en-US",
          include_adult: "false",
          sort_by: "popularity.desc",
          "first_air_date.gte": cutoffIso,
          "first_air_date.lte": todayIso,
          "vote_count.gte": 10,
          page: 1,
        }),
  ]);

  const combined = [
    ...moviesRes.results.map((item) => ({
      ...item,
      media_type: "movie" as const,
    })),
    ...tvRes.results.map((item) => ({ ...item, media_type: "tv" as const })),
  ].filter(
    (item) => Boolean(item.poster_path) && !isMediaUnreleased(item, todayIso)
  );

  combined.sort((a, b) => b.popularity - a.popularity);
  return combined.slice(0, 16);
}

export interface SearchParams {
  query: string;
  type?: "all" | MediaType;
  year?: string;
  page?: number;
}

/**
 * Searches TMDB for movies, TV shows, or both ("multi").
 */
export async function searchMedia({
  query,
  type = "all",
  year,
  page = 1,
}: SearchParams): Promise<PagedResponse<MediaItem>> {
  const endpoint = type === "all" ? "/search/multi" : `/search/${type}`;

  const params: Record<string, string | number | undefined> = {
    query,
    language: "en-US",
    include_adult: "false",
    page,
  };

  if (year && type === "movie") {
    params.primary_release_year = year;
  } else if (year && type === "tv") {
    params.first_air_date_year = year;
  }

  // Revalidate search slightly more frequently (5 minutes)
  const data = await tmdbFetch<PagedResponse<MediaItem>>(endpoint, params, 300);

  const normalizedResults = data.results
    .filter((item) => item.media_type !== "person")
    .map((item) => ({
      ...item,
      media_type: item.media_type ?? (type === "all" ? undefined : type),
    }));

  return {
    ...data,
    results: normalizedResults,
  };
}

/**
 * Fetches full details for a single movie, including cast, trailers, and recommendations.
 */
export async function getMovieDetails(id: string | number): Promise<MovieDetails> {
  return tmdbFetch<MovieDetails>(`/movie/${id}`, {
    language: "en-US",
    append_to_response: "credits,videos,recommendations",
  });
}

/**
 * Fetches full details for a TV series, including seasons list, cast, trailers, and recommendations.
 */
export async function getTvDetails(id: string | number): Promise<TvDetails> {
  return tmdbFetch<TvDetails>(`/tv/${id}`, {
    language: "en-US",
    append_to_response: "credits,videos,recommendations",
  });
}

/**
 * Fetches all episodes for a specific season of a TV series.
 */
export async function getTvSeasonDetails(
  tvId: string | number,
  seasonNumber: string | number
): Promise<SeasonDetails> {
  return tmdbFetch<SeasonDetails>(`/tv/${tvId}/season/${seasonNumber}`, {
    language: "en-US",
  });
}

/**
 * Fetches released TMDB recommendations (falling back to /similar) for a watched title.
 */
export async function getRecommendations(
  type: MediaType,
  id: string | number
): Promise<MediaItem[]> {
  const todayIso = getTodayIsoDate();
  const recRes = await tmdbFetch<PagedResponse<MediaItem>>(
    `/${type}/${id}/recommendations`,
    { language: "en-US", page: 1 }
  );

  let pool = recRes.results;
  if (pool.length === 0) {
    const simRes = await tmdbFetch<PagedResponse<MediaItem>>(
      `/${type}/${id}/similar`,
      { language: "en-US", page: 1 }
    );
    pool = simRes.results;
  }

  return pool
    .filter(
      (item) =>
        Boolean(item.poster_path) && !isMediaUnreleased(item, todayIso)
    )
    .map((item) => ({
      ...item,
      media_type: item.media_type ?? type,
    }))
    .slice(0, 12);
}
