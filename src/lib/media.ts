// Client-safe helpers for building VidRift, Vidfast, CineSrc, Vidora, VidLink & VidCore embed URLs and TMDB image URLs.
// You can edit base URLs in .env if any domain ever changes.

import type { Episode } from "@/types/tmdb";

const VIDRIFT_BASE_URL =
  process.env.NEXT_PUBLIC_VIDRIFT_BASE_URL || "https://embed.vidrift.net";

const VIDRIFT_BRAND_LOGO =
  process.env.NEXT_PUBLIC_VIDRIFT_BRAND_LOGO?.trim() || "";

const VIDRIFT_ENABLE_DOWNLOAD =
  process.env.NEXT_PUBLIC_VIDRIFT_DOWNLOAD === "1" ||
  process.env.NEXT_PUBLIC_VIDRIFT_DOWNLOAD === "true";

// VidFast serves its player from player.vidfast.vc; the bare domain is now its dashboard,
// so older configs that still point there are moved over.
const VIDFAST_BASE_URL = (
  process.env.NEXT_PUBLIC_VIDFAST_BASE_URL || "https://player.vidfast.vc"
).replace(/^https:\/\/vidfast\.vc\/?$/, "https://player.vidfast.vc");

const CINESRC_BASE_URL =
  process.env.NEXT_PUBLIC_CINESRC_BASE_URL || "https://cinesrc.st";

const VIDORA_BASE_URL =
  process.env.NEXT_PUBLIC_VIDORA_BASE_URL || "https://vidora.ac";

const VIDLINK_BASE_URL =
  process.env.NEXT_PUBLIC_VIDLINK_BASE_URL || "https://vidlink.pro";

const VIDCORE_BASE_URL =
  process.env.NEXT_PUBLIC_VIDCORE_BASE_URL || "https://vidcore.org";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export type StreamSourceId =
  | "vidrift"
  | "vidfast"
  | "cinesrc"
  | "vidora"
  | "vidlink"
  | "vidcore";

export interface VidRiftEmbedOptions {
  title?: string;
  brandColor?: string;
  brandLogo?: string;
  watermark?: boolean | string;
  poster?: string | null;
  uiScale?: number;
  controlBg?: "solid";
  font?: string;
  muted?: boolean;
  autoplay?: boolean;
  autonext?: boolean;
  autoskip?: boolean;
  sub?: string;
  exit?: boolean;
  download?: boolean;
  fsParent?: boolean;
  mobileSheets?: "fullscreen" | "true";
  /** List of VidRift UI controls to hide (e.g. for custom React controls) */
  hide?: string[];
}

export const VIDRIFT_ALL_HIDDEN_CONTROLS = [
  "progress",
  "play",
  "volume",
  "skip",
  "time",
  "title",
  "server",
  "next",
  "episodes",
  "subtitles",
  "settings",
  "lock",
  "pip",
  "cast",
  "fullscreen",
  "gradient",
  "pausecard",
];

/** Canonical origin for postMessage validation against VidRift embeds */
export function getVidRiftOrigin(): string {
  try {
    return new URL(VIDRIFT_BASE_URL).origin;
  } catch {
    return "https://embed.vidrift.net";
  }
}

export function isVidRiftOrigin(origin: string): boolean {
  if (!origin) return false;
  const normalized = origin.toLowerCase();
  const configured = getVidRiftOrigin().toLowerCase();
  return (
    normalized === configured ||
    normalized === "https://embed.vidrift.net" ||
    normalized === "https://embed.vidrift.in"
  );
}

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

function applyVidRiftOptionsToUrl(
  url: URL,
  options: VidRiftEmbedOptions = {}
): void {
  const {
    title,
    brandColor,
    brandLogo,
    watermark,
    poster,
    uiScale,
    controlBg,
    font,
    muted,
    autoplay,
    autonext,
    autoskip,
    sub,
    exit,
    download,
    fsParent,
    mobileSheets,
    hide,
  } = options;

  if (title) url.searchParams.set("title", title);
  if (brandColor) {
    url.searchParams.set("brandColor", brandColor.replace(/^#/, ""));
  }

  const effectiveLogo = (brandLogo ?? VIDRIFT_BRAND_LOGO).trim();
  if (effectiveLogo.startsWith("https://")) {
    url.searchParams.set("brandLogo", effectiveLogo);
    if (watermark === true) {
      url.searchParams.set("watermark", "1");
    }
  }
  if (typeof watermark === "string" && watermark.startsWith("https://")) {
    url.searchParams.set("watermark", watermark);
  }

  if (poster && poster.startsWith("https://")) {
    url.searchParams.set("poster", poster);
  }
  if (typeof uiScale === "number" && Number.isFinite(uiScale)) {
    const clamped = Math.min(2.5, Math.max(0.5, uiScale));
    url.searchParams.set("uiScale", String(clamped));
  }
  if (controlBg === "solid") url.searchParams.set("controlBg", "solid");
  if (font) url.searchParams.set("font", font);
  if (muted) url.searchParams.set("muted", "1");
  if (autoplay === false) url.searchParams.set("autoplay", "0");
  if (autonext === false) url.searchParams.set("autonext", "0");
  else if (autonext === true) url.searchParams.set("autonext", "1");
  if (autoskip) url.searchParams.set("autoskip", "1");
  if (sub) url.searchParams.set("sub", sub);
  if (exit) url.searchParams.set("exit", "1");
  if (download ?? VIDRIFT_ENABLE_DOWNLOAD) {
    url.searchParams.set("download", "1");
  }
  if (fsParent) url.searchParams.set("fs", "parent");
  if (mobileSheets) url.searchParams.set("mobileSheets", mobileSheets);
  if (hide && hide.length > 0) {
    url.searchParams.set("hide", hide.join(","));
  }
}

/**
 * Builds the VidRift iframe URL for a movie.
 * Example: https://embed.vidrift.net/embed/movie/550
 */
export function getVidRiftMovieEmbedUrl(
  tmdbId: number | string,
  options?: VidRiftEmbedOptions
): string {
  const url = new URL(`${VIDRIFT_BASE_URL}/embed/movie/${tmdbId}`);
  applyVidRiftOptionsToUrl(url, options);
  return url.toString();
}

/**
 * Builds the VidRift iframe URL for a TV series episode.
 * Example: https://embed.vidrift.net/embed/tv/95396/1/1
 */
export function getVidRiftTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1,
  options?: VidRiftEmbedOptions
): string {
  const url = new URL(
    `${VIDRIFT_BASE_URL}/embed/tv/${tmdbId}/${season}/${episode}`
  );
  applyVidRiftOptionsToUrl(url, options);
  return url.toString();
}

/**
 * Builds the VidRift iframe URL for an AniList anime entry.
 * Example: https://embed.vidrift.net/embed/anilist/16498/1?dub=1
 */
export function getVidRiftAniListEmbedUrl(
  anilistId: number | string,
  episode?: number | string,
  options?: VidRiftEmbedOptions & { dub?: boolean }
): string {
  const suffix = episode !== undefined && episode !== "" ? `/${episode}` : "";
  const url = new URL(`${VIDRIFT_BASE_URL}/embed/anilist/${anilistId}${suffix}`);
  if (options?.dub) url.searchParams.set("dub", "1");
  applyVidRiftOptionsToUrl(url, options);
  return url.toString();
}

/**
 * Updates VidRift embed URL parameters (theme color, poster, title, UI hiding, etc.).
 */
export function applyVidRiftEmbedParams(
  embedUrl: string,
  options: VidRiftEmbedOptions
): string {
  try {
    const url = new URL(embedUrl);
    applyVidRiftOptionsToUrl(url, options);
    return url.toString();
  } catch {
    return embedUrl;
  }
}

/**
 * Builds the Vidfast iframe URL for a movie.
 * Example: https://player.vidfast.vc/movie/550?autoPlay=true (autoplay is off by default)
 */
export function getMovieEmbedUrl(tmdbId: number | string): string {
  return `${VIDFAST_BASE_URL}/movie/${tmdbId}?autoPlay=true`;
}

/**
 * Builds the Vidfast iframe URL for a TV series episode.
 * Example: https://player.vidfast.vc/tv/95396/1/1?autoPlay=true
 */
export function getTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1
): string {
  return `${VIDFAST_BASE_URL}/tv/${tmdbId}/${season}/${episode}?autoPlay=true`;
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

function buildThemedPlayerQuery(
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
  return `${VIDORA_BASE_URL}/movie/${tmdbId}?${buildThemedPlayerQuery(false, themeColors)}`;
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
  return `${VIDORA_BASE_URL}/tv/${tmdbId}/${season}/${episode}?${buildThemedPlayerQuery(true, themeColors)}`;
}

/**
 * Builds the VidLink iframe URL for a movie with theme blending parameters.
 * Example: https://vidlink.pro/movie/550?primaryColor=...
 */
export function getVidLinkMovieEmbedUrl(
  tmdbId: number | string,
  themeColors?: VidoraThemeColors
): string {
  return `${VIDLINK_BASE_URL}/movie/${tmdbId}?${buildThemedPlayerQuery(false, themeColors)}`;
}

/**
 * Builds the VidLink iframe URL for a TV series episode with theme blending and next button.
 * Example: https://vidlink.pro/tv/94997/1/1?primaryColor=...&nextbutton=true
 */
export function getVidLinkTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1,
  themeColors?: VidoraThemeColors
): string {
  return `${VIDLINK_BASE_URL}/tv/${tmdbId}/${season}/${episode}?${buildThemedPlayerQuery(true, themeColors)}`;
}

function buildVidCoreQuery(
  colors: VidoraThemeColors = DEFAULT_VIDORA_COLORS
): string {
  return new URLSearchParams({
    theme: colors.primaryColor,
    autoplay: "true",
  }).toString();
}

/**
 * Builds the VidCore iframe URL for a movie with custom theme color and autoplay.
 * Example: https://vidcore.org/embed/movie/533535?theme=f43f5e&autoplay=true
 */
export function getVidCoreMovieEmbedUrl(
  tmdbId: number | string,
  themeColors?: VidoraThemeColors
): string {
  return `${VIDCORE_BASE_URL}/embed/movie/${tmdbId}?${buildVidCoreQuery(themeColors)}`;
}

/**
 * Builds the VidCore iframe URL for a TV series episode with custom theme color and autoplay.
 * Example: https://vidcore.org/embed/tv/94997/1/1?theme=f43f5e&autoplay=true
 */
export function getVidCoreTvEmbedUrl(
  tmdbId: number | string,
  season: number | string = 1,
  episode: number | string = 1,
  themeColors?: VidoraThemeColors
): string {
  return `${VIDCORE_BASE_URL}/embed/tv/${tmdbId}/${season}/${episode}?${buildVidCoreQuery(themeColors)}`;
}

/**
 * Updates theme color query parameters on VidFast, Vidora, VidLink, or VidCore embed URLs to match the active theme.
 */
export function applyPlayerThemeParams(
  embedUrl: string,
  colors: VidoraThemeColors,
  mode: "full" | "theme-only" = "full"
): string {
  try {
    const url = new URL(embedUrl);
    if (mode === "theme-only") {
      url.searchParams.set("theme", colors.primaryColor);
    } else {
      url.searchParams.set("primaryColor", colors.primaryColor);
      url.searchParams.set("secondaryColor", colors.secondaryColor);
      url.searchParams.set("iconColor", colors.iconColor);
    }
    return url.toString();
  } catch {
    return embedUrl;
  }
}

/**
 * Adds the resume position to an embed URL using each source's own parameter.
 * VidRift has no URL parameter; it is resumed with a vidrift:resume message instead.
 */
export function applyStartTimeParam(
  embedUrl: string,
  sourceId: StreamSourceId | undefined,
  startAt?: number
): string {
  if (!startAt || !sourceId || sourceId === "vidrift") return embedUrl;
  try {
    const url = new URL(embedUrl);
    const seconds = String(Math.floor(startAt));
    if (sourceId === "cinesrc") {
      url.searchParams.set("t", seconds);
      // Seek straight away instead of asking "Continue / Restart"
      url.searchParams.set("continueprompt", "false");
    } else {
      url.searchParams.set("startAt", seconds);
    }
    return url.toString();
  } catch {
    return embedUrl;
  }
}

/**
 * Returns VidRift, VidFast, CineSrc, Vidora, VidLink, and VidCore embed sources for a movie or TV episode.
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
        id: "vidrift",
        label: "VidRift",
        url: getVidRiftTvEmbedUrl(tmdbId, season, episode),
      },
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
        id: "vidlink",
        label: "VidLink",
        url: getVidLinkTvEmbedUrl(tmdbId, season, episode),
      },
      {
        id: "vidcore",
        label: "VidCore",
        url: getVidCoreTvEmbedUrl(tmdbId, season, episode),
      },
    ];
  }

  return [
    {
      id: "vidrift",
      label: "VidRift",
      url: getVidRiftMovieEmbedUrl(tmdbId),
    },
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
      id: "vidlink",
      label: "VidLink",
      url: getVidLinkMovieEmbedUrl(tmdbId),
    },
    {
      id: "vidcore",
      label: "VidCore",
      url: getVidCoreMovieEmbedUrl(tmdbId),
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
 * Returns true if a listing item has not been released yet (future release date,
 * missing date, or unrated day-of listing).
 */
export function isMediaUnreleased(
  item: { release_date?: string; first_air_date?: string; vote_count?: number },
  todayIso: string = getTodayIsoDate()
): boolean {
  const rawDate = (item.release_date || item.first_air_date || "").trim();
  if (!rawDate) return true;
  if (rawDate > todayIso) return true;
  if (rawDate === todayIso && (item.vote_count ?? 0) < 10) return true;
  return false;
}

/**
 * Checks full MovieDetails (status + wide/digital release dates) for whether
 * the movie is still unreleased.
 */
export function isMovieDetailsUnreleased(
  movie: {
    release_date?: string;
    status?: string;
    release_dates?: {
      results: Array<{
        iso_3166_1: string;
        release_dates: Array<{ release_date: string; type: number }>;
      }>;
    };
  },
  todayIso: string = getTodayIsoDate()
): boolean {
  if (movie.status && movie.status !== "Released") return true;

  const countries = movie.release_dates?.results;
  if (countries && countries.length > 0) {
    // Check if any digital/physical/TV release (type 4..6) is already out today or earlier
    const hasDigitalOrTv = countries.some((c) =>
      c.release_dates.some(
        (rd) => rd.type >= 4 && rd.release_date.slice(0, 10) <= todayIso
      )
    );
    if (hasDigitalOrTv) return false;

    // Otherwise verify US theatrical/wide release (type >= 2, ignoring premiere type 1)
    const usWideDates =
      countries
        .find((c) => c.iso_3166_1 === "US")
        ?.release_dates.filter((rd) => rd.type >= 2)
        .map((rd) => rd.release_date.slice(0, 10))
        .filter(Boolean)
        .sort() ?? [];
    if (usWideDates.length > 0) {
      return usWideDates[0] > todayIso;
    }

    // Fallback to earliest non-premiere release globally
    const globalWideDates = countries
      .flatMap((c) => c.release_dates)
      .filter((rd) => rd.type >= 2)
      .map((rd) => rd.release_date.slice(0, 10))
      .filter(Boolean)
      .sort();
    if (globalWideDates.length > 0) {
      return globalWideDates[0] > todayIso;
    }
  }

  const rawDate = (movie.release_date || "").trim();
  if (!rawDate) return true;
  return rawDate > todayIso;
}

/**
 * Checks full TvDetails for whether the series has not premiered/aired yet.
 */
export function isTvDetailsUnreleased(
  show: {
    first_air_date?: string;
    status?: string;
    number_of_episodes?: number;
    vote_count?: number;
    last_episode_to_air?: { air_date?: string } | null;
    next_episode_to_air?: { air_date?: string } | null;
  },
  todayIso: string = getTodayIsoDate()
): boolean {
  if (
    show.status &&
    show.status !== "Returning Series" &&
    show.status !== "Ended" &&
    show.status !== "Canceled"
  ) {
    return true;
  }

  const rawDate = (show.first_air_date || "").trim();
  if (!rawDate) {
    return !(show.number_of_episodes && show.number_of_episodes > 0);
  }
  if (rawDate > todayIso) return true;

  // Series whose first episode is scheduled today/later with no aired episode yet
  const nextAir = (show.next_episode_to_air?.air_date || "").slice(0, 10);
  if (!show.last_episode_to_air && nextAir && nextAir >= todayIso) {
    return true;
  }

  return false;
}

/**
 * Returns true if an episode has aired. An episode without an air date counts as
 * aired only when a later episode of the same season already has.
 */
export function isEpisodeAired(
  episode: Episode,
  seasonEpisodes: Episode[],
  todayIso: string
): boolean {
  if (episode.air_date) return episode.air_date <= todayIso;
  return seasonEpisodes.some(
    (other) =>
      other.episode_number > episode.episode_number &&
      Boolean(other.air_date) &&
      other.air_date! <= todayIso
  );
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

/**
 * Resolves a TMDB ISO 639-1 language code to a readable English name (e.g. "hi" -> "Hindi").
 */
export function formatLanguageName(
  code?: string | null,
  spokenLanguages?: Array<{
    english_name?: string;
    iso_639_1?: string;
    name?: string;
  }>
): string | null {
  const normalized = (code || "").trim().toLowerCase();
  if (!normalized) return null;

  const matched = spokenLanguages?.find(
    (lang) => (lang.iso_639_1 || "").toLowerCase() === normalized
  );
  if (matched?.english_name) return matched.english_name;

  try {
    return (
      new Intl.DisplayNames(["en"], { type: "language" }).of(normalized) ||
      normalized.toUpperCase()
    );
  } catch {
    return normalized.toUpperCase();
  }
}
