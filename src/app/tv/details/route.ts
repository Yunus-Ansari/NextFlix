import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  formatReleaseDate,
  getTmdbImageUrl,
  getTodayIsoDate,
  isMovieDetailsUnreleased,
  isTvDetailsUnreleased,
} from "@/lib/media";
import { connectToDatabase } from "@/lib/mongodb";
import { getMovieDetails, getTvDetails, getTvSeasonDetails } from "@/lib/tmdb";
import {
  escHtml,
  renderTvCard,
  renderTvDocument,
  safeJson,
  tvHtmlResponse,
} from "@/lib/tvHtml";
import { Watchlist } from "@/models/Watchlist";

export const dynamic = "force-dynamic";

/**
 * GET /tv/details?type=movie|tv&id=...&season=...
 * Lightweight plain-HTML details page with Watch Now, My List toggle, and Season/Episode picker.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mediaType = searchParams.get("type") === "tv" ? "tv" : "movie";
  const id = (searchParams.get("id") || "").trim();
  const parsedSeason = Number(searchParams.get("season") || "0");
  const todayIso = getTodayIsoDate();

  if (!/^\d+$/.test(id)) {
    return tvHtmlResponse(
      renderTvDocument({
        title: "Not Found",
        activeTab: "",
        user: null,
        bodyHtml: `<div class="tv-msg tv-msg-err">Invalid title ID.</div><p><a class="tv-btn tv-btn-primary" href="/tv" data-tv-autofocus="true">Back to Home</a></p>`,
        backMode: "history",
      }),
      404
    );
  }

  const user = await getCurrentUser().catch(() => null);
  let isSaved = false;
  if (user) {
    try {
      await connectToDatabase();
      const found = await Watchlist.exists({
        userId: user.id,
        tmdbId: Number(id),
        mediaType,
      });
      isSaved = Boolean(found);
    } catch {
      isSaved = false;
    }
  }

  try {
    if (mediaType === "movie") {
      const movie = await getMovieDetails(id);
      const unreleased = isMovieDetailsUnreleased(movie, todayIso);
      const poster = getTmdbImageUrl(movie.poster_path, "w300");
      const year = movie.release_date ? movie.release_date.slice(0, 4) : "TBA";
      const recs = (movie.recommendations?.results || [])
        .filter((r) => r.poster_path)
        .slice(0, 8);

      const watchlistPayload = {
        tmdbId: movie.id,
        mediaType: "movie",
        title: movie.title,
        posterPath: movie.poster_path,
        backdropPath: movie.backdrop_path,
        releaseDate: movie.release_date || undefined,
        voteAverage: movie.vote_average,
      };

      let bodyHtml =
        `<div class="tv-detail-card"><div class="tv-detail-table">` +
        `<div class="tv-detail-poster"><div class="tv-poster-box">` +
        (poster
          ? `<img src="${escHtml(poster)}" alt="${escHtml(movie.title)}" />`
          : `<div class="tv-poster-empty">${escHtml(movie.title)}</div>`) +
        `</div></div>` +
        `<div class="tv-detail-info">` +
        `<h1 class="tv-detail-title">${escHtml(movie.title)}</h1>` +
        `<div class="tv-meta-row">` +
        `<span class="tv-chip">Movie</span>` +
        `<span class="tv-chip">${escHtml(unreleased ? formatReleaseDate(movie.release_date) : year)}</span>` +
        (movie.runtime ? `<span class="tv-chip">${movie.runtime} min</span>` : "") +
        (movie.vote_average > 0
          ? `<span class="tv-chip tv-chip-gold">&#9733; ${movie.vote_average.toFixed(1)}</span>`
          : "") +
        `</div>` +
        `<p class="tv-overview">${escHtml(movie.overview || "No overview available.")}</p>` +
        `<div>` +
        (!unreleased
          ? `<a class="tv-btn tv-btn-primary" href="/tv/watch?type=movie&id=${movie.id}" data-tv-autofocus="true">&#9654; Watch Now</a>`
          : `<span class="tv-chip">Coming ${escHtml(formatReleaseDate(movie.release_date))}</span>`) +
        `<button class="tv-btn" id="tv-wl-btn" type="button" data-saved="${isSaved ? "1" : "0"}">${isSaved ? "&#10003; In My List" : "+ My List"}</button>` +
        `<a class="tv-btn" href="/tv">&#8592; Back Home</a>` +
        `</div></div></div></div>`;

      if (recs.length > 0) {
        bodyHtml +=
          `<section class="tv-section"><div class="tv-section-head"><h2 class="tv-section-title">More Like This</h2></div><div class="tv-row">` +
          recs
            .map((r) =>
              renderTvCard({
                id: r.id,
                mediaType: "movie",
                title: r.title || r.name || "Untitled",
                posterPath: r.poster_path,
                year: (r.release_date || "").slice(0, 4),
                rating: r.vote_average,
              })
            )
            .join("") +
          `</div></section>`;
      }

      return tvHtmlResponse(
        renderTvDocument({
          title: movie.title,
          activeTab: "movie",
          user,
          bodyHtml,
          backMode: "history",
          extraScript: buildWatchlistScript(watchlistPayload, Boolean(user)),
        })
      );
    }

    // TV Series details + Season/Episode picker
    const show = await getTvDetails(id);
    const unreleased = isTvDetailsUnreleased(show, todayIso);
    const poster = getTmdbImageUrl(show.poster_path, "w300");
    const year = show.first_air_date ? show.first_air_date.slice(0, 4) : "TBA";
    const seasons = show.seasons
      .filter((s) => s.season_number > 0)
      .sort((a, b) => a.season_number - b.season_number);
    const defaultSeason = seasons.length > 0 ? seasons[0].season_number : show.seasons[0]?.season_number ?? 1;
    const selectedSeason =
      searchParams.has("season") && Number.isInteger(parsedSeason) && parsedSeason >= 0
        ? parsedSeason
        : defaultSeason;

    const seasonDetails = await getTvSeasonDetails(id, selectedSeason).catch(() => null);
    const episodes = seasonDetails?.episodes || [];
    const recs = (show.recommendations?.results || [])
      .filter((r) => r.poster_path)
      .slice(0, 8);

    const watchlistPayload = {
      tmdbId: show.id,
      mediaType: "tv",
      title: show.name,
      posterPath: show.poster_path,
      backdropPath: show.backdrop_path,
      releaseDate: show.first_air_date || undefined,
      voteAverage: show.vote_average,
    };

    let bodyHtml =
      `<div class="tv-detail-card"><div class="tv-detail-table">` +
      `<div class="tv-detail-poster"><div class="tv-poster-box">` +
      (poster
        ? `<img src="${escHtml(poster)}" alt="${escHtml(show.name)}" />`
        : `<div class="tv-poster-empty">${escHtml(show.name)}</div>`) +
      `</div></div>` +
      `<div class="tv-detail-info">` +
      `<h1 class="tv-detail-title">${escHtml(show.name)}</h1>` +
      `<div class="tv-meta-row">` +
      `<span class="tv-chip">Series</span>` +
      `<span class="tv-chip">${escHtml(year)}</span>` +
      `<span class="tv-chip">${show.number_of_seasons} ${show.number_of_seasons === 1 ? "Season" : "Seasons"}</span>` +
      (show.vote_average > 0
        ? `<span class="tv-chip tv-chip-gold">&#9733; ${show.vote_average.toFixed(1)}</span>`
        : "") +
      `</div>` +
      `<p class="tv-overview">${escHtml(show.overview || "No overview available.")}</p>` +
      `<div>` +
      (!unreleased
        ? `<a class="tv-btn tv-btn-primary" href="/tv/watch?type=tv&id=${show.id}&s=${selectedSeason}&e=1" data-tv-autofocus="true">&#9654; Watch S${selectedSeason} E1</a>`
        : `<span class="tv-chip">Coming Soon</span>`) +
      `<button class="tv-btn" id="tv-wl-btn" type="button" data-saved="${isSaved ? "1" : "0"}">${isSaved ? "&#10003; In My List" : "+ My List"}</button>` +
      `<a class="tv-btn" href="/tv?tab=tv">&#8592; Series</a>` +
      `</div></div></div></div>`;

    if (!unreleased && seasons.length > 0) {
      bodyHtml += `<section class="tv-section"><div class="tv-section-head"><h2 class="tv-section-title">Seasons</h2></div><div>`;
      bodyHtml += seasons
        .map(
          (s) =>
            `<a class="tv-btn tv-btn-sm${s.season_number === selectedSeason ? " tv-btn-active" : ""}" href="/tv/details?type=tv&id=${show.id}&season=${s.season_number}">Season ${s.season_number} (${s.episode_count})</a>`
        )
        .join("");
      bodyHtml += `</div></section>`;
    }

    if (!unreleased && episodes.length > 0) {
      bodyHtml +=
        `<section class="tv-section"><div class="tv-section-head"><h2 class="tv-section-title">Season ${selectedSeason} Episodes</h2><span class="tv-section-sub">${episodes.length} episodes</span></div><div class="tv-ep-list">` +
        episodes
          .map(
            (ep) =>
              `<div class="tv-ep-item"><a class="tv-ep-card" href="/tv/watch?type=tv&id=${show.id}&s=${selectedSeason}&e=${ep.episode_number}">` +
              `<div class="tv-ep-num">Episode ${ep.episode_number}</div>` +
              `<div class="tv-ep-name">${escHtml(ep.name || `Episode ${ep.episode_number}`)}</div>` +
              `<div class="tv-ep-meta">${escHtml(ep.runtime ? `${ep.runtime} min` : ep.air_date || "")}</div>` +
              `</a></div>`
          )
          .join("") +
        `</div></section>`;
    }

    if (recs.length > 0) {
      bodyHtml +=
        `<section class="tv-section"><div class="tv-section-head"><h2 class="tv-section-title">More Like This</h2></div><div class="tv-row">` +
        recs
          .map((r) =>
            renderTvCard({
              id: r.id,
              mediaType: "tv",
              title: r.name || r.title || "Untitled",
              posterPath: r.poster_path,
              year: (r.first_air_date || "").slice(0, 4),
              rating: r.vote_average,
            })
          )
          .join("") +
        `</div></section>`;
    }

    return tvHtmlResponse(
      renderTvDocument({
        title: show.name,
        activeTab: "tv",
        user,
        bodyHtml,
        backMode: "history",
        extraScript: buildWatchlistScript(watchlistPayload, Boolean(user)),
      })
    );
  } catch (error) {
    console.error("GET /tv/details error:", error);
    return tvHtmlResponse(
      renderTvDocument({
        title: "Error",
        activeTab: "",
        user,
        bodyHtml: `<div class="tv-msg tv-msg-err">Could not load details.</div><p><a class="tv-btn tv-btn-primary" href="/tv" data-tv-autofocus="true">Back Home</a></p>`,
        backMode: "history",
      }),
      500
    );
  }
}

function buildWatchlistScript(payload: Record<string, unknown>, signedIn: boolean): string {
  return (
    `(function(){` +
    `var btn=document.getElementById('tv-wl-btn');if(!btn)return;` +
    `btn.addEventListener('click',function(){` +
    (!signedIn
      ? `window.location.href='/tv/login';return;`
      : `var x=new XMLHttpRequest();x.open('POST','/api/watchlist',true);x.setRequestHeader('Content-Type','application/json');` +
        `x.onreadystatechange=function(){if(x.readyState===4&&x.status===200){try{var d=JSON.parse(x.responseText);btn.setAttribute('data-saved',d.saved?'1':'0');btn.innerHTML=d.saved?'&#10003; In My List':'+ My List';}catch(e){}}};` +
        `x.send(${safeJson(JSON.stringify(payload))});`) +
    `});})();`
  );
}
