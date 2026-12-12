// Server-only TMDB API client.
// Never import this file in Client Components ("use client"), because it reads
// process.env.TMDB_READ_ACCESS_TOKEN which must stay on the server.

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
      "TMDB_READ_ACCESS_TOKEN is missing in .env.local. Please add your TMDB API Read Access Token."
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
  sortBy?: string;
  year?: string;
  minRating?: string;
  page?: number;
}

/**
 * Uses TMDB /discover/{movie|tv} to filter by genre, release year, rating, and sort order.
 */
export async function discoverMedia({
  type,
  genre,
  sortBy = "popularity.desc",
  year,
  minRating,
  page = 1,
}: DiscoverParams): Promise<PagedResponse<MediaItem>> {
  const params: Record<string, string | number | undefined> = {
    language: "en-US",
    include_adult: "false",
    sort_by: sortBy,
    with_genres: genre,
    "vote_average.gte": minRating,
    // Require a reasonable number of votes when sorting by rating so obscure 1-vote titles don't dominate
    "vote_count.gte": sortBy.includes("vote_average") ? 200 : 20,
    page,
  };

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

  return {
    ...data,
    results: data.results.map((item) => ({ ...item, media_type: type })),
  };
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
