"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PlayCircle,
  RefreshCw,
  Server,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ShareModal } from "@/components/ShareModal";
import { THEME_PLAYER_COLORS, useTheme } from "@/components/ThemeProvider";
import {
  VidriftCustomControls,
  type VidriftCommandNotice,
  type VidriftNextEpisodeInfo,
  type VidriftState,
} from "@/components/VidriftCustomControls";
import { clearBecauseYouWatchedCache } from "@/hooks/useBecauseYouWatched";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  applyPlayerThemeParams,
  applyStartTimeParam,
  applyVidRiftEmbedParams,
  getVidRiftOrigin,
  isVidRiftOrigin,
  VIDRIFT_ALL_HIDDEN_CONTROLS,
  type StreamSourceId,
  type StreamSourceOption,
} from "@/lib/media";
import { isTvApp } from "@/lib/tvApp";

const SOURCE_STORAGE_KEY = "nextflix_stream_source";
const SKIPPED_SOURCES_KEY = "nextflix_skipped_sources";
const VIDRIFT_CUSTOM_UI_KEY = "nextflix_vidrift_custom_ui";
const AUTO_FAILOVER_TIMEOUT_MS = 8500;
const AUTO_STARTUP_TIMEOUT_MS = 16000;
const AUTO_VIDFAST_STARTUP_TIMEOUT_MS = 22000;

const PRIMARY_TAG_STYLE =
  "border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent-text)]";

const DEFAULT_TAG_STYLE =
  "border-[var(--border-subtle)] bg-[var(--bg-app)]/70 text-[var(--text-muted)]";

interface SourceMeta {
  badge: string;
  tags: string[];
}

const RECOMMENDED_TAG_STYLE =
  "border-amber-500/40 bg-amber-500/14 text-amber-600 dark:text-amber-300";

const FASTEST_TAG_STYLE =
  "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400";

const SOURCE_META: Partial<Record<StreamSourceId, SourceMeta>> = {
  vidrift: {
    badge: "Recommended",
    tags: ["Recommended", "Custom UI", "Auto-Skip"],
  },
  vidfast: {
    badge: "Fastest · 4K",
    tags: ["Fastest", "4K", "Multi-Sub"],
  },
  cinesrc: {
    badge: "Mobile Fast",
    tags: ["Fast", "HD", "Auto-Next"],
  },
  vidora: {
    badge: "Theme Sync",
    tags: ["Theme", "Autoplay", "Next Ep"],
  },
  vidlink: {
    badge: "HD · Multi",
    tags: ["HD", "Theme", "Multi-Sub"],
  },
  vidcore: {
    badge: "Multi-Lang",
    tags: ["Multi-Lang", "Theme", "Autoplay"],
  },
};

const DEFAULT_SOURCE_META: SourceMeta = {
  badge: "Mirror",
  tags: ["Mirror"],
};

type SourcePreference = "auto" | StreamSourceId;

function isValidStreamSource(value: unknown): value is StreamSourceId {
  return (
    value === "vidrift" ||
    value === "vidfast" ||
    value === "cinesrc" ||
    value === "vidora" ||
    value === "vidlink" ||
    value === "vidcore"
  );
}

function readMessageSignals(rawData: unknown): {
  isPlayback: boolean;
  isFatalError: boolean;
} {
  let payload = rawData;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return { isPlayback: false, isFatalError: false };
    }
  }
  if (!payload || typeof payload !== "object") {
    return { isPlayback: false, isFatalError: false };
  }

  const obj = payload as Record<string, unknown>;
  const nested =
    obj.data && typeof obj.data === "object"
      ? (obj.data as Record<string, unknown>)
      : null;

  const rawEventName = String(
    obj.event ?? nested?.event ?? obj.type ?? ""
  ).toLowerCase();
  const eventName = rawEventName.replace(
    /^(vidrift|cinesrc|vidfast|vidora|vidlink|vidcore):/,
    ""
  );
  const code = String(obj.code ?? nested?.code ?? "").toLowerCase();

  const isPlayback =
    eventName === "play" ||
    eventName === "playing" ||
    eventName === "progress" ||
    eventName === "timeupdate" ||
    eventName === "seeked" ||
    eventName === "pause" ||
    eventName === "paused" ||
    eventName === "unpaused" ||
    eventName === "loadedmetadata" ||
    eventName === "loadeddata" ||
    eventName === "sourceused" ||
    eventName === "media_data" ||
    // The player is healthy and only waiting for the viewer to press play
    eventName === "autoplayblocked" ||
    (eventName === "playerstatus" && obj.playing === true);

  const isFatalError =
    (eventName === "error" && (nested?.fatal ?? obj.fatal) !== false) ||
    eventName === "wont-play" ||
    code.startsWith("player_status_") ||
    (obj.ok === false && code !== "" && code !== "fullscreen_blocked");

  return { isPlayback, isFatalError };
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function readPlaybackProgress(
  rawData: unknown,
  tmdbId?: number,
  season?: number,
  episode?: number
): {
  progressSeconds: number | null;
  durationSeconds: number | null;
  shouldFlush: boolean;
} {
  let payload = rawData;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return { progressSeconds: null, durationSeconds: null, shouldFlush: false };
    }
  }
  if (!payload || typeof payload !== "object") {
    return { progressSeconds: null, durationSeconds: null, shouldFlush: false };
  }

  const obj = payload as Record<string, unknown>;
  const nested =
    obj.data && typeof obj.data === "object"
      ? (obj.data as Record<string, unknown>)
      : null;

  // Support VidLink MEDIA_DATA format: { type: "MEDIA_DATA", data: { [tmdbId]: { progress, show_progress } } }
  const mediaEntry =
    nested && tmdbId && nested[String(tmdbId)] && typeof nested[String(tmdbId)] === "object"
      ? (nested[String(tmdbId)] as Record<string, unknown>)
      : null;
  const showProgressMap =
    mediaEntry?.show_progress && typeof mediaEntry.show_progress === "object"
      ? (mediaEntry.show_progress as Record<string, unknown>)
      : null;
  const episodeEntry =
    showProgressMap && season && episode
      ? (showProgressMap[`s${season}e${episode}`] as Record<string, unknown> | undefined)
      : undefined;
  const episodeProgressObj =
    episodeEntry?.progress && typeof episodeEntry.progress === "object"
      ? (episodeEntry.progress as Record<string, unknown>)
      : null;
  const mediaProgressObj =
    episodeProgressObj ??
    (mediaEntry?.progress && typeof mediaEntry.progress === "object"
      ? (mediaEntry.progress as Record<string, unknown>)
      : null);

  const progressObj =
    mediaProgressObj ??
    (nested?.progress && typeof nested.progress === "object"
      ? (nested.progress as Record<string, unknown>)
      : obj.progress && typeof obj.progress === "object"
        ? (obj.progress as Record<string, unknown>)
        : null);

  const rawEventName = String(
    obj.event ?? nested?.event ?? obj.type ?? ""
  ).toLowerCase();
  const eventName = rawEventName.replace(
    /^(vidrift|cinesrc|vidfast|vidora|vidlink|vidcore):/,
    ""
  );

  const currentNum = toFiniteNumber(
    nested?.currentTime ??
    obj.currentTime ??
    nested?.time ??
    obj.time ??
    nested?.position ??
    obj.position ??
    nested?.seconds ??
    progressObj?.watched
  );

  const durationNum = toFiniteNumber(
    nested?.duration ?? obj.duration ?? progressObj?.duration
  );

  const progressSeconds =
    currentNum !== null && currentNum >= 0 ? currentNum : null;
  const durationSeconds =
    durationNum !== null && durationNum > 0 ? durationNum : null;

  const shouldFlush =
    eventName === "pause" ||
    eventName === "paused" ||
    eventName === "ended" ||
    eventName === "complete";

  return { progressSeconds, durationSeconds, shouldFlush };
}

const PROGRESS_SAVE_INTERVAL_MS = 25000;
const PROGRESS_MIN_DELTA_SEC = 5;
/** Positions below this are treated as "from the start" when a player reloads */
const RESUME_MIN_SEC = 5;

/**
 * While a player is still seeking to its resume point it reports positions near 0.
 * Ignore those so they don't overwrite the saved position, but accept playback again
 * after a minute in case the viewer chose to restart or the source can't resume.
 */
function hasReachedResumePoint(position: number, target: number): boolean {
  return position >= Math.min(target - 15, 60);
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenDivElement extends HTMLDivElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface LockableOrientation extends ScreenOrientation {
  lock?: (orientation: "landscape" | "portrait") => Promise<void>;
}

interface NextFlixNativeWindow extends Window {
  NextFlixNative?: {
    setLandscape?: (enabled: boolean) => void;
  };
}

function lockLandscapeOrientation() {
  if (typeof window === "undefined") return;
  try {
    (window as NextFlixNativeWindow).NextFlixNative?.setLandscape?.(true);
  } catch {
    // Ignore bridge errors
  }
  try {
    if (window.matchMedia?.("(pointer: coarse)").matches) {
      const orientation = window.screen
        ?.orientation as LockableOrientation | undefined;
      orientation?.lock?.("landscape")?.catch(() => { });
    }
  } catch {
    // Ignore browsers that block orientation lock
  }
}

function restorePortraitOrientation(forcePortrait = false) {
  if (typeof window === "undefined") return;
  // A TV has no portrait to go back to
  if (isTvApp()) return;
  try {
    (window as NextFlixNativeWindow).NextFlixNative?.setLandscape?.(false);
  } catch {
    // Ignore bridge errors
  }
  try {
    if (window.matchMedia?.("(pointer: coarse)").matches) {
      const orientation = window.screen
        ?.orientation as LockableOrientation | undefined;
      if (forcePortrait && orientation?.lock) {
        orientation.lock("portrait").catch(() => {
          try {
            orientation.unlock?.();
          } catch {
            // Ignore unlock errors
          }
        });
        return;
      }
    }
    window.screen?.orientation?.unlock?.();
  } catch {
    // Ignore browsers that forbid orientation control
  }
}

export interface PlayerTrackingMeta {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  /** Optional fallback duration in seconds (e.g. TMDB movie.runtime * 60) */
  durationSeconds?: number;
}

interface VidfastPlayerProps {
  /** Primary embed URL fallback */
  embedUrl: string;
  /** Optional list of alternative stream sources (e.g. VidFast + CineSrc) */
  sources?: StreamSourceOption[];
  /** Fired before the iframe is rebuilt (source switch, reload, UI mode change) */
  onBeforeReload?: () => void;
  /** Change this to force a fresh iframe when the viewer picks an episode on the page */
  playRequestId?: number;
  /** Optional metadata to save throttled playback progress to MongoDB */
  tracking?: PlayerTrackingMeta;
  /** Resume time in seconds for the title/episode the page was opened on (read once on mount) */
  startAt?: number;
  /** Optional HTTPS poster/backdrop URL used on VidRift's loading screen */
  posterUrl?: string | null;
  /** Optional next episode info for VidRift's Up Next handoff (keeps fullscreen active) */
  nextEpisode?: VidriftNextEpisodeInfo | null;
  /** Fired when VidRift's Up Next countdown finishes or user clicks Next */
  onNextEpisode?: () => void;
  /** Optional exit handler for VidRift's exit button (defaults to navigating to backHref) */
  onExit?: () => void;
  title: string;
  subtitle?: string;
  shareTitle?: string;
  shareSubtitle?: string;
  sharePath?: string;
  backHref?: string;
  backLabel?: string;
}

export function VidfastPlayer({
  embedUrl,
  sources,
  onBeforeReload,
  playRequestId = 0,
  tracking,
  startAt,
  posterUrl,
  nextEpisode,
  onNextEpisode,
  onExit,
  title,
  subtitle,
  shareTitle,
  shareSubtitle,
  sharePath,
  backHref,
  backLabel,
}: VidfastPlayerProps) {
  const router = useRouter();
  const { user } = useAuth();
  const playerStageRef = useRef<FullscreenDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const sourceMenuRef = useRef<HTMLDivElement | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);
  const hasLoadedRef = useRef(false);
  const hasPlaybackRef = useRef(false);
  const hasVidriftStateRef = useRef(false);
  const activeVidriftOriginRef = useRef<string>(getVidRiftOrigin());
  /** Resume point the current iframe has not reached yet (null once reached) */
  const resumeTargetRef = useRef<number | null>(null);
  const hasVidriftMessageRef = useRef(false);
  const vidriftNoticeIdRef = useRef<number>(0);
  const vidriftNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const vidriftMobileFillRef = useRef(false);
  const isTheaterRef = useRef(false);
  const wasNativeFullscreenRef = useRef(false);
  const exitRestoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProgressRef = useRef<{ progress: number; duration: number } | null>(
    null
  );
  const lastSavedRef = useRef<{ progress: number; at: number } | null>(null);
  const trackingRef = useRef<PlayerTrackingMeta | undefined>(tracking);
  const trackingKey = tracking
    ? `${tracking.mediaType}-${tracking.tmdbId}-${tracking.season ?? ""}-${tracking.episode ?? ""}`
    : "";
  const prevTrackingKeyRef = useRef(trackingKey);
  useEffect(() => {
    trackingRef.current = tracking;
    if (prevTrackingKeyRef.current !== trackingKey) {
      prevTrackingKeyRef.current = trackingKey;
      latestProgressRef.current = null;
      lastSavedRef.current = null;
      resumeTargetRef.current = null;
    }
  });

  // Where the next iframe should start. Dropped as soon as the title/episode changes.
  const [resume, setResume] = useState<{ key: string; at?: number }>({
    key: trackingKey,
    at: startAt,
  });
  if (resume.key !== trackingKey) {
    setResume({ key: trackingKey });
  }
  const resumeAt = resume.key === trackingKey ? resume.at : undefined;

  /** Call before anything that rebuilds the iframe so playback continues where it was */
  const prepareReload = useCallback(() => {
    const position = latestProgressRef.current?.progress;
    if (position !== undefined) {
      setResume({
        key: trackingKey,
        at: position >= RESUME_MIN_SEC ? position : undefined,
      });
    }
    onBeforeReload?.();
  }, [onBeforeReload, trackingKey]);

  const { theme } = useTheme();
  const [reloadKey, setReloadKey] = useState(0);
  const [isTheater, setIsTheater] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isTouchPortrait, setIsTouchPortrait] = useState(false);
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [sourcePreference, setSourcePreference] =
    useState<SourcePreference>("auto");
  const [skippedSources, setSkippedSources] = useState<StreamSourceId[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [useVidriftCustomUi, setUseVidriftCustomUi] = useState(true);
  const [vidriftState, setVidriftState] = useState<VidriftState | null>(null);
  const [vidriftTime, setVidriftTime] = useState(0);
  const [vidriftTimeUpdatedAt, setVidriftTimeUpdatedAt] = useState(0);
  const [vidriftDuration, setVidriftDuration] = useState(0);
  const [vidriftUiVisible, setVidriftUiVisible] = useState(true);
  const [vidriftHasInteracted, setVidriftHasInteracted] = useState(false);
  const [vidriftPassThrough, setVidriftPassThrough] = useState(false);
  const [vidriftNotice, setVidriftNotice] =
    useState<VidriftCommandNotice | null>(null);
  const [vidriftNextUpVisible, setVidriftNextUpVisible] = useState(false);
  const [vidriftMobileFill, setVidriftMobileFill] = useState(false);
  const [vidriftPointerWakeTick, setVidriftPointerWakeTick] = useState(0);
  const lastPointerWakeRef = useRef(0);

  const isExpanded = isTheater || isNativeFullscreen;
  const isExpandedRef = useRef(isExpanded);
  useEffect(() => {
    isExpandedRef.current = isExpanded;
    vidriftMobileFillRef.current = vidriftMobileFill;
  }, [isExpanded, vidriftMobileFill]);

  const sendVidrift = useCallback((message: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        message,
        activeVidriftOriginRef.current || getVidRiftOrigin()
      );
    } catch {
      // Ignore cross-origin postMessage errors
    }
  }, []);

  const showVidriftNotice = useCallback((message: string, ms = 5000) => {
    const id = ++vidriftNoticeIdRef.current;
    setVidriftNotice({ message, id });
    if (vidriftNoticeTimerRef.current) {
      clearTimeout(vidriftNoticeTimerRef.current);
    }
    vidriftNoticeTimerRef.current = setTimeout(() => {
      setVidriftNotice((curr) => (curr?.id === id ? null : curr));
    }, ms);
  }, []);

  useEffect(() => {
    return () => {
      if (vidriftNoticeTimerRef.current) {
        clearTimeout(vidriftNoticeTimerRef.current);
      }
    };
  }, []);

  // Restore saved stream preference, VidRift UI mode & session-skipped sources on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SOURCE_STORAGE_KEY);
      if (saved === "auto" || isValidStreamSource(saved)) {
        queueMicrotask(() => setSourcePreference(saved));
      }
      const savedVidriftUi = window.localStorage.getItem(VIDRIFT_CUSTOM_UI_KEY);
      if (savedVidriftUi === "native") {
        queueMicrotask(() => setUseVidriftCustomUi(false));
      }
      const rawSkipped = window.sessionStorage.getItem(SKIPPED_SOURCES_KEY);
      if (rawSkipped) {
        const parsed = JSON.parse(rawSkipped);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(isValidStreamSource);
          if (valid.length > 0) {
            queueMicrotask(() => setSkippedSources(valid));
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistSkipped = useCallback((next: StreamSourceId[]) => {
    setSkippedSources(next);
    try {
      window.sessionStorage.setItem(SKIPPED_SOURCES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const activeSource =
    sourcePreference === "auto"
      ? (sources?.find((s) => !skippedSources.includes(s.id)) ?? sources?.[0])
      : (sources?.find((s) => s.id === sourcePreference) ?? sources?.[0]);

  const rawActiveUrl = activeSource?.url ?? embedUrl;
  const isVidRiftActive = activeSource?.id === "vidrift";
  const themedActiveUrl = isVidRiftActive
    ? applyVidRiftEmbedParams(rawActiveUrl, {
        title,
        brandColor: THEME_PLAYER_COLORS[theme].primaryColor,
        poster: posterUrl ?? undefined,
        watermark: !useVidriftCustomUi,
        download: !useVidriftCustomUi,
        font: "Inter",
        autoskip: true,
        autonext: false,
        exit: !useVidriftCustomUi && Boolean(backHref || onExit),
        fsParent: true,
        mobileSheets: useVidriftCustomUi ? undefined : "fullscreen",
        hide: useVidriftCustomUi ? VIDRIFT_ALL_HIDDEN_CONTROLS : undefined,
      })
    : activeSource?.id === "vidfast" ||
        activeSource?.id === "vidora" ||
        activeSource?.id === "vidlink" ||
        activeSource?.id === "vidcore"
      ? applyPlayerThemeParams(
          rawActiveUrl,
          THEME_PLAYER_COLORS[theme],
          activeSource.id === "vidcore" || activeSource.id === "vidfast"
            ? "theme-only"
            : "full"
        )
      : rawActiveUrl;
  const latestUrl = applyStartTimeParam(
    themedActiveUrl,
    activeSource?.id,
    resumeAt
  );

  // The iframe URL is frozen when a frame is created. Title, poster and resume time change
  // when the embed moves to another episode by itself, and following them would reload the
  // iframe on the old episode. Only these inputs may rebuild it:
  const frameIdentity = [
    rawActiveUrl,
    playRequestId,
    reloadKey,
    isVidRiftActive && useVidriftCustomUi,
  ].join("|");
  const [frame, setFrame] = useState({
    id: 0,
    identity: frameIdentity,
    theme,
    url: latestUrl,
    resumeAt,
  });
  const frameKey = String(frame.id);
  const [loadedFrameKey, setLoadedFrameKey] = useState<string | null>(null);
  const isIframeLoading = loadedFrameKey !== frameKey;
  // VidRift's custom controls bring their own focus stop once the video has started
  const hasCustomStage =
    isVidRiftActive && useVidriftCustomUi && vidriftHasInteracted;
  const [playingFrameKey, setPlayingFrameKey] = useState<string | null>(null);
  // The saved theme is restored just after mount, so let theme changes through until
  // playback starts. After that a new theme waits for the next reload.
  const canApplyTheme =
    playingFrameKey !== frameKey &&
    frame.theme !== theme &&
    frame.url !== latestUrl;
  if (frame.identity !== frameIdentity || canApplyTheme) {
    setFrame({
      id: frame.id + 1,
      identity: frameIdentity,
      theme,
      url: latestUrl,
      resumeAt,
    });
  }
  const activeUrl = frame.url;
  const frameResumeAt = frame.resumeAt;

  // Reset per-frame playback/load flags and hide loading overlay after 4s fallback.
  // Also retry vidrift:get-state shortly after load in case the iframe attaches its listener after onLoad fires.
  useEffect(() => {
    hasLoadedRef.current = false;
    hasPlaybackRef.current = false;
    hasVidriftStateRef.current = false;
    hasVidriftMessageRef.current = false;
    resumeTargetRef.current = frameResumeAt ?? null;
    const timer = setTimeout(() => {
      setLoadedFrameKey(frameKey);
    }, 4000);
    const retry1 = isVidRiftActive
      ? setTimeout(() => {
          if (!hasVidriftStateRef.current) {
            sendVidrift({ type: "vidrift:get-state" });
          }
        }, 700)
      : null;
    const retry2 = isVidRiftActive
      ? setTimeout(() => {
          if (!hasVidriftStateRef.current) {
            sendVidrift({ type: "vidrift:get-state" });
          }
        }, 1800)
      : null;
    return () => {
      clearTimeout(timer);
      if (retry1) clearTimeout(retry1);
      if (retry2) clearTimeout(retry2);
    };
  }, [frameKey, frameResumeAt, isVidRiftActive, sendVidrift]);

  // Keep VidRift informed of fullscreen state and next-episode metadata
  useEffect(() => {
    if (!isVidRiftActive || !hasLoadedRef.current) return;
    sendVidrift({ type: "vidrift:fullscreen-state", on: isExpanded });
  }, [isExpanded, isVidRiftActive, sendVidrift]);

  useEffect(() => {
    if (!isVidRiftActive || !hasLoadedRef.current) return;
    if (tracking?.mediaType === "tv") {
      sendVidrift({
        type: "vidrift:nextup-info",
        next: nextEpisode
          ? {
              season: nextEpisode.season,
              episode: nextEpisode.episode,
              ...(nextEpisode.name ? { name: nextEpisode.name } : {}),
              ...(nextEpisode.still?.startsWith("https://")
                ? { still: nextEpisode.still }
                : {}),
            }
          : null,
      });
    }
  }, [isVidRiftActive, nextEpisode, sendVidrift, tracking?.mediaType]);

  const advanceToNextSource = useCallback(
    (options: { allowWrap: boolean; reasonPrefix?: string }) => {
      if (!sources || sources.length < 2 || !activeSource) return;

      const updatedSkipped = skippedSources.includes(activeSource.id)
        ? skippedSources
        : [...skippedSources, activeSource.id];

      const untried = sources.find(
        (s) => s.id !== activeSource.id && !updatedSkipped.includes(s.id)
      );

      if (untried) {
        prepareReload();
        persistSkipped(updatedSkipped);
        if (sourcePreference !== "auto") {
          setSourcePreference(untried.id);
        }
        setStatusMessage(
          options.reasonPrefix
            ? `${activeSource.label} ${options.reasonPrefix} — switched to ${untried.label}`
            : `Switched from ${activeSource.label} to ${untried.label}`
        );
        return;
      }

      if (options.allowWrap) {
        const currentIndex = sources.findIndex((s) => s.id === activeSource.id);
        const next = sources[(currentIndex + 1) % sources.length];
        prepareReload();
        persistSkipped([activeSource.id]);
        if (sourcePreference !== "auto") {
          setSourcePreference(next.id);
        }
        setStatusMessage(`Switched from ${activeSource.label} to ${next.label}`);
      } else {
        persistSkipped(updatedSkipped);
        setStatusMessage(
          "No source started automatically — open Source to pick one manually."
        );
      }
    },
    [
      activeSource,
      persistSkipped,
      prepareReload,
      skippedSources,
      sourcePreference,
      sources,
    ]
  );

  // Two-stage Auto failover:
  // 1) 8.5s if the iframe host itself hangs before onLoad
  // 2) 16s (22s on VidFast) if the embed loaded HTML but stalled probing mirrors with no playback
  useEffect(() => {
    if (sourcePreference !== "auto" || !sources || sources.length < 2) return;

    const loadTimer = setTimeout(() => {
      if (!hasLoadedRef.current && !hasPlaybackRef.current) {
        advanceToNextSource({
          allowWrap: false,
          reasonPrefix: "didn't respond",
        });
      }
    }, AUTO_FAILOVER_TIMEOUT_MS);

    const startupMs =
      activeSource?.id === "vidfast"
        ? AUTO_VIDFAST_STARTUP_TIMEOUT_MS
        : AUTO_STARTUP_TIMEOUT_MS;

    const startupTimer = setTimeout(() => {
      if (!hasPlaybackRef.current) {
        advanceToNextSource({
          allowWrap: false,
          reasonPrefix: "didn't start playing",
        });
      }
    }, startupMs);

    return () => {
      clearTimeout(loadTimer);
      clearTimeout(startupTimer);
    };
  }, [activeSource?.id, advanceToNextSource, frameKey, sourcePreference, sources]);

  const savePlaybackProgress = useCallback(
    (force = false) => {
      if (!user) return;
      const meta = trackingRef.current;
      const sample = latestProgressRef.current;
      if (!meta || !sample || sample.progress <= 0) return;

      const now = Date.now();
      const prev = lastSavedRef.current;
      if (prev) {
        if (Math.abs(sample.progress - prev.progress) < PROGRESS_MIN_DELTA_SEC) {
          return;
        }
        if (!force && now - prev.at < PROGRESS_SAVE_INTERVAL_MS) {
          return;
        }
      }

      lastSavedRef.current = { progress: sample.progress, at: now };
      clearBecauseYouWatchedCache();

      fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          tmdbId: meta.tmdbId,
          mediaType: meta.mediaType,
          title: meta.title,
          posterPath: meta.posterPath,
          backdropPath: meta.backdropPath,
          season: meta.season,
          episode: meta.episode,
          episodeTitle: meta.episodeTitle,
          progressSeconds: Math.floor(sample.progress),
          ...(sample.duration > 0
            ? { durationSeconds: Math.floor(sample.duration) }
            : {}),
        }),
      }).catch(() => {
        // Silently ignore background progress sync failures
      });
    },
    [user]
  );

  // Flush final timestamp on tab hide / page exit
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        savePlaybackProgress(true);
      }
    }
    function handlePageHide() {
      savePlaybackProgress(true);
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      savePlaybackProgress(true);
    };
  }, [savePlaybackProgress]);

  // Listen to player postMessage signals to lock Auto on playback, fail over on fatal errors,
  // drive VidRift's custom controls API, and sync progress to MongoDB.
  useEffect(() => {
    function handlePlayerMessage(event: MessageEvent) {
      const origin = (event.origin || "").toLowerCase();
      const fromVidRift = isVidRiftOrigin(origin);
      if (
        !fromVidRift &&
        !origin.includes("vidfast") &&
        !origin.includes("cinesrc") &&
        !origin.includes("vidora") &&
        !origin.includes("vidlink") &&
        !origin.includes("vidcore")
      ) {
        return;
      }

      // Dedicated VidRift bidirectional API handling
      if (fromVidRift && event.data && typeof event.data === "object") {
        activeVidriftOriginRef.current = event.origin;
        const msg = event.data as Record<string, unknown>;
        const type = String(msg.type || "");

        // The resume sent on load is lost if the player wasn't listening yet, so repeat it
        // on its first message unless playback already got there
        if (!hasVidriftMessageRef.current) {
          hasVidriftMessageRef.current = true;
          const target = resumeTargetRef.current;
          const position = toFiniteNumber(msg.currentTime) ?? 0;
          if (target !== null && !hasReachedResumePoint(position, target)) {
            sendVidrift({ type: "vidrift:resume", currentTime: target });
          }
        }

        if (type === "vidrift:state") {
          hasVidriftStateRef.current = true;
          const nextState: VidriftState = {
            tmdbId: typeof msg.tmdbId === "number" ? msg.tmdbId : undefined,
            mediaType:
              msg.mediaType === "movie" || msg.mediaType === "tv"
                ? msg.mediaType
                : undefined,
            season: typeof msg.season === "number" ? msg.season : null,
            episode: typeof msg.episode === "number" ? msg.episode : null,
            anilist:
              msg.anilist && typeof msg.anilist === "object"
                ? (msg.anilist as VidriftState["anilist"])
                : null,
            paused: Boolean(msg.paused),
            currentTime: toFiniteNumber(msg.currentTime) ?? 0,
            duration: toFiniteNumber(msg.duration) ?? 0,
            volume: toFiniteNumber(msg.volume) ?? 1,
            muted: Boolean(msg.muted),
            speed: toFiniteNumber(msg.speed) ?? 1,
            server: typeof msg.server === "string" ? msg.server : undefined,
            servers: Array.isArray(msg.servers)
              ? (msg.servers as VidriftState["servers"])
              : [],
            source: typeof msg.source === "string" ? msg.source : undefined,
            sources: Array.isArray(msg.sources)
              ? (msg.sources as VidriftState["sources"])
              : [],
            quality: typeof msg.quality === "string" ? msg.quality : undefined,
            qualities: Array.isArray(msg.qualities)
              ? (msg.qualities as VidriftState["qualities"])
              : [],
            audio: typeof msg.audio === "string" ? msg.audio : undefined,
            audios: Array.isArray(msg.audios)
              ? (msg.audios as VidriftState["audios"])
              : [],
            subtitle:
              typeof msg.subtitle === "string" ? msg.subtitle : undefined,
            subtitles: Array.isArray(msg.subtitles)
              ? (msg.subtitles as VidriftState["subtitles"])
              : [],
            subtitleStyle:
              msg.subtitleStyle && typeof msg.subtitleStyle === "object"
                ? (msg.subtitleStyle as VidriftState["subtitleStyle"])
                : undefined,
            subtitleOffset: toFiniteNumber(msg.subtitleOffset) ?? 0,
            cast:
              msg.cast === "unavailable" ||
              msg.cast === "available" ||
              msg.cast === "connecting" ||
              msg.cast === "connected"
                ? msg.cast
                : undefined,
          };

          setVidriftState(nextState);
          if (nextState.duration > 0) {
            setVidriftDuration(nextState.duration);
          }
          if (nextState.currentTime >= 0) {
            setVidriftTime(nextState.currentTime);
            setVidriftTimeUpdatedAt(Date.now());
          }
          if (!nextState.paused || nextState.currentTime > 0 || nextState.duration > 0) {
            hasPlaybackRef.current = true;
            setVidriftHasInteracted(true);
          }
        } else if (type === "vidrift:ui-visible") {
          setVidriftUiVisible(true);
        } else if (type === "vidrift:ui-hidden") {
          setVidriftUiVisible(false);
        } else if (type === "vidrift:paused") {
          setVidriftHasInteracted(true);
          setVidriftState((prev) => (prev ? { ...prev, paused: true } : prev));
          const t = toFiniteNumber(msg.currentTime);
          if (t !== null && t >= 0) {
            setVidriftTime(t);
            setVidriftTimeUpdatedAt(Date.now());
          }
        } else if (type === "vidrift:unpaused") {
          hasPlaybackRef.current = true;
          setVidriftHasInteracted(true);
          setVidriftPassThrough(false);
          setVidriftState((prev) => (prev ? { ...prev, paused: false } : prev));
          const t = toFiniteNumber(msg.currentTime);
          if (t !== null && t >= 0) {
            setVidriftTime(t);
            setVidriftTimeUpdatedAt(Date.now());
          }
        } else if (type === "vidrift:progress") {
          hasPlaybackRef.current = true;
          setVidriftHasInteracted(true);
          setVidriftPassThrough(false);
          const t = toFiniteNumber(msg.currentTime);
          const d = toFiniteNumber(msg.duration);
          if (t !== null && t >= 0) {
            setVidriftTime(t);
            setVidriftTimeUpdatedAt(Date.now());
          }
          if (d !== null && d > 0) {
            setVidriftDuration(d);
          }
        } else if (type === "vidrift:nextup") {
          setVidriftNextUpVisible(true);
        } else if (type === "vidrift:nextup-play") {
          setVidriftNextUpVisible(false);
          onNextEpisode?.();
        } else if (type === "vidrift:ended") {
          setVidriftNextUpVisible(false);
          setVidriftState((prev) => (prev ? { ...prev, paused: true } : prev));
        } else if (type === "vidrift:unreleased") {
          const airDate =
            typeof msg.airDate === "string" && msg.airDate
              ? ` (${msg.airDate})`
              : "";
          showVidriftNotice(`Not released yet${airDate}.`, 7000);
        } else if (type === "vidrift:wont-play") {
          if (sourcePreference === "auto") {
            advanceToNextSource({
              allowWrap: false,
              reasonPrefix: "couldn't play this title",
            });
            return;
          }
          const reason =
            typeof msg.reason === "string" && msg.reason
              ? msg.reason
              : "No working stream found on VidRift.";
          showVidriftNotice(reason, 7000);
        } else if (type === "vidrift:exit") {
          if (isExpandedRef.current) {
            const doc = document as FullscreenDocument;
            const fsEl =
              doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
            setIsTheater(false);
            if (fsEl) {
              void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
            }
            restorePortraitOrientation(true);
          } else if (onExit) {
            onExit();
          } else if (backHref) {
            router.push(backHref);
          }
          return;
        } else if (type === "vidrift:fullscreen") {
          const on = Boolean(msg.on);
          const fill = Boolean(msg.fill);
          if (fill || vidriftMobileFillRef.current) {
            setVidriftMobileFill(on);
            sendVidrift({ type: "vidrift:fullscreen-state", on });
          } else if (on) {
            const stage = playerStageRef.current;
            if (stage?.requestFullscreen) {
              stage
                .requestFullscreen({ navigationUI: "hide" })
                .then(() => {
                  wasNativeFullscreenRef.current = true;
                  lockLandscapeOrientation();
                  sendVidrift({ type: "vidrift:fullscreen-state", on: true });
                })
                .catch(() => {
                  setIsTheater(true);
                  lockLandscapeOrientation();
                  sendVidrift({ type: "vidrift:fullscreen-state", on: true });
                });
            } else {
              setIsTheater(true);
              lockLandscapeOrientation();
              sendVidrift({ type: "vidrift:fullscreen-state", on: true });
            }
          } else {
            const doc = document as FullscreenDocument;
            const fsEl =
              doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
            setIsTheater(false);
            if (fsEl) {
              void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
            }
            restorePortraitOrientation(true);
            sendVidrift({ type: "vidrift:fullscreen-state", on: false });
          }
          return;
        } else if (type === "vidrift:command-error") {
          const reason = String(msg.reason || "");
          if (reason === "click-required") {
            const field = String(msg.field || msg.command || "");
            setVidriftPassThrough(true);
            showVidriftNotice(
              field.includes("cast")
                ? "Tap the Cast button inside the video to pick a TV."
                : "Click inside the player once to enable sound & controls.",
              6000
            );
          } else if (reason === "not-ready") {
            showVidriftNotice("Video is still loading — try again in a moment.");
          } else if (reason === "unavailable") {
            showVidriftNotice("No Cast device available right now.");
          } else if (reason === "invalid") {
            showVidriftNotice("That option isn't available for this stream.");
          }
          return;
        }
      }

      const { isPlayback, isFatalError } = readMessageSignals(event.data);
      if (isPlayback) {
        hasPlaybackRef.current = true;
        setPlayingFrameKey(frameKey);
      } else if (
        isFatalError &&
        sourcePreference === "auto" &&
        !hasPlaybackRef.current
      ) {
        advanceToNextSource({
          allowWrap: false,
          reasonPrefix: "reported a playback error",
        });
      }

      const { progressSeconds, durationSeconds, shouldFlush } =
        readPlaybackProgress(
          event.data,
          trackingRef.current?.tmdbId,
          trackingRef.current?.season,
          trackingRef.current?.episode
        );
      if (progressSeconds !== null) {
        const target = resumeTargetRef.current;
        if (target !== null) {
          if (!hasReachedResumePoint(progressSeconds, target)) return;
          resumeTargetRef.current = null;
        }
        const knownDuration =
          durationSeconds ??
          latestProgressRef.current?.duration ??
          trackingRef.current?.durationSeconds ??
          0;
        latestProgressRef.current = {
          progress: progressSeconds,
          duration: knownDuration,
        };
        savePlaybackProgress(shouldFlush);
      } else if (shouldFlush) {
        savePlaybackProgress(true);
      }
    }

    window.addEventListener("message", handlePlayerMessage);
    return () => window.removeEventListener("message", handlePlayerMessage);
  }, [
    advanceToNextSource,
    backHref,
    frameKey,
    onExit,
    onNextEpisode,
    router,
    savePlaybackProgress,
    sendVidrift,
    showVidriftNotice,
    sourcePreference,
  ]);

  // Auto-dismiss status notice after 6s
  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => setStatusMessage(null), 6000);
    return () => clearTimeout(timer);
  }, [statusMessage]);

  // Close popovers/sheets on outside click/touch or Escape
  useEffect(() => {
    if (!sourceMenuOpen && !actionsMenuOpen) return;

    function handleOutside(e: MouseEvent | TouchEvent) {
      const target = e.target as Node;
      if (
        sourceMenuOpen &&
        !isMobileView &&
        sourceMenuRef.current &&
        !sourceMenuRef.current.contains(target)
      ) {
        setSourceMenuOpen(false);
      }
      if (
        actionsMenuOpen &&
        actionsMenuRef.current &&
        !actionsMenuRef.current.contains(target)
      ) {
        setActionsMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSourceMenuOpen(false);
        setActionsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [sourceMenuOpen, actionsMenuOpen, isMobileView]);

  function handleToggleSourceMenu() {
    setActionsMenuOpen(false);
    if (typeof window !== "undefined") {
      setIsMobileView(window.matchMedia("(max-width: 639px)").matches);
    }
    setSourceMenuOpen((prev) => !prev);
  }

  useEffect(() => {
    isTheaterRef.current = isTheater;
  }, [isTheater]);

  // Sync UI state and enforce landscape orientation on BOTH inside-iframe and outside fullscreen
  useEffect(() => {
    const doc = document as FullscreenDocument;
    function handleFullscreenChange() {
      const fsEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      const active = Boolean(fsEl);
      setIsNativeFullscreen(active);

      if (exitRestoreTimerRef.current) {
        clearTimeout(exitRestoreTimerRef.current);
        exitRestoreTimerRef.current = null;
      }

      if (active) {
        wasNativeFullscreenRef.current = true;
        lockLandscapeOrientation();
        return;
      }

      // Only restore portrait if we genuinely exited an active native fullscreen session
      // (and debounce briefly so transient iframe fullscreen flickers on tap don't snap vertical)
      if (wasNativeFullscreenRef.current && !isTheaterRef.current) {
        wasNativeFullscreenRef.current = false;
        exitRestoreTimerRef.current = setTimeout(() => {
          const stillFs = Boolean(
            doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
          );
          if (!stillFs && !isTheaterRef.current) {
            restorePortraitOrientation(false);
          }
        }, 300);
      }
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange
      );
      if (exitRestoreTimerRef.current) {
        clearTimeout(exitRestoreTimerRef.current);
        exitRestoreTimerRef.current = null;
      }
      if (wasNativeFullscreenRef.current || isTheaterRef.current) {
        restorePortraitOrientation(false);
      }
    };
  }, []);

  // Track portrait touch viewport during Theater fallback so CSS rotates player horizontally
  useEffect(() => {
    if (!isTheater) return;

    function syncTouchPortrait() {
      const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      setIsTouchPortrait(coarse && window.innerHeight > window.innerWidth);
    }

    syncTouchPortrait();
    window.addEventListener("resize", syncTouchPortrait);
    window.addEventListener("orientationchange", syncTouchPortrait);
    return () => {
      window.removeEventListener("resize", syncTouchPortrait);
      window.removeEventListener("orientationchange", syncTouchPortrait);
      setIsTouchPortrait(false);
    };
  }, [isTheater]);

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    const fsEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;

    if (fsEl || isTheater) {
      setIsTheater(false);
      wasNativeFullscreenRef.current = false;
      if (exitRestoreTimerRef.current) {
        clearTimeout(exitRestoreTimerRef.current);
        exitRestoreTimerRef.current = null;
      }
      if (fsEl) {
        try {
          if (doc.exitFullscreen) {
            await doc.exitFullscreen();
          } else if (doc.webkitExitFullscreen) {
            await doc.webkitExitFullscreen();
          }
        } catch {
          // Ignore exit errors
        }
      }
      restorePortraitOrientation(true);
      return;
    }

    const stage = playerStageRef.current;
    if (stage) {
      try {
        if (stage.requestFullscreen) {
          await stage.requestFullscreen({ navigationUI: "hide" });
        } else if (stage.webkitRequestFullscreen) {
          await stage.webkitRequestFullscreen();
        } else {
          setIsTheater(true);
          lockLandscapeOrientation();
          return;
        }
        wasNativeFullscreenRef.current = true;
        lockLandscapeOrientation();
        return;
      } catch {
        // Fall through to horizontal theater fallback (e.g. iOS Safari)
      }
    }

    setIsTheater(true);
    lockLandscapeOrientation();
  }, [isTheater]);

  function handleSelectPreference(pref: SourcePreference) {
    setStatusMessage(null);
    prepareReload();
    if (pref === "auto") {
      // Switching to Auto starts cleanly from the first healthy source (VidRift default)
      persistSkipped([]);
    } else {
      // Remove chosen source from skipped list if user picked it explicitly
      if (skippedSources.includes(pref)) {
        persistSkipped(skippedSources.filter((id) => id !== pref));
      }
    }

    setSourcePreference(pref);
    setSourceMenuOpen(false);
    try {
      window.localStorage.setItem(SOURCE_STORAGE_KEY, pref);
    } catch {
      // Ignore storage errors
    }
  }

  // Lock background scroll in theater mode, mobile sheet fill, or mobile source bottom sheet
  useBodyScrollLock(
    isTheater || vidriftMobileFill || (sourceMenuOpen && isMobileView)
  );

  function reloadCurrentSource() {
    prepareReload();
    setReloadKey((k) => k + 1);
  }

  const toggleVidriftUiMode = useCallback(() => {
    prepareReload();
    setVidriftNextUpVisible(false);
    setVidriftMobileFill(false);
    setUseVidriftCustomUi((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          VIDRIFT_CUSTOM_UI_KEY,
          next ? "custom" : "native"
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [prepareReload]);

  useEffect(() => {
    if (!isTheater) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsTheater(false);
        restorePortraitOrientation();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTheater]);

  return (
    <section
      style={isTheater ? undefined : { paddingTop: "env(safe-area-inset-top)" }}
      className={
        isTheater
          ? isTouchPortrait
            ? "fixed top-1/2 left-1/2 z-50 flex h-[100dvw] w-[100dvh] -translate-x-1/2 -translate-y-1/2 rotate-90 flex-col bg-black"
            : "fixed inset-0 z-50 flex flex-col bg-black"
          : "-mx-4 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl sm:mx-0 sm:rounded-2xl sm:border"
      }
    >
      {/* Player Header Bar: Single-row Back pill on left + Stream controls on right */}
      <div
        className={`relative z-20 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 sm:px-4 ${isTheater ? "" : "sm:rounded-t-2xl"
          }`}
      >
        <div
          className={`flex items-center gap-2 ${backHref && !isTheater ? "shrink-0" : "min-w-0"
            }`}
        >
          {backHref && !isTheater ? (
            <Link
              href={backHref}
              title={backLabel || "Back"}
              aria-label={backLabel || "Back"}
              className="group -ml-2 inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-2 text-sm font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)] active:opacity-75 sm:text-base"
            >
              <ArrowLeft className="h-5 w-5 shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <span>Back</span>
            </Link>
          ) : (
            <div className="flex min-w-0 items-center gap-2">
              <PlayCircle className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              <span className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                {title}
              </span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Responsive Stream Source Selector: Desktop Server Grid Popover / Mobile Bottom Sheet */}
          {sources && sources.length > 1 && (
            <div ref={sourceMenuRef} className="relative">
              <button
                type="button"
                onClick={handleToggleSourceMenu}
                aria-haspopup="dialog"
                aria-expanded={sourceMenuOpen}
                aria-label="Select stream source"
                className={`group flex h-10 max-w-[180px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition sm:max-w-none sm:gap-2 ${sourceMenuOpen
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-[0_0_20px_-6px_var(--accent-glow)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]/60"
                  }`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>

                {sourcePreference === "auto" ? (
                  <span className="flex items-center gap-1.5 truncate">
                    <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span>Auto</span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="font-bold text-[var(--accent-text)]">
                      {activeSource?.label ?? "Default"}
                    </span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 truncate">
                    <Server className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span className="font-bold">
                      {activeSource?.label ?? "Source"}
                    </span>
                  </span>
                )}

                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${sourceMenuOpen ? "rotate-180 text-[var(--accent)]" : ""
                    }`}
                />
              </button>

              {/* Desktop Popover: 2-Column Server Studio Grid */}
              {sourceMenuOpen && !isMobileView && (
                <div
                  role="dialog"
                  aria-label="Stream sources"
                  className="absolute right-0 top-full z-40 mt-2.5 w-[372px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/96 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Stream Servers ({sources.length})
                      </span>
                    </div>
                    <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                      Active: {activeSource?.label}
                    </span>
                  </div>

                  <div className="max-h-[360px] space-y-2.5 overflow-y-auto overscroll-contain p-3">
                    {/* Auto Failover Card */}
                    <button
                      type="button"
                      onClick={() => handleSelectPreference("auto")}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${sourcePreference === "auto"
                        ? "border-[var(--accent)]/60 bg-gradient-to-r from-[var(--accent-soft)] to-transparent text-[var(--text-primary)] shadow-sm"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-primary)] hover:border-[var(--accent)]/40"
                        }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${sourcePreference === "auto"
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--bg-elevated)] text-[var(--accent)]"
                            }`}
                        >
                          <Zap className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            <span>Smart Auto</span>
                            {sourcePreference === "auto" && (
                              <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">
                                On
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">
                            Starts on VidRift (Recommended) · auto-switches if needed
                          </p>
                        </div>
                      </div>
                      {sourcePreference === "auto" && (
                        <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                      )}
                    </button>

                    {/* Scalable 2-Column Server Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      {sources.map((src) => {
                        const meta =
                          SOURCE_META[src.id] ?? DEFAULT_SOURCE_META;
                        const isManualActive = sourcePreference === src.id;
                        const isAutoRunning =
                          sourcePreference === "auto" &&
                          activeSource?.id === src.id;
                        const isSkipped = skippedSources.includes(src.id);
                        const isRecommended = src.id === "vidrift";
                        const isFastest = src.id === "vidfast";

                        return (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() => handleSelectPreference(src.id)}
                            className={`flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                              isRecommended ? "nf-rec-card" : ""
                            } ${isManualActive
                              ? isRecommended
                                ? "border-amber-400 bg-amber-500/14 text-[var(--text-primary)] shadow-[0_0_22px_-10px_rgba(245,158,11,0.55)]"
                                : isFastest
                                  ? "border-emerald-400 bg-emerald-500/12 text-[var(--text-primary)] shadow-[0_0_20px_-10px_rgba(16,185,129,0.45)]"
                                  : "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-sm"
                              : isAutoRunning
                                ? isRecommended
                                  ? "border-amber-400/80 bg-amber-500/10 text-[var(--text-primary)] shadow-[0_0_20px_-10px_rgba(245,158,11,0.45)]"
                                  : "border-[var(--accent)]/60 bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                                : isRecommended
                                  ? "border-amber-500/45 bg-amber-500/8 text-[var(--text-primary)] shadow-[0_0_18px_-12px_rgba(245,158,11,0.4)] hover:border-amber-400/80"
                                  : isFastest
                                    ? "border-emerald-500/40 bg-emerald-500/6 text-[var(--text-primary)] hover:border-emerald-400/75"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 text-[var(--text-primary)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-elevated)]"
                              }`}
                          >
                            <div className="flex w-full items-center justify-between gap-1">
                              <span className="text-sm font-bold leading-tight">
                                {src.label}
                              </span>
                              {isManualActive ? (
                                <Check
                                  className={`h-4 w-4 shrink-0 ${
                                    isRecommended
                                      ? "text-amber-500 dark:text-amber-300"
                                      : isFastest
                                        ? "text-emerald-500 dark:text-emerald-400"
                                        : "text-[var(--accent)]"
                                  }`}
                                />
                              ) : isAutoRunning ? (
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    isRecommended
                                      ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                                      : "bg-emerald-400"
                                  }`}
                                />
                              ) : isSkipped ? (
                                <span className="text-[9px] font-semibold uppercase text-[var(--text-muted)]">
                                  Skipped
                                </span>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {meta.tags.map((tag, idx) => {
                                const colorClass =
                                  tag === "Recommended"
                                    ? RECOMMENDED_TAG_STYLE
                                    : tag === "Fastest"
                                      ? FASTEST_TAG_STYLE
                                      : idx === 0
                                        ? PRIMARY_TAG_STYLE
                                        : DEFAULT_TAG_STYLE;
                                return (
                                  <span
                                    key={tag}
                                    className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-[1px] text-[9px] font-semibold leading-tight ${colorClass}`}
                                  >
                                    {tag === "Recommended" && (
                                      <Sparkles className="nf-sparkle-twinkle h-2.5 w-2.5" />
                                    )}
                                    {tag === "Fastest" && (
                                      <Zap className="nf-bolt-pulse h-2.5 w-2.5" />
                                    )}
                                    {tag}
                                  </span>
                                );
                              })}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2">
                    <button
                      type="button"
                      onClick={() => {
                        reloadCurrentSource();
                        setSourceMenuOpen(false);
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Reload Source</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        advanceToNextSource({ allowWrap: true });
                        setSourceMenuOpen(false);
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent)] hover:text-white"
                    >
                      <span>Next Server</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Desktop Popover moved cleanly inside dropdown; mobile sheet renders outside header stacking context */}
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            {(!sources || sources.length <= 1) && (
              <button
                type="button"
                onClick={() => reloadCurrentSource()}
                title="Reload player"
                aria-label="Reload player"
                className="flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:w-auto sm:px-3"
              >
                <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Reload</span>
              </button>
            )}

            {isVidRiftActive && (
              <button
                type="button"
                onClick={toggleVidriftUiMode}
                title={
                  useVidriftCustomUi
                    ? "Switch to VidRift's built-in player UI (includes Downloads)"
                    : "Switch back to custom NextFlix controls"
                }
                aria-label="Toggle custom player UI"
                className={`hidden h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition sm:flex ${
                  useVidriftCustomUi
                    ? "border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]/60"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>{useVidriftCustomUi ? "Custom UI" : "Native UI"}</span>
              </button>
            )}

            {isTheater && (
              <button
                type="button"
                onClick={() => {
                  setIsTheater(false);
                  restorePortraitOrientation(true);
                }}
                aria-label="Exit fullscreen"
                className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Minimize2 className="h-4 w-4 text-[var(--accent)]" />
                <span>Exit</span>
              </button>
            )}

            {/* Single Toggle Menu for Fullscreen, Share & Open Source */}
            <div ref={actionsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setSourceMenuOpen(false);
                  setActionsMenuOpen((prev) => !prev);
                }}
                aria-haspopup="menu"
                aria-expanded={actionsMenuOpen}
                aria-label="Player options"
                title="More player options"
                className={`flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition sm:w-auto sm:px-3 ${actionsMenuOpen
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]/60"
                  }`}
              >
                <MoreHorizontal className="h-4 w-4" />
                <span className="hidden sm:inline">Options</span>
              </button>

              {actionsMenuOpen && (
                <div
                  role="menu"
                  aria-label="Player actions"
                  className="absolute right-0 top-full z-40 mt-2 w-52 space-y-1 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/96 p-2.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
                >
                  {isVidRiftActive && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        toggleVidriftUiMode();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)] sm:hidden"
                    >
                      <SlidersHorizontal className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                      <div className="min-w-0">
                        <div className="leading-tight">
                          {useVidriftCustomUi
                            ? "Native Player"
                            : "Custom Player"}
                        </div>
                        <div className="text-[10px] font-normal text-[var(--text-muted)]">
                          {useVidriftCustomUi
                            ? "Downloads, SRT & sleep timer"
                            : "Back to NextFlix controls"}
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      void handleToggleFullscreen();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                  >
                    {isExpanded ? (
                      <>
                        <Minimize2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span>Exit Fullscreen</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span>Fullscreen</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      setShareOpen(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                  >
                    <Share2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>Share</span>
                  </button>

                  <a
                    href={activeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setActionsMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>Open Source</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Auto Failover / Switch Notification */}
      {statusMessage && (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--accent-soft)] px-4 py-1.5 text-xs font-medium text-[var(--accent-text)]">
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss source message"
            className="cursor-pointer rounded p-0.5 hover:bg-black/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Responsive 16:9 Stream Iframe Container */}
      <div
        className={
          isTheater
            ? "relative flex flex-1 w-full bg-black"
            : "w-full overflow-hidden bg-black sm:rounded-b-2xl"
        }
      >
        <div
          className={
            isTheater
              ? "relative flex-1 w-full bg-black"
              : "nf-player-frame mx-auto w-full max-w-[calc(82vh*16/9)] bg-black"
          }
        >
        <div
          ref={playerStageRef}
          onMouseMove={
            isVidRiftActive && useVidriftCustomUi
              ? () => {
                  const now = Date.now();
                  if (now - lastPointerWakeRef.current > 400) {
                    lastPointerWakeRef.current = now;
                    setVidriftPointerWakeTick((n) => n + 1);
                  }
                }
              : undefined
          }
          className={
            vidriftMobileFill
              ? "fixed inset-0 z-50 h-[100dvh] w-full bg-black"
              : isExpanded
                ? "relative h-full w-full bg-black"
                : "relative w-full overflow-hidden bg-black pt-[56.25%]"
          }
        >
          <iframe
            ref={iframeRef}
            key={frameKey}
            src={activeUrl}
            title={title}
            width="100%"
            height="100%"
            onLoad={() => {
              hasLoadedRef.current = true;
              setLoadedFrameKey(frameKey);
              if (isVidRiftActive) {
                activeVidriftOriginRef.current = getVidRiftOrigin();
                sendVidrift({ type: "vidrift:get-state" });
                sendVidrift({
                  type: "vidrift:fullscreen-state",
                  on: isExpandedRef.current,
                });
                if (trackingRef.current?.mediaType === "tv") {
                  sendVidrift({
                    type: "vidrift:nextup-info",
                    next: nextEpisode
                      ? {
                          season: nextEpisode.season,
                          episode: nextEpisode.episode,
                          ...(nextEpisode.name
                            ? { name: nextEpisode.name }
                            : {}),
                          ...(nextEpisode.still?.startsWith("https://")
                            ? { still: nextEpisode.still }
                            : {}),
                        }
                      : null,
                  });
                }
                if (frameResumeAt) {
                  sendVidrift({
                    type: "vidrift:resume",
                    currentTime: frameResumeAt,
                  });
                }
              }
            }}
            className="absolute inset-0 block h-full w-full border-0"
            allowFullScreen
            allow="autoplay *; encrypted-media *; picture-in-picture *; fullscreen *"
            referrerPolicy="strict-origin-when-cross-origin"
          />

          {isVidRiftActive && useVidriftCustomUi && !isIframeLoading && (
            <VidriftCustomControls
              state={vidriftState}
              currentTime={vidriftTime}
              currentTimeUpdatedAt={vidriftTimeUpdatedAt}
              duration={vidriftDuration || tracking?.durationSeconds || 0}
              title={title}
              subtitle={subtitle}
              isExpanded={isExpanded}
              uiVisibleFromPlayer={vidriftUiVisible}
              pointerWakeTick={vidriftPointerWakeTick}
              hasInteracted={vidriftHasInteracted}
              passThrough={vidriftPassThrough}
              notice={vidriftNotice}
              onDismissNotice={() => setVidriftNotice(null)}
              nextEpisode={nextEpisode}
              nextUpVisible={vidriftNextUpVisible}
              onDismissNextUp={() => setVidriftNextUpVisible(false)}
              onPlayNextEpisode={
                onNextEpisode
                  ? () => {
                      setVidriftNextUpVisible(false);
                      onNextEpisode();
                    }
                  : undefined
              }
              onToggleFullscreen={() => void handleToggleFullscreen()}
              onExit={
                isExpanded
                  ? () => void handleToggleFullscreen()
                  : onExit ?? (backHref ? () => router.push(backHref) : undefined)
              }
              onSwitchToNativeUi={toggleVidriftUiMode}
              send={sendVidrift}
              onOptimisticSeek={(t) => {
                resumeTargetRef.current = null;
                latestProgressRef.current = {
                  progress: t,
                  duration:
                    latestProgressRef.current?.duration ?? vidriftDuration,
                };
                setVidriftTime(t);
                setVidriftTimeUpdatedAt(Date.now());
              }}
            />
          )}

          {/* Remote/keyboard stop for players that draw their own controls: Enter moves into the player */}
          {!isIframeLoading && !hasCustomStage && (
            <div
              data-player-stage="true"
              data-spatial-default="true"
              role="button"
              tabIndex={0}
              aria-label="Video player. Press Enter to use its controls."
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                e.stopPropagation();
                if (isVidRiftActive) sendVidrift({ type: "vidrift:play" });
                iframeRef.current?.focus();
              }}
              className="pointer-events-none absolute inset-0 z-10"
            />
          )}

          {isIframeLoading && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 backdrop-blur-xs">
              <Loader2 className="h-9 w-9 animate-spin text-[var(--accent)]" />
              <p className="text-xs font-semibold text-zinc-200 sm:text-sm">
                Loading {activeSource?.label || "stream"} player...
              </p>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Mobile Native-Style Bottom Sheet Drawer (outside header z-20 context so it overlays cleanly) */}
      {sources && sources.length > 1 && sourceMenuOpen && isMobileView && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Stream source"
          onClick={() => setSourceMenuOpen(false)}
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[26px] border-t border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-4 pt-3 pb-[calc(1.15rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-subtle)]" />

            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Stream Source
                </h3>
                <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                  {activeSource?.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSourceMenuOpen(false)}
                aria-label="Close server selector"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[50vh] space-y-2.5 overflow-y-auto overscroll-contain">
              {/* Compact Auto Toggle with concise helper note */}
              <button
                type="button"
                onClick={() => handleSelectPreference("auto")}
                className={`flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${sourcePreference === "auto"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-primary)]"
                  }`}
              >
                <div className="flex items-center gap-2.5">
                  <Zap className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <div>
                    <div className="text-sm font-bold leading-tight">
                      Smart Auto
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Starts on VidRift (Recommended) · auto-switches
                    </div>
                  </div>
                </div>
                {sourcePreference === "auto" && (
                  <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                )}
              </button>

              {/* Balanced 2-Column Source Grid with 2-word info tags */}
              <div className="grid grid-cols-2 gap-2">
                {sources.map((src) => {
                  const meta = SOURCE_META[src.id] ?? DEFAULT_SOURCE_META;
                  const isManualActive = sourcePreference === src.id;
                  const isAutoRunning =
                    sourcePreference === "auto" && activeSource?.id === src.id;
                  const isSkipped = skippedSources.includes(src.id);
                  const isRecommended = src.id === "vidrift";
                  const isFastest = src.id === "vidfast";

                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => handleSelectPreference(src.id)}
                      className={`flex min-h-[60px] cursor-pointer flex-col justify-between gap-1 rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                        isRecommended ? "nf-rec-card" : ""
                      } ${isManualActive
                        ? isRecommended
                          ? "border-amber-400 bg-amber-500/14 text-[var(--text-primary)] shadow-[0_0_22px_-10px_rgba(245,158,11,0.5)]"
                          : isFastest
                            ? "border-emerald-400 bg-emerald-500/12 text-[var(--text-primary)]"
                            : "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : isAutoRunning
                          ? isRecommended
                            ? "border-amber-400/80 bg-amber-500/10 text-[var(--text-primary)]"
                            : "border-[var(--accent)]/60 bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                          : isRecommended
                            ? "border-amber-500/45 bg-amber-500/8 text-[var(--text-primary)]"
                            : isFastest
                              ? "border-emerald-500/40 bg-emerald-500/6 text-[var(--text-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 text-[var(--text-primary)]"
                        }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <span
                          className={`truncate text-sm font-bold ${isSkipped && !isAutoRunning && !isManualActive
                            ? "text-[var(--text-muted)] line-through"
                            : ""
                            }`}
                        >
                          {src.label}
                        </span>

                        {isManualActive ? (
                          <Check
                            className={`h-4 w-4 shrink-0 ${
                              isRecommended
                                ? "text-amber-500 dark:text-amber-300"
                                : isFastest
                                  ? "text-emerald-500 dark:text-emerald-400"
                                  : "text-[var(--accent)]"
                            }`}
                          />
                        ) : isAutoRunning ? (
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isRecommended
                                ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                                : "bg-emerald-400"
                            }`}
                          />
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        {isRecommended ? (
                          <span className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-[1px] text-[9px] font-bold ${RECOMMENDED_TAG_STYLE}`}>
                            <Sparkles className="nf-sparkle-twinkle h-2.5 w-2.5" />
                            Recommended
                          </span>
                        ) : isFastest ? (
                          <span className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-[1px] text-[9px] font-bold ${FASTEST_TAG_STYLE}`}>
                            <Zap className="nf-bolt-pulse h-2.5 w-2.5" />
                            Fastest
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            {meta.badge}
                          </span>
                        )}
                        {isSkipped && !isAutoRunning && !isManualActive && (
                          <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                            Skipped
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  reloadCurrentSource();
                  setSourceMenuOpen(false);
                }}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-[0.99]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reload source</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  advanceToNextSource({ allowWrap: true });
                  setSourceMenuOpen(false);
                }}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-text)] transition active:scale-[0.99]"
              >
                <span>Next source</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        mediaTitle={shareTitle || title}
        mediaSubtitle={shareSubtitle || subtitle}
        sharePath={sharePath}
      />
    </section>
  );
}
