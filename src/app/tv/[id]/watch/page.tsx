import { notFound, redirect } from "next/navigation";
import { MediaExtras } from "@/components/MediaExtras";
import { Navbar } from "@/components/Navbar";
import { TvEpisodeSelector } from "@/components/TvEpisodeSelector";
import { getTodayIsoDate, isTvDetailsUnreleased } from "@/lib/media";
import { getTvDetails, getTvSeasonDetails } from "@/lib/tmdb";

interface TvWatchPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ s?: string; e?: string; t?: string }>;
}

/**
 * Series Watch Page (/tv/[id]/watch):
 * Distraction-free player with synced Episode & Season switcher, minimal metadata strip,
 * and More Like This carousel.
 */
export default async function TvWatchPage({
  params,
  searchParams,
}: TvWatchPageProps) {
  const { id } = await params;
  const query = await searchParams;

  let show;
  try {
    show = await getTvDetails(id);
  } catch {
    notFound();
  }

  const todayIso = getTodayIsoDate();
  if (isTvDetailsUnreleased(show, todayIso)) {
    redirect(`/tv/${show.id}`);
  }

  const regularSeasons = show.seasons.filter((s) => s.season_number > 0);
  const defaultSeason =
    regularSeasons.length > 0
      ? regularSeasons[0].season_number
      : show.seasons[0]?.season_number ?? 1;

  const parsedSeason = Number(query.s);
  const parsedEpisode = Number(query.e);
  const parsedStartAt = Number(query.t);
  const startAt =
    Number.isFinite(parsedStartAt) && parsedStartAt >= 10
      ? Math.floor(parsedStartAt)
      : undefined;
  const initialSeason =
    Number.isInteger(parsedSeason) && parsedSeason >= 0
      ? parsedSeason
      : defaultSeason;
  const initialEpisode =
    Number.isInteger(parsedEpisode) && parsedEpisode >= 1 ? parsedEpisode : 1;

  let initialSeasonDetails = null;
  try {
    initialSeasonDetails = await getTvSeasonDetails(id, initialSeason);
  } catch {
    initialSeasonDetails = null;
  }

  const trailer = show.videos?.results.find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );
  const firstYear = show.first_air_date
    ? show.first_air_date.slice(0, 4)
    : "TBA";
  const seasonLabel = `${show.number_of_seasons} ${
    show.number_of_seasons === 1 ? "Season" : "Seasons"
  }`;

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar activeType="tv" hideOnMobile />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-0 pb-24 sm:space-y-6 sm:px-6 md:pt-4 md:pb-10 lg:px-8">
        <TvEpisodeSelector
          tvId={show.id}
          showName={show.name}
          overview={show.overview}
          posterPath={show.poster_path}
          backdropPath={show.backdrop_path}
          seasons={show.seasons}
          initialSeason={initialSeason}
          initialEpisode={initialEpisode}
          initialSeasonDetails={initialSeasonDetails}
          startAt={startAt}
          todayIso={todayIso}
          releaseDate={show.first_air_date}
          voteAverage={show.vote_average}
          metaText={`${firstYear} · ${seasonLabel}`}
          genres={show.genres}
          trailerKey={trailer?.key}
          shareSubtitle={`${seasonLabel} · Series`}
        />

        <MediaExtras
          recommendations={show.recommendations?.results}
          mediaType="tv"
          showCast={false}
        />
      </main>
    </div>
  );
}
