import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getMediaDisplayInfo } from "@/lib/media";
import { connectToDatabase } from "@/lib/mongodb";
import { discoverMedia, getTrending, searchMedia } from "@/lib/tmdb";
import {
  escHtml,
  renderTvCard,
  renderTvDocument,
  tvHtmlResponse,
  type TvCardData,
} from "@/lib/tvHtml";
import { WatchHistory } from "@/models/WatchHistory";
import { Watchlist } from "@/models/Watchlist";
import type { MediaItem } from "@/types/tmdb";

export const dynamic = "force-dynamic";

function toCardData(item: MediaItem, forcedType?: "movie" | "tv"): TvCardData {
  const info = getMediaDisplayInfo(item);
  return {
    id: item.id,
    mediaType: forcedType ?? info.type,
    title: info.title,
    posterPath: item.poster_path,
    year: info.year,
    rating: item.vote_average,
  };
}

function renderGridSection(
  title: string,
  cards: TvCardData[],
  opts?: { sub?: string; autofocusFirst?: boolean; row?: boolean }
): string {
  if (cards.length === 0) return "";
  const containerClass = opts?.row ? "tv-row" : "tv-grid";
  const items = cards
    .map((c, idx) => renderTvCard(c, Boolean(opts?.autofocusFirst && idx === 0)))
    .join("");
  return (
    `<section class="tv-section">` +
    `<div class="tv-section-head">` +
    `<h2 class="tv-section-title">${escHtml(title)}</h2>` +
    (opts?.sub ? `<span class="tv-section-sub">${escHtml(opts.sub)}</span>` : "") +
    `</div>` +
    `<div class="${containerClass}">${items}</div>` +
    `</section>`
  );
}

/**
 * GET /tv — Ultra-light plain-HTML/CSS/ES5-JS TV & Projector mode.
 * Zero Tailwind v4, zero React hydration, zero blur/gradients/auto-playing trailers.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawTab = (searchParams.get("tab") || "home").toLowerCase();
  const tab =
    rawTab === "movie" ||
    rawTab === "tv" ||
    rawTab === "search" ||
    rawTab === "history" ||
    rawTab === "watchlist"
      ? rawTab
      : "home";
  const query = (searchParams.get("q") || "").trim();
  const page = Math.max(1, Math.min(20, Number(searchParams.get("page") || "1") || 1));

  const user = await getCurrentUser().catch(() => null);
  let bodyHtml = "";

  try {
    if (tab === "search") {
      bodyHtml +=
        `<form class="tv-search-bar" method="get" action="/tv">` +
        `<input type="hidden" name="tab" value="search" />` +
        `<div class="tv-search-input-cell"><input class="tv-input" type="search" name="q" value="${escHtml(query)}" placeholder="Search movies or TV series..." data-tv-autofocus="true" /></div>` +
        `<div class="tv-search-btn-cell"><button class="tv-btn tv-btn-primary" type="submit" style="margin:0">Search</button></div>` +
        `</form>`;

      if (query) {
        const res = await searchMedia({ query, type: "all", page });
        const cards = res.results
          .filter((r) => r.media_type === "movie" || r.media_type === "tv" || r.title || r.name)
          .slice(0, 18)
          .map((item) => toCardData(item));

        if (cards.length > 0) {
          bodyHtml += renderGridSection(`Results for "${query}"`, cards, {
            sub: `Page ${page}`,
          });
          bodyHtml += renderPager("search", page, res.total_pages, query);
        } else {
          bodyHtml += `<div class="tv-msg">No titles found for "${escHtml(query)}". Try another keyword.</div>`;
        }
      } else {
        const trending = await getTrending("all", "week", 1);
        bodyHtml += renderGridSection(
          "Popular Right Now",
          trending.results.slice(0, 12).map((i) => toCardData(i))
        );
      }
    } else if (tab === "history") {
      if (!user) {
        bodyHtml +=
          `<div class="tv-detail-card">` +
          `<h2 class="tv-detail-title" style="font-size:20px">Sign in to sync Continue Watching</h2>` +
          `<p class="tv-overview">Your watch history and resume positions sync automatically across web, phone, desktop, and TV Lite.</p>` +
          `<a class="tv-btn tv-btn-primary" href="/tv/login" data-tv-autofocus="true">Sign In</a>` +
          `</div>`;
      } else {
        await connectToDatabase();
        const rows = await WatchHistory.find({ userId: user.id })
          .sort({ watchedAt: -1 })
          .limit(30)
          .lean();

        const cards: TvCardData[] = rows.map((row) => {
          const isTv = row.mediaType === "tv";
          const epMeta = isTv
            ? `S${row.season ?? 1} E${row.episode ?? 1}${row.episodeTitle ? ` · ${row.episodeTitle}` : ""}`
            : "Movie";
          const href = isTv
            ? `/tv/watch?type=tv&id=${row.tmdbId}&s=${row.season ?? 1}&e=${row.episode ?? 1}`
            : `/tv/watch?type=movie&id=${row.tmdbId}`;
          return {
            id: row.tmdbId,
            mediaType: row.mediaType,
            title: row.title,
            posterPath: row.posterPath,
            subLabel: epMeta,
            href,
          };
        });

        bodyHtml +=
          cards.length > 0
            ? renderGridSection("Watch History", cards, {
                sub: `${cards.length} items`,
                autofocusFirst: true,
              })
            : `<div class="tv-msg">Nothing watched yet. Pick a movie or series from Home to start watching.</div>`;
      }
    } else if (tab === "watchlist") {
      if (!user) {
        bodyHtml +=
          `<div class="tv-detail-card">` +
          `<h2 class="tv-detail-title" style="font-size:20px">Sign in to view My List</h2>` +
          `<p class="tv-overview">Save movies and shows to watch later on your projector or phone.</p>` +
          `<a class="tv-btn tv-btn-primary" href="/tv/login" data-tv-autofocus="true">Sign In</a>` +
          `</div>`;
      } else {
        await connectToDatabase();
        const rows = await Watchlist.find({ userId: user.id })
          .sort({ addedAt: -1 })
          .limit(36)
          .lean();
        const cards: TvCardData[] = rows.map((row) => ({
          id: row.tmdbId,
          mediaType: row.mediaType,
          title: row.title,
          posterPath: row.posterPath,
          year: row.releaseDate ? row.releaseDate.slice(0, 4) : "",
          rating: row.voteAverage,
        }));
        bodyHtml +=
          cards.length > 0
            ? renderGridSection("My List", cards, {
                sub: `${cards.length} saved`,
                autofocusFirst: true,
              })
            : `<div class="tv-msg">Your list is empty. Open any title and press Add to My List.</div>`;
      }
    } else if (tab === "movie" || tab === "tv") {
      const data = await discoverMedia({
        type: tab,
        sortBy: "popularity.desc",
        page,
      });
      const cards = data.results.slice(0, 18).map((item) => toCardData(item, tab));
      bodyHtml += renderGridSection(
        tab === "movie" ? "Popular Movies" : "Popular TV Series",
        cards,
        { sub: `Page ${page}`, autofocusFirst: true }
      );
      bodyHtml += renderPager(tab, page, data.total_pages);
    } else {
      // Home: Continue Watching (if signed in) + Trending + Popular Movies + Popular Series
      let continueCards: TvCardData[] = [];
      if (user) {
        try {
          await connectToDatabase();
          const hist = await WatchHistory.find({ userId: user.id })
            .sort({ watchedAt: -1 })
            .limit(8)
            .lean();
          continueCards = hist.map((row) => {
            const isTv = row.mediaType === "tv";
            return {
              id: row.tmdbId,
              mediaType: row.mediaType,
              title: row.title,
              posterPath: row.posterPath,
              subLabel: isTv
                ? `Resume S${row.season ?? 1} E${row.episode ?? 1}`
                : "Resume Movie",
              href: isTv
                ? `/tv/watch?type=tv&id=${row.tmdbId}&s=${row.season ?? 1}&e=${row.episode ?? 1}`
                : `/tv/watch?type=movie&id=${row.tmdbId}`,
            };
          });
        } catch {
          continueCards = [];
        }
      }

      const [trending, movies, shows] = await Promise.all([
        getTrending("all", "day", 1),
        discoverMedia({ type: "movie", sortBy: "popularity.desc", page: 1 }),
        discoverMedia({ type: "tv", sortBy: "popularity.desc", page: 1 }),
      ]);

      bodyHtml +=
        `<form class="tv-search-bar" method="get" action="/tv">` +
        `<input type="hidden" name="tab" value="search" />` +
        `<div class="tv-search-input-cell"><input class="tv-input" type="search" name="q" placeholder="Quick search movies or series..." /></div>` +
        `<div class="tv-search-btn-cell"><button class="tv-btn tv-btn-primary" type="submit" style="margin:0">Search</button></div>` +
        `</form>`;

      let focused = false;
      if (continueCards.length > 0) {
        bodyHtml += renderGridSection("Continue Watching", continueCards, {
          row: true,
          autofocusFirst: true,
        });
        focused = true;
      }

      bodyHtml += renderGridSection(
        "Trending Today",
        trending.results.slice(0, 12).map((i) => toCardData(i)),
        { autofocusFirst: !focused }
      );
      bodyHtml += renderGridSection(
        "Popular Movies",
        movies.results.slice(0, 12).map((i) => toCardData(i, "movie")),
        { row: true }
      );
      bodyHtml += renderGridSection(
        "Popular TV Series",
        shows.results.slice(0, 12).map((i) => toCardData(i, "tv")),
        { row: true }
      );
    }
  } catch (error) {
    console.error("GET /tv error:", error);
    bodyHtml += `<div class="tv-msg tv-msg-err">Could not load titles right now. Please press Retry below.</div><p><a class="tv-btn tv-btn-primary" href="/tv">Retry</a></p>`;
  }

  return tvHtmlResponse(
    renderTvDocument({
      title:
        tab === "movie"
          ? "Movies"
          : tab === "tv"
          ? "Series"
          : tab === "search"
          ? "Search"
          : tab === "history"
          ? "History"
          : tab === "watchlist"
          ? "My List"
          : "Home",
      activeTab: tab,
      user,
      bodyHtml,
      backMode: "nav",
    })
  );
}

function renderPager(tab: string, page: number, totalPages: number, query?: string): string {
  const maxPage = Math.min(totalPages || 1, 20);
  if (maxPage <= 1) return "";
  const qPart = query ? `&q=${encodeURIComponent(query)}` : "";
  const prev =
    page > 1
      ? `<a class="tv-btn" href="/tv?tab=${tab}${qPart}&page=${page - 1}">&#8592; Prev Page</a>`
      : "";
  const next =
    page < maxPage
      ? `<a class="tv-btn tv-btn-primary" href="/tv?tab=${tab}${qPart}&page=${page + 1}">Next Page &#8594;</a>`
      : "";
  return `<div class="tv-pager">${prev}<span class="tv-chip">Page ${page} / ${maxPage}</span>${next}</div>`;
}
