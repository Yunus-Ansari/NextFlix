import { NextRequest, NextResponse } from "next/server";
import { getTodayIsoDate, isMediaUnreleased } from "@/lib/media";
import { findStreamingPlatform } from "@/lib/platforms";
import {
  discoverMedia,
  getTrending,
  getUpcomingMedia,
  searchMedia,
} from "@/lib/tmdb";
import type { MediaItem, MediaType } from "@/types/tmdb";

/**
 * GET /api/tmdb/discover
 * Query params:
 *  - type: "all" | "movie" | "tv" | "upcoming" (default: "all")
 *  - query: search string (optional)
 *  - genre: TMDB genre ID (optional)
 *  - sortBy: TMDB sort_by value, e.g. "popularity.desc" | "vote_average.desc" | "primary_release_date.desc"
 *  - year: 4-digit year string (optional)
 *  - minRating: minimum vote_average string, e.g. "7" (optional)
 *  - page: page number (default: 1)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const todayIso = getTodayIsoDate();

    const rawType = searchParams.get("type") || "all";
    const isUpcoming = rawType === "upcoming";
    const type: "all" | MediaType =
      rawType === "movie" || rawType === "tv" ? rawType : "all";

    const query = (searchParams.get("query") || "").trim();
    const genre = searchParams.get("genre") || "";
    const language = searchParams.get("language") || "";
    const platformId = searchParams.get("platform") || "";
    const platformObj = platformId
      ? findStreamingPlatform(platformId)
      : undefined;
    const providerIds = platformObj?.providerIds;
    const watchRegion = platformObj?.watchRegion;
    const sortBy = searchParams.get("sortBy") || "popularity.desc";
    const year = searchParams.get("year") || "";
    const minRating = searchParams.get("minRating") || "";
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);

    // Case 1: User typed a search query
    if (query) {
      const searchResult = await searchMedia({ query, type, year, page });

      // TMDB /search does not support genre, language, or minRating query params directly,
      // so we apply them cleanly if the user combined Search with extra filters.
      let filtered = searchResult.results;

      if (genre) {
        const genreId = Number(genre);
        filtered = filtered.filter((item) => item.genre_ids?.includes(genreId));
      }

      if (language) {
        filtered = filtered.filter(
          (item) => item.original_language === language
        );
      }

      if (minRating) {
        const min = Number(minRating);
        filtered = filtered.filter((item) => item.vote_average >= min);
      }

      if (year && type === "all") {
        filtered = filtered.filter((item) => {
          const date = item.release_date || item.first_air_date || "";
          return date.startsWith(year);
        });
      }

      return NextResponse.json({
        ...searchResult,
        results: filtered,
      });
    }

    // Case 1.5: Dedicated "Upcoming" tab -> only unreleased movies & series
    if (isUpcoming) {
      const upcoming = await getUpcomingMedia(
        page,
        genre || undefined,
        sortBy,
        language || undefined
      );
      let results = upcoming.results;
      if (year) {
        results = results.filter((item) => {
          const date = item.release_date || item.first_air_date || "";
          return date.startsWith(year);
        });
      }
      if (minRating) {
        const min = Number(minRating);
        results = results.filter((item) => item.vote_average >= min);
      }
      return NextResponse.json({
        ...upcoming,
        results,
      });
    }

    // Case 2: "All" media types with no specific filters -> show trending (released only)
    const hasFilters = Boolean(
      genre ||
        language ||
        providerIds ||
        year ||
        minRating ||
        sortBy !== "popularity.desc"
    );

    if (type === "all" && !hasFilters) {
      const trending = await getTrending("all", "week", page);
      return NextResponse.json({
        ...trending,
        results: trending.results.filter(
          (item) => !isMediaUnreleased(item, todayIso)
        ),
      });
    }

    // Case 3: "All" media types WITH filters -> discover both movies & TV and merge
    if (type === "all") {
      const tvSortBy =
        sortBy === "primary_release_date.desc" ? "first_air_date.desc" : sortBy;

      const [movies, tvShows] = await Promise.all([
        discoverMedia({
          type: "movie",
          genre,
          language,
          providerIds,
          watchRegion,
          sortBy,
          year,
          minRating,
          page,
        }),
        discoverMedia({
          type: "tv",
          genre,
          language,
          providerIds,
          watchRegion,
          sortBy: tvSortBy,
          year,
          minRating,
          page,
        }),
      ]);

      const merged: MediaItem[] = [...movies.results, ...tvShows.results].sort(
        (a, b) => {
          if (sortBy === "vote_average.desc") {
            return b.vote_average - a.vote_average;
          }
          if (sortBy === "primary_release_date.desc") {
            const dateA = a.release_date || a.first_air_date || "";
            const dateB = b.release_date || b.first_air_date || "";
            return dateB.localeCompare(dateA);
          }
          return b.popularity - a.popularity;
        }
      );

      return NextResponse.json({
        page,
        results: merged,
        total_pages: Math.max(movies.total_pages, tvShows.total_pages),
        total_results: movies.total_results + tvShows.total_results,
      });
    }

    // Case 4: Specific media type ("movie" or "tv")
    const tvSafeSort =
      type === "tv" && sortBy === "primary_release_date.desc"
        ? "first_air_date.desc"
        : sortBy;

    const discovered = await discoverMedia({
      type,
      genre,
      language,
      providerIds,
      watchRegion,
      sortBy: tvSafeSort,
      year,
      minRating,
      page,
    });

    return NextResponse.json(discovered);
  } catch (error) {
    console.error("Error in /api/tmdb/discover:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch media from TMDB",
      },
      { status: 500 }
    );
  }
}
