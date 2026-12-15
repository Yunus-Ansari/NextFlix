import { notFound } from "next/navigation";
import { MediaDetailsHero } from "@/components/MediaDetailsHero";
import { MediaExtras } from "@/components/MediaExtras";
import { Navbar } from "@/components/Navbar";
import {
  formatLanguageName,
  getTodayIsoDate,
  isMovieDetailsUnreleased,
} from "@/lib/media";
import { getMovieDetails } from "@/lib/tmdb";

interface MoviePageProps {
  params: Promise<{ id: string }>;
}

/**
 * Movie Details Page (/movie/[id]):
 * Showcases synopsis, trailer modal, cast, watchlist/share, and Watch Now CTA
 * without loading any video iframe until the user enters /watch.
 */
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
  const trailer = movie.videos?.results.find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar activeType="movie" />

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        <MediaDetailsHero
          tmdbId={movie.id}
          mediaType="movie"
          title={movie.title}
          tagline={movie.tagline}
          overview={movie.overview}
          posterPath={movie.poster_path}
          backdropPath={movie.backdrop_path}
          releaseDate={movie.release_date}
          todayIso={todayIso}
          unreleased={unreleased}
          voteAverage={movie.vote_average}
          runtimeMinutes={movie.runtime}
          language={formatLanguageName(
            movie.original_language,
            movie.spoken_languages
          )}
          genres={movie.genres}
          trailerKey={trailer?.key}
          watchHref={`/movie/${movie.id}/watch`}
          backHref="/"
          backLabel="Back to Browse"
          sharePath={`/movie/${movie.id}`}
        />

        <MediaExtras
          cast={movie.credits?.cast}
          recommendations={movie.recommendations?.results}
          mediaType="movie"
        />
      </main>
    </div>
  );
}
