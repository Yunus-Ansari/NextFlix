import { notFound, redirect } from "next/navigation";
import { MediaExtras } from "@/components/MediaExtras";
import { MinimalWatchBar } from "@/components/MinimalWatchBar";
import { Navbar } from "@/components/Navbar";
import { VidfastPlayer } from "@/components/VidfastPlayer";
import { WatchHistoryTracker } from "@/components/WatchHistoryTracker";
import {
  getMovieEmbedUrl,
  getStreamSources,
  getTmdbImageUrl,
  getTodayIsoDate,
  isMovieDetailsUnreleased,
} from "@/lib/media";
import { getMovieDetails } from "@/lib/tmdb";

interface MovieWatchPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}

/**
 * Movie Watch Page (/movie/[id]/watch):
 * Distraction-free player with minimal title strip and More Like This carousel.
 */
export default async function MovieWatchPage({
  params,
  searchParams,
}: MovieWatchPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const parsedStartAt = Number(query.t);
  const startAt =
    Number.isFinite(parsedStartAt) && parsedStartAt >= 10
      ? Math.floor(parsedStartAt)
      : undefined;

  let movie;
  try {
    movie = await getMovieDetails(id);
  } catch {
    notFound();
  }

  const todayIso = getTodayIsoDate();
  if (isMovieDetailsUnreleased(movie, todayIso)) {
    redirect(`/movie/${movie.id}`);
  }

  const embedUrl = getMovieEmbedUrl(movie.id);
  const sources = getStreamSources({
    mediaType: "movie",
    tmdbId: movie.id,
  });
  const trailer = movie.videos?.results.find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );
  const releaseYear = movie.release_date
    ? movie.release_date.slice(0, 4)
    : "TBA";
  const metaParts = [
    releaseYear,
    movie.runtime ? `${movie.runtime} min` : null,
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar activeType="movie" hideOnMobile />

      <WatchHistoryTracker
        tmdbId={movie.id}
        mediaType="movie"
        title={movie.title}
        posterPath={movie.poster_path}
        backdropPath={movie.backdrop_path}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-0 pb-24 sm:space-y-6 sm:px-6 md:pt-4 md:pb-10 lg:px-8">
        <VidfastPlayer
          embedUrl={embedUrl}
          sources={sources}
          startAt={startAt}
          posterUrl={getTmdbImageUrl(movie.backdrop_path, "w1280")}
          tracking={{
            tmdbId: movie.id,
            mediaType: "movie",
            title: movie.title,
            posterPath: movie.poster_path,
            backdropPath: movie.backdrop_path,
            durationSeconds:
              movie.runtime && movie.runtime > 0 ? movie.runtime * 60 : undefined,
          }}
          title={movie.title}
          subtitle={movie.tagline || `Movie · ${releaseYear}`}
          shareTitle={movie.title}
          shareSubtitle={`Movie · ${releaseYear}`}
          sharePath={`/movie/${movie.id}`}
          backHref={`/movie/${movie.id}`}
          backLabel={`Back to ${movie.title}`}
        />

        <MinimalWatchBar
          tmdbId={movie.id}
          mediaType="movie"
          title={movie.title}
          overview={movie.overview}
          posterPath={movie.poster_path}
          backdropPath={movie.backdrop_path}
          releaseDate={movie.release_date}
          voteAverage={movie.vote_average}
          metaText={metaParts.join(" · ")}
          genres={movie.genres}
          trailerKey={trailer?.key}
          detailsHref={`/movie/${movie.id}`}
          shareSubtitle={`Movie · ${releaseYear}`}
          sharePath={`/movie/${movie.id}`}
        />

        <MediaExtras
          recommendations={movie.recommendations?.results}
          mediaType="movie"
          showCast={false}
        />
      </main>
    </div>
  );
}
