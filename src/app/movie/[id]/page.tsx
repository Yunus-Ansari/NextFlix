import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Star, Youtube } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { VidfastPlayer } from "@/components/VidfastPlayer";
import { MediaExtras } from "@/components/MediaExtras";
import { ShareButton } from "@/components/ShareButton";
import { UpcomingNotice } from "@/components/UpcomingNotice";
import { WatchHistoryTracker } from "@/components/WatchHistoryTracker";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  getMovieEmbedUrl,
  getStreamSources,
  getTmdbImageUrl,
  getTodayIsoDate,
  isMovieDetailsUnreleased,
} from "@/lib/media";
import { getMovieDetails } from "@/lib/tmdb";

interface MoviePageProps {
  params: Promise<{ id: string }>;
}

export default async function MoviePage({ params }: MoviePageProps) {
  const { id } = await params;

  let movie;
  try {
    movie = await getMovieDetails(id);
  } catch {
    notFound();
  }

  const todayIso = getTodayIsoDate();
  const unreleased = isMovieDetailsUnreleased(movie, todayIso);

  // Build VidFast + CineSrc embed URLs only when movie is released
  const embedUrl = getMovieEmbedUrl(movie.id);
  const sources = getStreamSources({
    mediaType: "movie",
    tmdbId: movie.id,
  });
  const backdropUrl = getTmdbImageUrl(movie.backdrop_path, "w1280");
  const posterUrl = getTmdbImageUrl(movie.poster_path, "w500");

  const trailer = movie.videos?.results.find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );

  const releaseYear = movie.release_date
    ? movie.release_date.slice(0, 4)
    : "TBA";

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar activeType="movie" />

      {!unreleased && (
        <WatchHistoryTracker
          tmdbId={movie.id}
          mediaType="movie"
          title={movie.title}
          posterPath={movie.poster_path}
          backdropPath={movie.backdrop_path}
        />
      )}

      {/* Subtle Backdrop Banner Behind Top Content */}
      {backdropUrl && (
        <div className="pointer-events-none fixed inset-x-0 top-16 -z-10 h-[420px] opacity-20">
          <Image
            src={backdropUrl}
            alt={movie.title}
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
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Browse
        </Link>

        {/* Embedded Stream Movie Player (hidden until released) */}
        {unreleased ? (
          <UpcomingNotice
            title={movie.title}
            mediaType="movie"
            releaseDate={movie.release_date}
            todayIso={todayIso}
            backdropUrl={backdropUrl}
            trailerKey={trailer?.key}
            sharePath={`/movie/${movie.id}`}
          />
        ) : (
          <VidfastPlayer
            embedUrl={embedUrl}
            sources={sources}
            title={movie.title}
            subtitle={movie.tagline || `Movie · ${releaseYear}`}
            shareTitle={movie.title}
            shareSubtitle={`Movie · ${releaseYear}`}
            sharePath={`/movie/${movie.id}`}
          />
        )}

        {/* Movie Details Section */}
        <section className="grid grid-cols-1 gap-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:grid-cols-[220px_1fr]">
          {posterUrl && (
            <div className="relative mx-auto aspect-[2/3] w-48 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-zinc-800 md:w-full">
              <Image
                src={posterUrl}
                alt={movie.title}
                fill
                sizes="220px"
                className="object-cover"
              />
            </div>
          )}

          <div className="flex flex-col justify-center space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
                {movie.title}
              </h1>
              {movie.tagline && (
                <p className="mt-1 text-sm italic text-[var(--text-muted)]">
                  “{movie.tagline}”
                </p>
              )}
            </div>

            {/* Metadata Pills */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
              <span className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-500">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                {movie.vote_average.toFixed(1)}
              </span>

              {movie.release_date && (
                <span className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1">
                  <Calendar className="h-4 w-4 text-[var(--text-muted)]" />
                  {movie.release_date}
                </span>
              )}

              {movie.runtime && (
                <span className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1">
                  <Clock className="h-4 w-4 text-[var(--text-muted)]" />
                  {movie.runtime} min
                </span>
              )}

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
                label="Share Movie"
                mediaTitle={movie.title}
                mediaSubtitle={`Movie · ${releaseYear}`}
                sharePath={`/movie/${movie.id}`}
              />

              <WatchlistButton
                tmdbId={movie.id}
                mediaType="movie"
                title={movie.title}
                posterPath={movie.poster_path}
                backdropPath={movie.backdrop_path}
                releaseDate={movie.release_date || undefined}
                voteAverage={movie.vote_average}
              />
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-2">
              {movie.genres.map((g) => (
                <span
                  key={g.id}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]"
                >
                  {g.name}
                </span>
              ))}
            </div>

            <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              {movie.overview || "No overview available for this movie."}
            </p>
          </div>
        </section>

        {/* Cast & Recommendations */}
        <MediaExtras
          cast={movie.credits?.cast}
          recommendations={movie.recommendations?.results}
          mediaType="movie"
        />
      </main>
    </div>
  );
}
