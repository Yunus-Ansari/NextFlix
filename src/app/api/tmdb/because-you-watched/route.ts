import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getTodayIsoDate } from "@/lib/media";
import { connectToDatabase } from "@/lib/mongodb";
import {
  getRecommendations,
  getTvDetails,
  getTvSeasonDetails,
} from "@/lib/tmdb";
import { WatchHistory } from "@/models/WatchHistory";
import { Watchlist } from "@/models/Watchlist";
import type { MediaItem } from "@/types/tmdb";

const MAX_SECTIONS = 3;
const MAX_CONTINUE_WATCHING = 8;

interface HistoryAnchor {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
}

interface ContinueWatchingEntry extends HistoryAnchor {
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  progressSeconds?: number;
  durationSeconds?: number;
  isNextEpisode?: boolean;
}

function isEpisodeReleased(
  airDate: string | null | undefined,
  todayIso: string
): boolean {
  if (!airDate) return false;
  return airDate <= todayIso;
}

async function resolveNextAiredEpisode(
  tmdbId: number,
  currentSeason: number,
  currentEpisode: number,
  todayIso: string
): Promise<{ season: number; episode: number; episodeTitle?: string } | null> {
  try {
    const seasonData = await getTvSeasonDetails(tmdbId, currentSeason);
    const nextInSeason = seasonData.episodes.find(
      (ep) =>
        ep.episode_number === currentEpisode + 1 &&
        isEpisodeReleased(ep.air_date, todayIso)
    );
    if (nextInSeason) {
      return {
        season: currentSeason,
        episode: nextInSeason.episode_number,
        episodeTitle: nextInSeason.name || undefined,
      };
    }

    // End of season — check if there is a next regular season with an aired Episode 1
    const show = await getTvDetails(tmdbId);
    const nextSeasonSummary = show.seasons
      .filter((s) => s.season_number > currentSeason && s.episode_count > 0)
      .sort((a, b) => a.season_number - b.season_number)[0];

    if (!nextSeasonSummary) return null;

    const nextSeasonData = await getTvSeasonDetails(
      tmdbId,
      nextSeasonSummary.season_number
    );
    const firstEp = nextSeasonData.episodes.find(
      (ep) => ep.episode_number >= 1 && isEpisodeReleased(ep.air_date, todayIso)
    );
    if (!firstEp) return null;

    return {
      season: nextSeasonSummary.season_number,
      episode: firstEp.episode_number,
      episodeTitle: firstEp.name || undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Picks up to 3 diverse standout titles from recent watch history:
 * 1) Most recently watched title
 * 2) Most recent title of the opposite media type (movie vs tv), if filtering "all"
 * 3) Next distinct recent title
 */
function pickMainAnchors(history: HistoryAnchor[]): HistoryAnchor[] {
  if (history.length === 0) return [];

  const chosen: HistoryAnchor[] = [history[0]];
  const usedKeys = new Set([`${history[0].mediaType}-${history[0].tmdbId}`]);

  const oppositeType = history[0].mediaType === "movie" ? "tv" : "movie";
  const oppositeMatch = history.find(
    (h) =>
      h.mediaType === oppositeType &&
      !usedKeys.has(`${h.mediaType}-${h.tmdbId}`)
  );
  if (oppositeMatch) {
    chosen.push(oppositeMatch);
    usedKeys.add(`${oppositeMatch.mediaType}-${oppositeMatch.tmdbId}`);
  }

  for (const item of history) {
    if (chosen.length >= MAX_SECTIONS) break;
    const key = `${item.mediaType}-${item.tmdbId}`;
    if (!usedKeys.has(key)) {
      chosen.push(item);
      usedKeys.add(key);
    }
  }

  return chosen;
}

/**
 * GET /api/tmdb/because-you-watched?type=all|movie|tv
 * Single non-blocking personalized endpoint for signed-in users:
 * - Queries WatchHistory & Watchlist in parallel (0 extra round-trips).
 * - Returns Continue Watching, My Watchlist (as MediaItem[]), and up to 3 BYW shelves.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({
        continueWatching: [],
        watchlist: [],
        sections: [],
      });
    }

    const rawType = request.nextUrl.searchParams.get("type") || "all";
    const filterType: "all" | "movie" | "tv" =
      rawType === "movie" || rawType === "tv" ? rawType : "all";

    await connectToDatabase();
    const historyQuery: Record<string, unknown> = { userId: user.id };
    const watchlistQuery: Record<string, unknown> = { userId: user.id };
    if (filterType !== "all") {
      historyQuery.mediaType = filterType;
      watchlistQuery.mediaType = filterType;
    }

    const [recent, savedWatchlist] = await Promise.all([
      WatchHistory.find(historyQuery)
        .sort({ watchedAt: -1 })
        .limit(12)
        .select(
          "tmdbId mediaType title posterPath backdropPath season episode episodeTitle progressSeconds durationSeconds isCompleted"
        )
        .lean(),
      Watchlist.find(watchlistQuery)
        .sort({ addedAt: -1 })
        .limit(20)
        .select(
          "tmdbId mediaType title posterPath backdropPath releaseDate voteAverage"
        )
        .lean(),
    ]);

    const watchlist: MediaItem[] = savedWatchlist.map((w) => ({
      id: w.tmdbId,
      media_type: w.mediaType,
      title: w.mediaType === "movie" ? w.title : undefined,
      name: w.mediaType === "tv" ? w.title : undefined,
      overview: "",
      poster_path: w.posterPath ?? null,
      backdrop_path: w.backdropPath ?? null,
      release_date: w.mediaType === "movie" ? w.releaseDate : undefined,
      first_air_date: w.mediaType === "tv" ? w.releaseDate : undefined,
      vote_average: w.voteAverage ?? 0,
      vote_count: 0,
      popularity: 0,
    }));

    if (recent.length === 0) {
      return NextResponse.json({
        continueWatching: [],
        watchlist,
        sections: [],
      });
    }

    const todayIso = getTodayIsoDate();

    const resolvedContinueWatching = await Promise.all(
      recent.map(async (item): Promise<ContinueWatchingEntry | null> => {
        const isFinished =
          typeof item.durationSeconds === "number" &&
          item.durationSeconds > 0 &&
          typeof item.progressSeconds === "number" &&
          item.progressSeconds > 0 &&
          item.progressSeconds / item.durationSeconds >= 0.92;

        if (!isFinished) {
          return {
            tmdbId: item.tmdbId,
            mediaType: item.mediaType,
            title: item.title,
            posterPath: item.posterPath ?? null,
            backdropPath: item.backdropPath ?? null,
            season: item.season,
            episode: item.episode,
            episodeTitle: item.episodeTitle,
            progressSeconds: item.progressSeconds,
            durationSeconds: item.durationSeconds,
          };
        }

        // Movies that are >= 92% watched leave Continue Watching
        if (item.mediaType !== "tv") return null;

        // TV episodes that are >= 92% watched auto-advance to the next aired episode
        const nextEp = await resolveNextAiredEpisode(
          item.tmdbId,
          item.season ?? 1,
          item.episode ?? 1,
          todayIso
        );
        if (!nextEp) {
          if (!item.isCompleted) {
            WatchHistory.updateOne(
              { _id: item._id },
              { $set: { isCompleted: true } }
            ).catch(() => {});
          }
          return null;
        }
        if (item.isCompleted) {
          WatchHistory.updateOne(
            { _id: item._id },
            { $set: { isCompleted: false } }
          ).catch(() => {});
        }

        return {
          tmdbId: item.tmdbId,
          mediaType: "tv",
          title: item.title,
          posterPath: item.posterPath ?? null,
          backdropPath: item.backdropPath ?? null,
          season: nextEp.season,
          episode: nextEp.episode,
          episodeTitle: nextEp.episodeTitle,
          isNextEpisode: true,
        };
      })
    );

    const continueWatching: ContinueWatchingEntry[] = resolvedContinueWatching
      .filter((entry): entry is ContinueWatchingEntry => entry !== null)
      .slice(0, MAX_CONTINUE_WATCHING);

    const historyAnchors: HistoryAnchor[] = recent.map((item) => ({
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
    }));

    const anchors = pickMainAnchors(historyAnchors);
    const recLists = await Promise.all(
      anchors.map((anchor) =>
        getRecommendations(anchor.mediaType, anchor.tmdbId).catch(
          () => [] as MediaItem[]
        )
      )
    );

    const excludedKeys = new Set(
      historyAnchors.map((h) => `${h.mediaType}-${h.tmdbId}`)
    );

    const sections: Array<{
      source: HistoryAnchor;
      recommendations: MediaItem[];
    }> = [];

    anchors.forEach((anchor, idx) => {
      const uniqueRecs: MediaItem[] = [];
      for (const rec of recLists[idx]) {
        const recType = rec.media_type ?? anchor.mediaType;
        if (filterType !== "all" && recType !== filterType) continue;
        const key = `${recType}-${rec.id}`;
        if (excludedKeys.has(key)) continue;
        excludedKeys.add(key);
        uniqueRecs.push({ ...rec, media_type: recType });
      }

      if (uniqueRecs.length >= 2) {
        sections.push({
          source: anchor,
          recommendations: uniqueRecs,
        });
      }
    });

    return NextResponse.json({ continueWatching, watchlist, sections });
  } catch (error) {
    console.error("GET /api/tmdb/because-you-watched error:", error);
    return NextResponse.json({
      continueWatching: [],
      watchlist: [],
      sections: [],
    });
  }
}
