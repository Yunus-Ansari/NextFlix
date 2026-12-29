import { notFound } from "next/navigation";
import { MediaDetailsHero } from "@/components/MediaDetailsHero";
import { MediaExtras } from "@/components/MediaExtras";
import { Navbar } from "@/components/Navbar";
import { SelectedSeasonProvider } from "@/components/SelectedSeason";
import { TvEpisodesPanel } from "@/components/TvEpisodesPanel";
import {
  formatLanguageName,
  getTodayIsoDate,
  isTvDetailsUnreleased,
} from "@/lib/media";
import { getTvDetails, getTvSeasonDetails } from "@/lib/tmdb";

interface TvPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Series Details Page (/tv/[id]):
 * Showcases series backdrop, overview, trailer modal, Season & Episode browser
 * (clicking any episode launches /tv/[id]/watch), cast, and More Like This.
 */
export default async function TvPage({ params }: TvPageProps) {
  const { id } = await params;

  let show;
  try {
    show = await getTvDetails(id);
  } catch {
    notFound();
  }

  const todayIso = getTodayIsoDate();
  const unreleased = isTvDetailsUnreleased(show, todayIso);

  const regularSeasons = show.seasons.filter((s) => s.season_number > 0);
  const defaultSeason =
    regularSeasons.length > 0
      ? regularSeasons[0].season_number
      : show.seasons[0]?.season_number ?? 1;

  let initialSeasonDetails = null;
  if (!unreleased) {
    try {
      initialSeasonDetails = await getTvSeasonDetails(id, defaultSeason);
    } catch {
      initialSeasonDetails = null;
    }
  }

  const lastAired = show.last_episode_to_air;

  const trailer = show.videos?.results.find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar activeType="tv" />

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        <SelectedSeasonProvider>
          <MediaDetailsHero
            tmdbId={show.id}
            mediaType="tv"
            title={show.name}
            tagline={show.tagline}
            overview={show.overview}
            posterPath={show.poster_path}
            backdropPath={show.backdrop_path}
            releaseDate={show.first_air_date}
            todayIso={todayIso}
            unreleased={unreleased}
            voteAverage={show.vote_average}
            seasonCount={show.number_of_seasons}
            episodeCount={show.number_of_episodes}
            language={formatLanguageName(
              show.original_language,
              show.spoken_languages
            )}
            genres={show.genres}
            trailerKey={trailer?.key}
            watchHref={`/tv/${show.id}/watch?s=${defaultSeason}&e=1`}
            seasons={show.seasons.map(({ season_number, episode_count }) => ({
              season_number,
              episode_count,
            }))}
            lastAired={
              lastAired?.season_number !== undefined &&
              lastAired.episode_number !== undefined
                ? {
                    season: lastAired.season_number,
                    episode: lastAired.episode_number,
                  }
                : null
            }
            backHref="/?type=tv"
            backLabel="Back to Series"
            sharePath={`/tv/${show.id}`}
          />

          {!unreleased && (
            <TvEpisodesPanel
              tvId={show.id}
              seasons={show.seasons}
              initialSeason={defaultSeason}
              initialSeasonDetails={initialSeasonDetails}
              mode="details"
            />
          )}
        </SelectedSeasonProvider>

        <MediaExtras
          cast={show.credits?.cast}
          recommendations={show.recommendations?.results}
          mediaType="tv"
        />
      </main>
    </div>
  );
}
