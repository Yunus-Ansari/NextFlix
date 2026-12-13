import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Layers, Star, Youtube } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { TvEpisodeSelector } from "@/components/TvEpisodeSelector";
import { MediaExtras } from "@/components/MediaExtras";
import { ShareButton } from "@/components/ShareButton";
import { UpcomingNotice } from "@/components/UpcomingNotice";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  getTmdbImageUrl,
  getTodayIsoDate,
  isTvDetailsUnreleased,
} from "@/lib/media";
import { getTvDetails, getTvSeasonDetails } from "@/lib/tmdb";

interface TvPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ s?: string; e?: string }>;
}

export default async function TvPage({ params, searchParams }: TvPageProps) {
  const { id } = await params;
  const resolvedQuery = await searchParams;

  let show;
  try {
    show = await getTvDetails(id);
  } catch {
    notFound();
  }

  const todayIso = getTodayIsoDate();
  const unreleased = isTvDetailsUnreleased(show, todayIso);

  // Pick initial season (default to Season 1, or first available season, or ?s= param)
  const firstRegularSeason =
    show.seasons.find((s) => s.season_number > 0)?.season_number ??
    show.seasons[0]?.season_number ??
    1;

  const parsedSeason = Number(resolvedQuery.s);
  const initialSeason =
    Number.isInteger(parsedSeason) && parsedSeason >= 0
      ? parsedSeason
      : firstRegularSeason;

  const parsedEpisode = Number(resolvedQuery.e);
  const initialEpisode =
    Number.isInteger(parsedEpisode) && parsedEpisode >= 1 ? parsedEpisode : 1;

  let initialSeasonDetails = null;
  if (!unreleased) {
    try {
      initialSeasonDetails = await getTvSeasonDetails(id, initialSeason);
    } catch {
      initialSeasonDetails = null;
    }
  }

  const backdropUrl = getTmdbImageUrl(show.backdrop_path, "w1280");
  const posterUrl = getTmdbImageUrl(show.poster_path, "w500");

  const trailer = show.videos?.results.find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar activeType="tv" />

      {/* Subtle Backdrop Banner */}
      {backdropUrl && (
        <div className="pointer-events-none fixed inset-x-0 top-16 -z-10 h-[420px] opacity-20">
          <Image
            src={backdropUrl}
            alt={show.name}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--bg-app)]/70 to-[var(--bg-app)]" />
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 lg:px-8">
        {/* Back Button */}
        <Link
          href="/?type=tv"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Series
        </Link>

        {/* Interactive Player + Season & Episode Switcher (hidden until released) */}
        {unreleased ? (
          <UpcomingNotice
            title={show.name}
            mediaType="tv"
            releaseDate={show.first_air_date}
            todayIso={todayIso}
            backdropUrl={backdropUrl}
            trailerKey={trailer?.key}
            sharePath={`/tv/${show.id}`}
          />
        ) : (
          <TvEpisodeSelector
            tvId={show.id}
            showName={show.name}
            posterPath={show.poster_path}
            backdropPath={show.backdrop_path}
            seasons={show.seasons}
            initialSeason={initialSeason}
            initialEpisode={initialEpisode}
            initialSeasonDetails={initialSeasonDetails}
          />
        )}

        {/* Series Details Card */}
        <section className="grid grid-cols-1 gap-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:grid-cols-[220px_1fr]">
          {posterUrl && (
            <div className="relative mx-auto aspect-[2/3] w-48 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-zinc-800 md:w-full">
              <Image
                src={posterUrl}
                alt={show.name}
                fill
                sizes="220px"
                className="object-cover"
              />
            </div>
          )}

          <div className="flex flex-col justify-center space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
                {show.name}
              </h1>
              {show.tagline && (
                <p className="mt-1 text-sm italic text-[var(--text-muted)]">
                  “{show.tagline}”
                </p>
              )}
            </div>

            {/* Metadata Pills */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
              <span className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-500">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                {show.vote_average.toFixed(1)}
              </span>

              {show.first_air_date && (
                <span className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1">
                  <Calendar className="h-4 w-4 text-[var(--text-muted)]" />
                  {show.first_air_date}
                </span>
              )}

              <span className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1">
                <Layers className="h-4 w-4 text-[var(--text-muted)]" />
                {show.number_of_seasons} Seasons · {show.number_of_episodes}{" "}
                Episodes
              </span>

              {trailer && (
                <a
                  href={`https://www.youtube.com/watch?v=${trailer.key}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-500/15 px-3.5 py-2 text-red-500 transition hover:bg-red-500/25"
                >
                  <Youtube className="h-4 w-4" />
                  Watch Trailer
                </a>
              )}

              <ShareButton
                label="Share Series"
                mediaTitle={show.name}
                mediaSubtitle={`${show.number_of_seasons} Seasons`}
                sharePath={`/tv/${show.id}?s=${initialSeason}&e=${initialEpisode}`}
              />

              <WatchlistButton
                tmdbId={show.id}
                mediaType="tv"
                title={show.name}
                posterPath={show.poster_path}
                backdropPath={show.backdrop_path}
                releaseDate={show.first_air_date || undefined}
                voteAverage={show.vote_average}
              />
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-2">
              {show.genres.map((g) => (
                <span
                  key={g.id}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]"
                >
                  {g.name}
                </span>
              ))}
            </div>

            <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              {show.overview || "No overview available for this series."}
            </p>
          </div>
        </section>

        {/* Cast & Recommendations */}
        <MediaExtras
          cast={show.credits?.cast}
          recommendations={show.recommendations?.results}
          mediaType="tv"
        />
      </main>
    </div>
  );
}
