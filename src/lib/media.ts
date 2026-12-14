// Client-safe helpers for building Vidfast, CineSrc, Vidora & VixSrc embed URLs and TMDB image URLs.
// You can edit base URLs in .env if any domain ever changes.

const VIDFAST_BASE_URL =
  process.env.NEXT_PUBLIC_VIDFAST_BASE_URL || "https://vidfast.vc";

const CINESRC_BASE_URL =
  process.env.NEXT_PUBLIC_CINESRC_BASE_URL || "https://cinesrc.st";

const VIDORA_BASE_URL =
  process.env.NEXT_PUBLIC_VIDORA_BASE_URL || "https://vidora.ac";

const VIXSRC_BASE_URL =
  process.env.NEXT_PUBLIC_VIXSRC_BASE_URL || "https://vixsrc.to";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export type StreamSourceId = "vidfast" | "cinesrc" | "vidora" | "vixsrc";

export interface VidoraThemeColors {
  primaryColor: string;
  secondaryColor: string;
  iconColor: string;
}

const DEFAULT_VIDORA_COLORS: VidoraThemeColors = {
  primaryColor: "f43f5e",
  secondaryColor: "3f3f4e",
  iconColor: "f8fafc",
};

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

function buildVidoraQuery(
  isTv: boolean,
  colors: VidoraThemeColors = DEFAULT_VIDORA_COLORS
): string {
  const params = new URLSearchParams({
    primaryColor: colors.primaryColor,
    secondaryColor: colors.secondaryColor,
    iconColor: colors.iconColor,
    title: "true",
    poster: "true",
    autoplay: "true",
  });
  if (isTv) {
    params.set("nextbutton", "true");
  }
  return params.toString();
}

/**
 * Builds the Vidora iframe URL for a movie with theme blending parameters.
 * Example: https://vidora.ac/movie/550?primaryColor=...
 */
export function getVidoraMovieEmbedUrl(
  tmdbId: number | string,
  themeColors?: VidoraThemeColors
): string {
  return `${VIDORA_BASE_URL}/movie/${tmdbId}?${buildVidoraQuery(false, themeColors)}`;
}

/**
 * Builds the Vidora iframe URL for a TV series episode with theme blending and next button.
 * Example: https://vidora.ac/tv/94605/2/1?primaryColor=...&nextbutton=true
 */
export function getVidoraTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1,
  themeColors?: VidoraThemeColors
): string {
  return `${VIDORA_BASE_URL}/tv/${tmdbId}/${season}/${episode}?${buildVidoraQuery(true, themeColors)}`;
}

function buildVixSrcQuery(
  colors: VidoraThemeColors = DEFAULT_VIDORA_COLORS
): string {
  return new URLSearchParams({
    primaryColor: colors.primaryColor,
    secondaryColor: colors.secondaryColor,
    autoplay: "true",
  }).toString();
}

/**
 * Builds the VixSrc iframe URL for a movie with theme blending parameters.
 * Example: https://vixsrc.to/movie/786892/?primaryColor=...
 */
export function getVixSrcMovieEmbedUrl(
  tmdbId: number | string,
  themeColors?: VidoraThemeColors
): string {
  return `${VIXSRC_BASE_URL}/movie/${tmdbId}/?${buildVixSrcQuery(themeColors)}`;
}

/**
 * Builds the VixSrc iframe URL for a TV series episode with theme blending parameters.
 * Example: https://vixsrc.to/tv/94997/1/1/?primaryColor=...
 */
export function getVixSrcTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1,
  themeColors?: VidoraThemeColors
): string {
  return `${VIXSRC_BASE_URL}/tv/${tmdbId}/${season}/${episode}/?${buildVixSrcQuery(themeColors)}`;
}

/**
 * Updates theme color query parameters on Vidora or VixSrc embed URLs to match the active theme.
 */
export function applyPlayerThemeParams(
  embedUrl: string,
  colors: VidoraThemeColors,
  includeIconColor = true
): string {
  try {
    const url = new URL(embedUrl);
    url.searchParams.set("primaryColor", colors.primaryColor);
    url.searchParams.set("secondaryColor", colors.secondaryColor);
    if (includeIconColor) {
      url.searchParams.set("iconColor", colors.iconColor);
    }
    return url.toString();
  } catch {
    return embedUrl;
  }
}

/**
 * Returns VidFast, CineSrc, Vidora, and VixSrc embed sources for a movie or TV episode.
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
      {
        id: "vidora",
        label: "Vidora",
        url: getVidoraTvEmbedUrl(tmdbId, season, episode),
      },
      {
        id: "vixsrc",
        label: "VixSrc",
        url: getVixSrcTvEmbedUrl(tmdbId, season, episode),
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
    {
      id: "vidora",
      label: "Vidora",
      url: getVidoraMovieEmbedUrl(tmdbId),
    },
    {
      id: "vixsrc",
      label: "VixSrc",
      url: getVixSrcMovieEmbedUrl(tmdbId),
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
  const year = rawDate ? rawDate.slice(0, 4) : "TBA";
  const type: "movie" | "tv" =
    item.media_type === "tv" || (!item.title && Boolean(item.name))
      ? "tv"
      : "movie";

  return { title, year, rawDate, type };
}

/**
 * Returns today's calendar date in YYYY-MM-DD (UTC) so SSR and client
 * checks stay deterministic across release-date boundaries.
 */
export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Returns true if a listing item has not been released yet (future release date or missing date).
 */
export function isMediaUnreleased(
  item: { release_date?: string; first_air_date?: string },
  todayIso: string = getTodayIsoDate()
): boolean {
  const rawDate = (item.release_date || item.first_air_date || "").trim();
  if (!rawDate) return true;
  return rawDate > todayIso;
}

/**
 * Checks full MovieDetails for whether the movie is still unreleased.
 */
export function isMovieDetailsUnreleased(
  movie: { release_date?: string; status?: string },
  todayIso: string = getTodayIsoDate()
): boolean {
  const rawDate = (movie.release_date || "").trim();
  if (rawDate) return rawDate > todayIso;
  return movie.status !== "Released";
}

/**
 * Checks full TvDetails for whether the series has not premiered yet.
 */
export function isTvDetailsUnreleased(
  show: {
    first_air_date?: string;
    status?: string;
    number_of_episodes?: number;
  },
  todayIso: string = getTodayIsoDate()
): boolean {
  const rawDate = (show.first_air_date || "").trim();
  if (rawDate) return rawDate > todayIso;
  if (show.number_of_episodes && show.number_of_episodes > 0) return false;
  return show.status !== "Returning Series" && show.status !== "Ended";
}

/**
 * Formats an ISO YYYY-MM-DD release date for display (e.g. "Dec 18, 2026").
 */
export function formatReleaseDate(rawDate?: string | null): string {
  if (!rawDate) return "TBA";
  const parsed = new Date(`${rawDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}
