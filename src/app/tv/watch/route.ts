import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStreamSources, getVidRiftOrigin } from "@/lib/media";
import { getMovieDetails, getTvDetails, getTvSeasonDetails } from "@/lib/tmdb";
import {
  escHtml,
  renderTvDocument,
  safeJson,
  tvHtmlResponse,
} from "@/lib/tvHtml";

export const dynamic = "force-dynamic";

/**
 * GET /tv/watch?type=movie|tv&id=...&s=1&e=1&src=vidrift
 * Ultra-light TV player with source switcher, Prev/Next episode buttons, and synced watch history.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mediaType = searchParams.get("type") === "tv" ? "tv" : "movie";
  const id = (searchParams.get("id") || "").trim();
  const season = Math.max(0, Number(searchParams.get("s") || "1") || 1);
  const episode = Math.max(1, Number(searchParams.get("e") || "1") || 1);
  const requestedSrc = (searchParams.get("src") || "").toLowerCase();

  if (!/^\d+$/.test(id)) {
    return tvHtmlResponse(
      renderTvDocument({
        title: "Not Found",
        activeTab: "",
        user: null,
        bodyHtml: `<div class="tv-msg tv-msg-err">Invalid video ID.</div><p><a class="tv-btn tv-btn-primary" href="/tv" data-tv-autofocus="true">Back Home</a></p>`,
        backMode: "history",
      }),
      404
    );
  }

  const user = await getCurrentUser().catch(() => null);

  try {
    let title = "";
    let subtitle = "";
    let posterPath: string | null = null;
    let backdropPath: string | null = null;
    let episodeTitle = "";
    let episodes: Array<{ episode_number: number; name: string }> = [];

    if (mediaType === "movie") {
      const movie = await getMovieDetails(id);
      title = movie.title;
      subtitle = movie.release_date ? movie.release_date.slice(0, 4) : "Movie";
      posterPath = movie.poster_path;
      backdropPath = movie.backdrop_path;
    } else {
      const [show, seasonDetails] = await Promise.all([
        getTvDetails(id),
        getTvSeasonDetails(id, season).catch(() => null),
      ]);
      title = show.name;
      posterPath = show.poster_path;
      backdropPath = show.backdrop_path;
      episodes = (seasonDetails?.episodes || []).map((ep) => ({
        episode_number: ep.episode_number,
        name: ep.name || `Episode ${ep.episode_number}`,
      }));
      const curEp = episodes.find((ep) => ep.episode_number === episode);
      episodeTitle = curEp?.name || "";
      subtitle = `Season ${season} · Episode ${episode}${episodeTitle ? ` — ${episodeTitle}` : ""}`;
    }

    const sources = getStreamSources({
      mediaType,
      tmdbId: Number(id),
      season: mediaType === "tv" ? season : undefined,
      episode: mediaType === "tv" ? episode : undefined,
    });
    const activeSource =
      sources.find((s) => s.id === requestedSrc) || sources[0];

    const backUrl =
      mediaType === "tv"
        ? `/tv/details?type=tv&id=${id}&season=${season}`
        : `/tv/details?type=movie&id=${id}`;

    const prevHref =
      mediaType === "tv" && episode > 1
        ? `/tv/watch?type=tv&id=${id}&s=${season}&e=${episode - 1}&src=${activeSource.id}`
        : "";
    const maxEp = episodes.length > 0 ? episodes[episodes.length - 1].episode_number : 0;
    const nextHref =
      mediaType === "tv" && (maxEp === 0 || episode < maxEp)
        ? `/tv/watch?type=tv&id=${id}&s=${season}&e=${episode + 1}&src=${activeSource.id}`
        : "";

    const isVidRift = activeSource.id === "vidrift";
    const vidriftOrigin = getVidRiftOrigin();

    let bodyHtml =
      `<div class="tv-player-bar">` +
      `<h1 class="tv-player-title">${escHtml(title)} <span style="font-size:13px;font-weight:normal;color:#94a3b8">${escHtml(subtitle)}</span></h1>` +
      `<div>` +
      `<a class="tv-btn tv-btn-sm" href="${escHtml(backUrl)}">&#8592; Details</a>` +
      (prevHref ? `<a class="tv-btn tv-btn-sm" href="${escHtml(prevHref)}">&#9664; Prev Ep</a>` : "") +
      (nextHref ? `<a class="tv-btn tv-btn-sm tv-btn-primary" href="${escHtml(nextHref)}">Next Ep &#9654;</a>` : "") +
      `<button class="tv-btn tv-btn-sm" id="tv-fs-btn" type="button"${!isVidRift ? ' data-tv-autofocus="true"' : ""}>Fullscreen</button>` +
      `</div>` +
      `<div class="tv-sources">` +
      sources
        .map(
          (src) =>
            `<a class="tv-btn tv-btn-sm${src.id === activeSource.id ? " tv-btn-active" : ""}" href="/tv/watch?type=${mediaType}&id=${id}${mediaType === "tv" ? `&s=${season}&e=${episode}` : ""}&src=${src.id}">${escHtml(src.label)}</a>`
        )
        .join("") +
      `</div></div>` +
      `<div class="tv-player-frame-wrap" id="tv-frame-wrap">` +
      `<iframe id="tv-iframe" class="tv-player-frame" src="${escHtml(activeSource.url)}" title="${escHtml(title)}" allowfullscreen="allowfullscreen" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>` +
      `</div>` +
      (isVidRift
        ? `<div class="tv-msg" style="margin-top:8px;padding:10px 12px">` +
          `<div style="margin-bottom:6px;font-size:12px;color:#94a3b8">Remote Controls (VidRift) &middot; <span id="tv-time" style="color:#ffffff;font-weight:bold">0:00 / --:--</span> &middot; <span id="tv-vol" style="color:#cbd5e1">Vol 100%</span></div>` +
          `<div>` +
          `<button class="tv-btn tv-btn-sm tv-btn-primary" id="tv-play-btn" type="button" data-tv-autofocus="true">&#9654; Play / Pause</button>` +
          `<button class="tv-btn tv-btn-sm" id="tv-back10-btn" type="button">&#9664;&#9664; 10s</button>` +
          `<button class="tv-btn tv-btn-sm" id="tv-fwd10-btn" type="button">10s &#9654;&#9654;</button>` +
          `<button class="tv-btn tv-btn-sm" id="tv-mute-btn" type="button">Mute</button>` +
          `<button class="tv-btn tv-btn-sm" id="tv-voldown-btn" type="button">Vol &minus;</button>` +
          `<button class="tv-btn tv-btn-sm" id="tv-volup-btn" type="button">Vol +</button>` +
          `<button class="tv-btn tv-btn-sm" id="tv-sub-btn" type="button" style="display:none">Subs: Off</button>` +
          `</div></div>`
        : `<div class="tv-msg">Tip: Switch to <strong>VidRift</strong> above for direct TV-remote Play/Pause, &plusmn;10s skip, Volume &amp; Subtitle buttons outside the iframe.</div>`);

    if (mediaType === "tv" && episodes.length > 0) {
      bodyHtml +=
        `<section class="tv-section"><div class="tv-section-head"><h2 class="tv-section-title">Season ${season} Episodes</h2></div><div class="tv-ep-list">` +
        episodes
          .map(
            (ep) =>
              `<div class="tv-ep-item"><a class="tv-ep-card${ep.episode_number === episode ? " active" : ""}" href="/tv/watch?type=tv&id=${id}&s=${season}&e=${ep.episode_number}&src=${activeSource.id}">` +
              `<div class="tv-ep-num">Episode ${ep.episode_number}${ep.episode_number === episode ? " · Playing" : ""}</div>` +
              `<div class="tv-ep-name">${escHtml(ep.name)}</div>` +
              `</a></div>`
          )
          .join("") +
        `</div></section>`;
    }

    const historyPayload = {
      tmdbId: Number(id),
      mediaType,
      title,
      posterPath,
      backdropPath,
      ...(mediaType === "tv"
        ? { season, episode, episodeTitle: episodeTitle || undefined }
        : {}),
    };

    const extraScript =
      `(function(){` +
      `var fsBtn=document.getElementById('tv-fs-btn');` +
      `var wrap=document.getElementById('tv-frame-wrap');` +
      `var iframe=document.getElementById('tv-iframe');` +
      `if(fsBtn&&wrap){fsBtn.addEventListener('click',function(){` +
      `var fn=wrap.requestFullscreen||wrap.webkitRequestFullscreen||wrap.mozRequestFullScreen||wrap.msRequestFullscreen;` +
      `if(fn){try{fn.call(wrap);}catch(e){}}` +
      `});}` +
      (isVidRift
        ? `var origin=${safeJson(vidriftOrigin)};` +
          `var st={paused:true,muted:false,volume:1,currentTime:0,duration:0,subtitle:'off',subtitles:[]};` +
          `function fmt(s){s=Math.max(0,Math.floor(s||0));var h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60;return(h>0?h+':'+(m<10?'0':'')+m:m)+':'+(sec<10?'0':'')+sec;}` +
          `function send(p){if(iframe&&iframe.contentWindow){try{iframe.contentWindow.postMessage(p,origin);}catch(e){}}}` +
          `var playBtn=document.getElementById('tv-play-btn');` +
          `var backBtn=document.getElementById('tv-back10-btn');` +
          `var fwdBtn=document.getElementById('tv-fwd10-btn');` +
          `var muteBtn=document.getElementById('tv-mute-btn');` +
          `var vDown=document.getElementById('tv-voldown-btn');` +
          `var vUp=document.getElementById('tv-volup-btn');` +
          `var subBtn=document.getElementById('tv-sub-btn');` +
          `var timeEl=document.getElementById('tv-time');` +
          `var volEl=document.getElementById('tv-vol');` +
          `var lastUi={play:'',mute:'',vol:'',time:'',sub:''};` +
          `function syncUi(){` +
          `var playTxt=st.paused?'\u25B6 Play':'\u275A\u275A Pause';` +
          `var muteTxt=st.muted?'Unmute':'Mute';` +
          `var volTxt='Vol '+(st.muted?0:Math.round(st.volume*100))+'%';` +
          `var timeTxt=fmt(st.currentTime)+' / '+(st.duration>0?fmt(st.duration):'--:--');` +
          `if(playBtn&&playTxt!==lastUi.play){lastUi.play=playTxt;playBtn.textContent=playTxt;}` +
          `if(muteBtn&&muteTxt!==lastUi.mute){lastUi.mute=muteTxt;muteBtn.textContent=muteTxt;}` +
          `if(volEl&&volTxt!==lastUi.vol){lastUi.vol=volTxt;volEl.textContent=volTxt;}` +
          `if(timeEl&&timeTxt!==lastUi.time){lastUi.time=timeTxt;timeEl.textContent=timeTxt;}` +
          `if(subBtn){if(st.subtitles&&st.subtitles.length>0){subBtn.style.display='inline-block';var lbl='Off';for(var i=0;i<st.subtitles.length;i++){var t=st.subtitles[i];var tid=t.id||t.lang||t.label||'';if(tid===st.subtitle){lbl=t.label||t.lang||tid;break;}}var subTxt='Subs: '+lbl;if(subTxt!==lastUi.sub){lastUi.sub=subTxt;subBtn.textContent=subTxt;}}else if(lastUi.sub!=='__hidden'){lastUi.sub='__hidden';subBtn.style.display='none';}}` +
          `}` +
          `window.addEventListener('message',function(e){` +
          `if(e.origin!==origin)return;var d=e.data;if(!d||typeof d!=='object')return;` +
          `if(d.type==='vidrift:state'){` +
          `if(typeof d.paused==='boolean')st.paused=d.paused;` +
          `if(typeof d.muted==='boolean')st.muted=d.muted;` +
          `if(typeof d.volume==='number')st.volume=d.volume;` +
          `if(typeof d.currentTime==='number')st.currentTime=d.currentTime;` +
          `if(typeof d.duration==='number')st.duration=d.duration;` +
          `if(typeof d.subtitle==='string')st.subtitle=d.subtitle;` +
          `if(d.subtitles&&d.subtitles.length>=0)st.subtitles=d.subtitles;` +
          `syncUi();}` +
          `});` +
          `if(playBtn)playBtn.addEventListener('click',function(){st.paused=!st.paused;send({type:st.paused?'vidrift:pause':'vidrift:play'});syncUi();});` +
          `if(backBtn)backBtn.addEventListener('click',function(){send({type:'vidrift:skip',seconds:-10});});` +
          `if(fwdBtn)fwdBtn.addEventListener('click',function(){send({type:'vidrift:skip',seconds:10});});` +
          `if(muteBtn)muteBtn.addEventListener('click',function(){st.muted=!st.muted;send({type:'vidrift:set',muted:st.muted});syncUi();});` +
          `if(vDown)vDown.addEventListener('click',function(){st.volume=Math.max(0,Math.round((st.volume-0.1)*10)/10);st.muted=(st.volume===0);send({type:'vidrift:set',volume:st.volume,muted:st.muted});syncUi();});` +
          `if(vUp)vUp.addEventListener('click',function(){st.volume=Math.min(1,Math.round((st.volume+0.1)*10)/10);st.muted=false;send({type:'vidrift:set',volume:st.volume,muted:false});syncUi();});` +
          `if(subBtn)subBtn.addEventListener('click',function(){if(!st.subtitles||!st.subtitles.length)return;var idx=-1;for(var i=0;i<st.subtitles.length;i++){var tid=st.subtitles[i].id||st.subtitles[i].lang||st.subtitles[i].label||'';if(tid===st.subtitle){idx=i;break;}}var next=(idx+1>=st.subtitles.length)?'off':(st.subtitles[idx+1].id||st.subtitles[idx+1].lang||st.subtitles[idx+1].label||'off');st.subtitle=next;send({type:'vidrift:set',subtitle:next});syncUi();});`
        : ``) +
      (user
        ? `var x=new XMLHttpRequest();x.open('POST','/api/history',true);x.setRequestHeader('Content-Type','application/json');x.send(${safeJson(JSON.stringify(historyPayload))});`
        : ``) +
      `})();`;

    return tvHtmlResponse(
      renderTvDocument({
        title: `Watch ${title}`,
        activeTab: mediaType === "tv" ? "tv" : "movie",
        user,
        bodyHtml,
        backMode: "history",
        pageKind: "watch",
        extraScript,
      })
    );
  } catch (error) {
    console.error("GET /tv/watch error:", error);
    return tvHtmlResponse(
      renderTvDocument({
        title: "Player Error",
        activeTab: "",
        user,
        bodyHtml: `<div class="tv-msg tv-msg-err">Could not load this title.</div><p><a class="tv-btn tv-btn-primary" href="/tv" data-tv-autofocus="true">Back Home</a></p>`,
        backMode: "history",
      }),
      500
    );
  }
}
