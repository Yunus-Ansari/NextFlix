import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  Film,
  Globe,
  Star,
  Tv,
} from "lucide-react";
import { MobileDetailsInfo } from "@/components/MobileDetailsInfo";
import { ShareButton } from "@/components/ShareButton";
import { TrailerModal } from "@/components/TrailerModal";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  WatchNowButton,
  type WatchSeasonInfo,
} from "@/components/WatchNowButton";
import { formatReleaseDate, getTmdbImageUrl } from "@/lib/media";
import type { Genre } from "@/types/tmdb";

interface MediaDetailsHeroProps {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  tagline?: string;
  overview?: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate?: string | null;
  todayIso: string;
  unreleased: boolean;
  voteAverage: number;
  runtimeMinutes?: number | null;
  seasonCount?: number;
  episodeCount?: number;
  language?: string | null;
  genres: Genre[];
  trailerKey?: string | null;
  watchHref: string;
  /** Series only: used to work out which episode to continue with */
  seasons?: WatchSeasonInfo[];
  lastAired?: { season: number; episode: number } | null;
  backHref: string;
  backLabel: string;
  sharePath: string;
}

function getDaysUntilRelease(
  releaseDate: string | null | undefined,
  todayIso: string
): number | null {
  if (!releaseDate) return null;
  const target = new Date(`${releaseDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  if (Number.isNaN(target) || Number.isNaN(today)) return null;
  const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : null;
}

function formatRuntime(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

/**
 * Shared cinematic hero showcase used by Movie & Series Details pages
 * (/movie/[id] and /tv/[id]) with Watch Now CTA, Trailer modal, Watchlist, and Share.
 */
export function MediaDetailsHero({
  tmdbId,
  mediaType,
  title,
  tagline,
  overview,
  posterPath,
  backdropPath,
  releaseDate,
  todayIso,
  unreleased,
  voteAverage,
  runtimeMinutes,
  seasonCount,
  episodeCount,
  language,
  genres,
  trailerKey,
  watchHref,
  seasons,
  lastAired,
  backHref,
  backLabel,
  sharePath,
}: MediaDetailsHeroProps) {
  const backdropUrl = getTmdbImageUrl(backdropPath, "w1280");
  const mobileShowcaseUrl =
    getTmdbImageUrl(posterPath, "w780") || backdropUrl;
  const posterUrl = getTmdbImageUrl(posterPath, "w500");
  const formattedDate = formatReleaseDate(releaseDate);
  const daysLeft = getDaysUntilRelease(releaseDate, todayIso);
  const year = releaseDate ? releaseDate.slice(0, 4) : "TBA";

  const shareSubtitle =
    mediaType === "tv" && seasonCount
      ? `${seasonCount} ${seasonCount === 1 ? "Season" : "Seasons"}`
      : `Movie · ${year}`;

  const runtimeLabel = formatRuntime(runtimeMinutes);
  const specItems: string[] = [];
  if (releaseDate) {
    specItems.push(unreleased ? `Releases ${formattedDate}` : year);
  }
  if (unreleased && daysLeft !== null) {
    specItems.push(daysLeft === 1 ? "Releases tomorrow" : `In ${daysLeft} days`);
  }
  if (mediaType === "movie" && runtimeLabel) {
    specItems.push(runtimeLabel);
  }
  if (mediaType === "tv" && seasonCount) {
    specItems.push(
      `${seasonCount} ${seasonCount === 1 ? "Season" : "Seasons"}`
    );
    if (episodeCount) {
      specItems.push(`${episodeCount} Eps`);
    }
  }

  return (
    <section className="relative flex min-h-[480px] flex-col justify-between overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-zinc-950 shadow-2xl md:min-h-[540px] lg:min-h-[590px]">
      {/* Mobile Visual Showcase (Poster-first top artwork fading into bottom details) */}
      {mobileShowcaseUrl && (
        <div className="pointer-events-none absolute inset-0 md:hidden">
          <ImageWithFallback
            src={mobileShowcaseUrl}
            alt={title}
            fill
            priority
            sizes="100vw"
            className="object-cover object-top opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 from-25% via-zinc-950/60 via-52% to-transparent" />
        </div>
      )}

      {/* Desktop Full-Bleed Atmospheric Backdrop */}
      {backdropUrl && (
        <div className="pointer-events-none absolute inset-0 hidden md:block">
          <ImageWithFallback
            src={backdropUrl}
            alt={title}
            fill
            priority
            sizes="100vw"
            className="object-cover object-top opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/75 to-transparent" />
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 p-4 sm:gap-6 sm:p-8 lg:p-10">
        {/* Top Back Navigation Pill */}
        <div>
          <Link
            href={backHref}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 text-xs font-semibold text-zinc-100 backdrop-blur-md transition hover:border-[var(--accent)] hover:text-white md:min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>
        </div>

        {/* Hero Foreground: Large Poster (md+) + Title Metadata + Primary CTAs */}
        <div className="grid grid-cols-1 items-end gap-5 pt-40 sm:pt-48 md:grid-cols-[235px_1fr] md:gap-7 md:pt-8 lg:grid-cols-[275px_1fr]">
          <div className="relative mx-auto hidden aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl md:block">
            <ImageWithFallback
              src={posterUrl}
              alt={title}
              fill
              priority
              sizes="240px"
              className="object-cover"
              fallback={
                <div className="flex h-full w-full items-center justify-center text-zinc-500">
                  {mediaType === "tv" ? (
                    <Tv className="h-10 w-10" />
                  ) : (
                    <Film className="h-10 w-10" />
                  )}
                </div>
              }
            />
          </div>

          <div className="space-y-2.5 md:space-y-4">
            {/* Refined Highlight Pills: 2 clean balanced rows on mobile, single cohesive row on desktop */}
            <div className="flex flex-col items-start gap-2 text-[11px] font-semibold md:flex-row md:flex-wrap md:items-center md:gap-2 md:text-xs">
              <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
                {unreleased ? (
                  <span className="inline-flex h-[26px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent)] px-2.5 text-[10px] font-bold uppercase leading-none tracking-wider text-white shadow-[0_6px_18px_-4px_var(--accent-glow)] md:h-7 md:px-3 md:text-[11px]">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    Upcoming {mediaType === "tv" ? "Series" : "Movie"}
                  </span>
                ) : (
                  <span className="inline-flex h-[26px] shrink-0 items-center whitespace-nowrap rounded-full bg-[var(--accent)] px-2.5 text-[10px] font-bold uppercase leading-none tracking-wider text-white shadow-[0_6px_18px_-4px_var(--accent-glow)] md:h-7 md:px-3 md:text-[11px]">
                    {mediaType === "tv" ? "Series" : "Movie"}
                  </span>
                )}

                {voteAverage > 0 && (
                  <span className="inline-flex h-[26px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 leading-none text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md md:h-7">
                    <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400 md:h-3.5 md:w-3.5" />
                    <span>{voteAverage.toFixed(1)}</span>
                  </span>
                )}

                {language && (
                  <span className="inline-flex h-[26px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.08] px-2.5 leading-none text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md md:h-7 md:px-3">
                    <Globe className="h-3 w-3 shrink-0 text-white/75" />
                    <span>{language}</span>
                  </span>
                )}
              </div>

              {specItems.length > 0 && (
                <div className="inline-flex h-[26px] max-w-full items-center gap-x-2 overflow-hidden whitespace-nowrap rounded-full border border-white/15 bg-white/[0.08] px-3 leading-none text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md md:h-7 md:px-3.5">
                  {specItems.map((item, idx) => (
                    <span
                      key={item}
                      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap"
                    >
                      {idx > 0 && (
                        <span className="h-1 w-1 shrink-0 rounded-full bg-white/40" />
                      )}
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {title}
            </h1>

            <MobileDetailsInfo
              mediaType={mediaType}
              tagline={tagline}
              overview={overview}
              genres={genres}
            />

            {/* Primary CTA Row */}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center md:gap-2.5">
              {!unreleased ? (
                <WatchNowButton
                  tmdbId={tmdbId}
                  mediaType={mediaType}
                  defaultHref={watchHref}
                  seasons={seasons}
                  lastAired={lastAired}
                />
              ) : (
                <span className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-semibold text-zinc-200 backdrop-blur-md sm:min-h-[48px] sm:w-auto">
                  <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
                  <span>Available {formattedDate}</span>
                </span>
              )}

              <div
                className={`grid w-full gap-2 sm:flex sm:w-auto sm:items-center ${
                  trailerKey ? "grid-cols-3" : "grid-cols-2"
                }`}
              >
                {trailerKey && (
                  <TrailerModal
                    trailerKey={trailerKey}
                    title={title}
                    variant="hero"
                  />
                )}

                <WatchlistButton
                  tmdbId={tmdbId}
                  mediaType={mediaType}
                  title={title}
                  posterPath={posterPath}
                  backdropPath={backdropPath}
                  releaseDate={releaseDate || undefined}
                  voteAverage={voteAverage}
                  variant="hero"
                />

                <ShareButton
                  label="Share"
                  mediaTitle={title}
                  mediaSubtitle={
                    unreleased ? `Upcoming · ${formattedDate}` : shareSubtitle
                  }
                  sharePath={sharePath}
                  variant="hero"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
