// Client-safe helpers for building Vidfast embed URLs and TMDB image URLs.
// You can edit VIDFAST_BASE_URL in .env.local if the domain ever changes.

const VIDFAST_BASE_URL =
  process.env.NEXT_PUBLIC_VIDFAST_BASE_URL || "https://vidfast.vc";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

/**
 * Builds the Vidfast iframe URL for a movie.
 * Example: https://vidfast.vc/movie/550
 */
export function getMovieEmbedUrl(tmdbId: number | string): string {
  return `${VIDFAST_BASE_URL}/movie/${tmdbId}`;
}

/**
 * Builds the Vidfast iframe URL for a TV series episode.
 * Example: https://vidfast.vc/tv/95396/1/1
 */
export function getTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1
): string {
  return `${VIDFAST_BASE_URL}/tv/${tmdbId}/${season}/${episode}`;
}

/**
 * Builds a TMDB image URL. Returns null when TMDB has no image for an item.
 */
export function getTmdbImageUrl(
  path: string | null | undefined,
  size: "w185" | "w300" | "w500" | "w780" | "w1280" | "original" = "w500"
): string | null {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

/**
 * Normalizes title and release year whether the item is a Movie or a TV Series.
 */
export function getMediaDisplayInfo(item: {
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  media_type?: string;
}) {
  const title = item.title || item.name || "Untitled";
  const rawDate = item.release_date || item.first_air_date || "";
  const year = rawDate ? rawDate.slice(0, 4) : "N/A";
  const type: "movie" | "tv" =
    item.media_type === "tv" || (!item.title && Boolean(item.name))
      ? "tv"
      : "movie";

  return { title, year, type };
}
