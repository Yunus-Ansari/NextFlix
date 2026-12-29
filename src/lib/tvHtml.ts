import type { AuthUser } from "@/lib/auth";
import { getTmdbImageUrl } from "@/lib/media";

/** Escapes text safely for server-rendered plain HTML responses. */
export function escHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escapes JSON for safe inline <script> embedding. */
export function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/**
 * Legacy-safe CSS (works on Android 5.0 / Chrome 37 through modern browsers).
 * Zero @layer, oklch(), color-mix(), backdrop-filter, blur, radial-gradient, dvh, or aspect-ratio.
 */
const TV_LITE_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#0a0a0f;color:#f5f5f7;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.4;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button,input,select{font-family:inherit;font-size:inherit;color:inherit}
img{display:block;border:0;max-width:100%}
.tv-wrap{max-width:1280px;margin:0 auto;padding:0 16px 36px}
.tv-nav{background:#12121a;border-bottom:1px solid #262633;padding:10px 16px;position:sticky;top:0;z-index:20}
.tv-nav-inner{max-width:1280px;margin:0 auto;display:table;width:100%}
.tv-brand-cell,.tv-links-cell,.tv-user-cell{display:table-cell;vertical-align:middle}
.tv-brand{font-size:19px;font-weight:bold;letter-spacing:-0.3px;color:#ffffff;white-space:nowrap;display:inline-block;padding:4px 8px;border-radius:8px;border:2px solid transparent;cursor:pointer}
.tv-brand:focus{background:#1a1a25}
.tv-brand span{color:#f43f5e}
.tv-brand-badge{font-size:10px;font-weight:bold;text-transform:uppercase;background:#262633;color:#fda4af;padding:2px 6px;border-radius:4px;margin-left:6px;vertical-align:middle;letter-spacing:0.6px}
.tv-brand-reload{color:#94a3b8;font-size:13px;margin-left:5px;vertical-align:middle}
.tv-links{white-space:nowrap;padding-left:12px}
.tv-link{display:inline-block;padding:8px 14px;margin:2px 3px 2px 0;border-radius:8px;font-size:14px;font-weight:bold;color:#cbd5e1;background:#1a1a25;border:2px solid transparent}
.tv-link.active{background:#f43f5e;color:#ffffff}
.tv-user-cell{text-align:right;white-space:nowrap}
.tv-user-btn{display:inline-block;padding:8px 14px;border-radius:8px;font-size:13px;font-weight:bold;background:#1a1a25;color:#f5f5f7;border:2px solid #2d2d3d}
.tv-section{margin-top:22px}
.tv-section-head{display:table;width:100%;margin-bottom:10px}
.tv-section-title{display:table-cell;font-size:18px;font-weight:bold;color:#ffffff;vertical-align:middle;margin:0}
.tv-section-sub{display:table-cell;text-align:right;font-size:12px;color:#94a3b8;vertical-align:middle}
.tv-grid{margin:0 -6px;font-size:0}
.tv-grid-item{display:inline-block;vertical-align:top;width:16.666%;padding:6px;font-size:14px}
@media (max-width:1100px){.tv-grid-item{width:20%}}
@media (max-width:820px){.tv-grid-item{width:25%}.tv-links-cell{display:block;padding:8px 0 0}.tv-brand-cell,.tv-user-cell{display:inline-block;width:50%}.tv-links{padding-left:0;overflow-x:auto}}
@media (max-width:560px){.tv-grid-item{width:50%}}
.tv-card{display:block;background:#14141e;border:2px solid #232332;border-radius:10px;overflow:hidden}
.tv-poster-box{position:relative;width:100%;padding-bottom:148%;background:#1e1e2b;overflow:hidden}
.tv-poster-box img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.tv-poster-empty{position:absolute;top:42%;left:8px;right:8px;text-align:center;font-size:12px;color:#94a3b8}
.tv-poster-box img+.tv-poster-empty,.tv-poster-box img.tv-img-failed{display:none}
.tv-poster-box img.tv-img-failed+.tv-poster-empty{display:block}
.tv-badge{position:absolute;top:6px;right:6px;background:#000000;background:rgba(0,0,0,0.82);color:#fbbf24;font-size:11px;font-weight:bold;padding:2px 6px;border-radius:4px}
.tv-type{position:absolute;top:6px;left:6px;background:#000000;background:rgba(0,0,0,0.82);color:#e2e8f0;font-size:10px;font-weight:bold;text-transform:uppercase;padding:2px 6px;border-radius:4px}
.tv-card-body{padding:8px 9px}
.tv-card-title{font-size:13px;font-weight:bold;color:#f5f5f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0}
.tv-card-meta{font-size:11px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.tv-row{overflow-x:auto;white-space:nowrap;padding:6px 4px 10px;margin:0 -4px}
.tv-row .tv-grid-item{width:170px;white-space:normal}
.tv-search-bar{margin-top:18px;background:#14141e;border:1px solid #262633;border-radius:10px;padding:12px;display:table;width:100%}
.tv-search-input-cell{display:table-cell;width:100%;padding-right:8px;vertical-align:middle}
.tv-search-btn-cell{display:table-cell;white-space:nowrap;vertical-align:middle}
.tv-input{width:100%;padding:11px 14px;border-radius:8px;border:2px solid #2d2d3d;background:#0d0d14;color:#ffffff;font-size:15px}
.tv-btn{display:inline-block;padding:10px 18px;border-radius:8px;border:2px solid #2d2d3d;background:#1a1a25;color:#f5f5f7;font-weight:bold;font-size:14px;cursor:pointer;margin:0 6px 6px 0}
.tv-btn-primary{background:#f43f5e;border-color:#f43f5e;color:#ffffff}
.tv-btn-active{background:#f43f5e;border-color:#f43f5e;color:#ffffff}
.tv-btn-sm{padding:7px 12px;font-size:13px}
.tv-pager{margin:18px 0 8px;text-align:center}
.tv-detail-card{margin-top:18px;background:#14141e;border:1px solid #262633;border-radius:12px;padding:16px}
.tv-detail-table{display:table;width:100%}
.tv-detail-poster{display:table-cell;width:190px;vertical-align:top;padding-right:18px}
.tv-detail-info{display:table-cell;vertical-align:top}
@media (max-width:680px){.tv-detail-poster,.tv-detail-info{display:block;width:100%;padding-right:0}.tv-detail-poster{max-width:160px;margin-bottom:14px}}
.tv-detail-title{font-size:26px;font-weight:bold;margin:0 0 8px;color:#ffffff}
.tv-meta-row{margin-bottom:10px;font-size:13px;color:#cbd5e1}
.tv-chip{display:inline-block;padding:3px 9px;border-radius:6px;background:#1e1e2b;color:#e2e8f0;font-size:12px;font-weight:bold;margin:0 6px 6px 0}
.tv-chip-gold{color:#fbbf24}
.tv-overview{font-size:14px;line-height:1.55;color:#cbd5e1;margin:8px 0 16px;max-width:760px}
.tv-ep-list{margin:0 -6px;font-size:0}
.tv-ep-item{display:inline-block;vertical-align:top;width:33.333%;padding:6px;font-size:14px}
@media (max-width:900px){.tv-ep-item{width:50%}}
@media (max-width:560px){.tv-ep-item{width:100%}}
.tv-ep-card{display:block;background:#1a1a25;border:2px solid #262633;border-radius:8px;padding:10px 12px}
.tv-ep-card.active{border-color:#f43f5e;background:#2a141d}
.tv-ep-num{font-size:11px;font-weight:bold;color:#fda4af;text-transform:uppercase;margin-bottom:2px}
.tv-ep-name{font-size:14px;font-weight:bold;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tv-ep-meta{font-size:11px;color:#94a3b8;margin-top:3px}
.tv-player-bar{margin-top:14px;background:#14141e;border:1px solid #262633;border-bottom:0;border-radius:10px 10px 0 0;padding:10px 12px}
.tv-player-title{font-size:16px;font-weight:bold;color:#ffffff;margin:0 0 8px}
.tv-player-frame-wrap{position:relative;width:100%;padding-bottom:56.25%;background:#000000;border:0;border-radius:0}
.tv-player-frame{position:absolute;top:0;left:0;width:100%;height:100%;border:0;background:#000000}
body[data-tv-page="watch"] .tv-nav{position:static}
.tv-sources{margin-top:8px}
.tv-msg{background:#1a1a25;border:1px solid #2d2d3d;color:#cbd5e1;border-radius:8px;padding:12px 14px;font-size:14px;margin-top:12px}
.tv-msg-err{border-color:#f43f5e;color:#fda4af;background:#261219}
.tv-msg-ok{border-color:#10b981;color:#6ee7b7;background:#0e241d}
.tv-auth-box{max-width:420px;margin:28px auto;background:#14141e;border:1px solid #262633;border-radius:12px;padding:22px}
.tv-field{margin-bottom:12px}
.tv-label{display:block;font-size:12px;font-weight:bold;color:#cbd5e1;margin-bottom:5px}
.tv-footer{margin-top:28px;border-top:1px solid #232332;padding:16px;text-align:center;font-size:12px;color:#94a3b8}
/* Crisp, unmistakable D-pad focus ring (works on both :focus and :focus-visible in old WebViews) */
a:focus,button:focus,input:focus,select:focus,.tv-card:focus,.tv-ep-card:focus{outline:3px solid #f43f5e;outline-offset:2px;border-color:#ffffff}
.tv-card:focus,.tv-ep-card:focus{background:#221520}
.tv-link:focus,.tv-btn:focus,.tv-user-btn:focus{background:#e11d48;color:#ffffff}
`;

/**
 * Tiny ES5 spatial navigation script for projector/Android TV remotes.
 * Zero const/let/arrow functions/optional chaining so Chrome 37–95 parse it cleanly.
 */
const TV_LITE_JS = `
(function(){
  function getFocusables(){
    var list = document.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.offsetWidth > 0 && el.offsetHeight > 0) out.push(el);
    }
    return out;
  }

  function findNext(cur, dir){
    var all = getFocusables();
    var r0 = cur.getBoundingClientRect();
    var cx0 = r0.left + r0.width / 2;
    var cy0 = r0.top + r0.height / 2;
    var best = null;
    var bestScore = 1e9;
    var horiz = (dir === 'ArrowLeft' || dir === 'ArrowRight');

    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el === cur) continue;
      var r = el.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = cx - cx0;
      var dy = cy - cy0;
      if (dir === 'ArrowRight' && dx <= 6) continue;
      if (dir === 'ArrowLeft' && dx >= -6) continue;
      if (dir === 'ArrowDown' && dy <= 6) continue;
      if (dir === 'ArrowUp' && dy >= -6) continue;

      var primary = horiz ? Math.abs(dx) : Math.abs(dy);
      var cross = horiz ? Math.abs(dy) : Math.abs(dx);
      var overlap = horiz
        ? (r.bottom > r0.top + 4 && r.top < r0.bottom - 4)
        : (r.right > r0.left + 4 && r.left < r0.right - 4);
      var score = primary + cross * (overlap ? 0.6 : 2.8);
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  function focusEl(el){
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); }
    try { el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'center' }); } catch (err2) { el.scrollIntoView(); }
  }

  document.addEventListener('keydown', function(e){
    var key = e.key || '';
    var code = e.keyCode || 0;
    var dir = null;
    if (key === 'ArrowUp' || code === 38) dir = 'ArrowUp';
    else if (key === 'ArrowDown' || code === 40) dir = 'ArrowDown';
    else if (key === 'ArrowLeft' || code === 37) dir = 'ArrowLeft';
    else if (key === 'ArrowRight' || code === 39) dir = 'ArrowRight';

    var active = document.activeElement;
    var isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');

    if (key === 'Backspace' || code === 8) {
      if (isInput) return;
      if (document.body.getAttribute('data-tv-back') === 'history' && window.history.length > 1) {
        e.preventDefault();
        window.history.back();
        return;
      }
      var topLink = document.querySelector('.tv-link.active') || document.querySelector('.tv-link');
      if (topLink && active !== topLink) {
        e.preventDefault();
        focusEl(topLink);
      }
      return;
    }

    if (!dir) return;
    if (isInput && (dir === 'ArrowLeft' || dir === 'ArrowRight')) return;

    var cur = (active && active !== document.body) ? active : null;
    if (!cur) {
      var first = document.querySelector('[data-tv-autofocus="true"]') || getFocusables()[0];
      if (first) { e.preventDefault(); focusEl(first); }
      return;
    }
    var next = findNext(cur, dir);
    if (next) {
      e.preventDefault();
      focusEl(next);
    }
  });

  window.addEventListener('load', function(){
    var brand = document.getElementById('tv-logo-reload');
    if (brand) {
      brand.addEventListener('click', function(e){
        e.preventDefault();
        window.location.reload();
      });
    }
    var target = document.querySelector('[data-tv-autofocus="true"]');
    if (target) {
      try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
    }
  });
})();
`;

export interface TvCardData {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  year?: string;
  rating?: number;
  subLabel?: string;
  href?: string;
}

/** Poster box contents: the image, with the title taking its place if there is none or it fails to load. */
export function renderTvPoster(url: string | null, title: string): string {
  const label = escHtml(title);
  return (
    (url
      ? `<img src="${escHtml(url)}" alt="${label}" onerror="this.className='tv-img-failed'" />`
      : "") + `<div class="tv-poster-empty">${label}</div>`
  );
}

export function renderTvCard(item: TvCardData, autofocus = false): string {
  const thumb = getTmdbImageUrl(item.posterPath, "w185");
  const href =
    item.href ||
    `/tv/details?type=${encodeURIComponent(item.mediaType)}&id=${encodeURIComponent(
      String(item.id)
    )}`;
  const typeLabel = item.mediaType === "tv" ? "TV" : "Movie";
  const ratingBadge =
    typeof item.rating === "number" && item.rating > 0
      ? `<span class="tv-badge">&#9733; ${escHtml(item.rating.toFixed(1))}</span>`
      : "";
  const meta = item.subLabel || item.year || "";

  return (
    `<div class="tv-grid-item">` +
    `<a class="tv-card" href="${escHtml(href)}"${autofocus ? ' data-tv-autofocus="true"' : ""}>` +
    `<div class="tv-poster-box">` +
    renderTvPoster(thumb, item.title) +
    `<span class="tv-type">${typeLabel}</span>` +
    ratingBadge +
    `</div>` +
    `<div class="tv-card-body">` +
    `<p class="tv-card-title">${escHtml(item.title)}</p>` +
    `<p class="tv-card-meta">${escHtml(meta)}</p>` +
    `</div></a></div>`
  );
}

export interface TvPageOptions {
  title: string;
  activeTab: "home" | "movie" | "tv" | "search" | "history" | "watchlist" | "account" | "";
  user: AuthUser | null;
  bodyHtml: string;
  extraScript?: string;
  backMode?: "nav" | "history";
  pageKind?: "watch" | "default";
}

export function renderTvDocument(opts: TvPageOptions): string {
  const navItem = (id: TvPageOptions["activeTab"], href: string, label: string) =>
    `<a class="tv-link${opts.activeTab === id ? " active" : ""}" href="${href}">${escHtml(label)}</a>`;

  const userBtn = opts.user
    ? `<a class="tv-user-btn" href="/tv/login">${escHtml(opts.user.name || "Account")}</a>`
    : `<a class="tv-user-btn" href="/tv/login">Sign In</a>`;

  return (
    `<!DOCTYPE html><html lang="en"><head>` +
    `<meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width,initial-scale=1" />` +
    `<meta name="theme-color" content="#0a0a0f" />` +
    `<title>${escHtml(opts.title)} — NextFlix TV Lite</title>` +
    `<style>${TV_LITE_CSS}</style>` +
    `</head><body data-tv-back="${opts.backMode === "history" ? "history" : "nav"}"${opts.pageKind === "watch" ? ' data-tv-page="watch"' : ""}>` +
    `<header class="tv-nav"><div class="tv-nav-inner">` +
    `<div class="tv-brand-cell"><a id="tv-logo-reload" class="tv-brand" href="/tv" title="Reload page" aria-label="Reload page">Next<span>Flix</span><span class="tv-brand-badge">TV Lite</span><span class="tv-brand-reload" aria-hidden="true">&#8635;</span></a></div>` +
    `<nav class="tv-links-cell tv-links" aria-label="TV navigation">` +
    navItem("home", "/tv", "Home") +
    navItem("movie", "/tv?tab=movie", "Movies") +
    navItem("tv", "/tv?tab=tv", "Series") +
    navItem("search", "/tv?tab=search", "Search") +
    navItem("history", "/tv?tab=history", "History") +
    navItem("watchlist", "/tv?tab=watchlist", "My List") +
    `</nav>` +
    `<div class="tv-user-cell">${userBtn}</div>` +
    `</div></header>` +
    `<main class="tv-wrap">${opts.bodyHtml}</main>` +
    `<footer class="tv-footer">NextFlix TV Lite · Fast mode for projectors &amp; older Android devices · <a href="/" style="color:#fda4af;text-decoration:underline">Full Site</a></footer>` +
    `<script>${TV_LITE_JS}</script>` +
    (opts.extraScript ? `<script>${opts.extraScript}</script>` : "") +
    `</body></html>`
  );
}

export function tvHtmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
