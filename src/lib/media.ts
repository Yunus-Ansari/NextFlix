// Client-safe helpers for building Vidfast & CineSrc embed URLs and TMDB image URLs.
// You can edit base URLs in .env if any domain ever changes.

const VIDFAST_BASE_URL =
  process.env.NEXT_PUBLIC_VIDFAST_BASE_URL || "https://vidfast.vc";

const CINESRC_BASE_URL =
  process.env.NEXT_PUBLIC_CINESRC_BASE_URL || "https://cinesrc.st";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export type StreamSourceId = "vidfast" | "cinesrc";

export interface StreamSourceOption {
  id: StreamSourceId;
  label: string;
  url: string;
}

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
 * Builds the CineSrc iframe URL for a movie.
 * Example: https://cinesrc.st/embed/movie/550
 */
export function getCineSrcMovieEmbedUrl(tmdbId: number | string): string {
  return `${CINESRC_BASE_URL}/embed/movie/${tmdbId}`;
}

/**
 * Builds the CineSrc iframe URL for a TV series episode.
 * Example: https://cinesrc.st/embed/tv/95396?s=1&e=1
 */
export function getCineSrcTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1
): string {
  return `${CINESRC_BASE_URL}/embed/tv/${tmdbId}?s=${season}&e=${episode}`;
}

/**
 * Returns both VidFast and CineSrc embed sources for a movie or TV episode.
 */
export function getStreamSources(params: {
  mediaType: "movie" | "tv";
  tmdbId: number | string;
  season?: number | string;
  episode?: number | string;
}): StreamSourceOption[] {
  const { mediaType, tmdbId, season = 1, episode = 1 } = params;

  if (mediaType === "tv") {
    return [
      {
        id: "vidfast",
        label: "VidFast",
        url: getTvEmbedUrl(tmdbId, season, episode),
      },
      {
        id: "cinesrc",
        label: "CineSrc",
        url: getCineSrcTvEmbedUrl(tmdbId, season, episode),
      },
    ];
  }

  return [
    {
      id: "vidfast",
      label: "VidFast",
      url: getMovieEmbedUrl(tmdbId),
    },
    {
      id: "cinesrc",
      label: "CineSrc",
      url: getCineSrcMovieEmbedUrl(tmdbId),
    },
  ];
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
