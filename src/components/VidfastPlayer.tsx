"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ShareModal } from "@/components/ShareModal";
import { THEME_PLAYER_COLORS, useTheme } from "@/components/ThemeProvider";
import { clearBecauseYouWatchedCache } from "@/hooks/useBecauseYouWatched";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  applyPlayerThemeParams,
  type StreamSourceId,
  type StreamSourceOption,
} from "@/lib/media";

const SOURCE_STORAGE_KEY = "nextflix_stream_source";
const SKIPPED_SOURCES_KEY = "nextflix_skipped_sources";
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

const SOURCE_META: Partial<Record<StreamSourceId, SourceMeta>> = {
  vidfast: {
    badge: "4K · Multi",
    tags: ["4K", "Multi-Sub", "Sync"],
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
    /^(cinesrc|vidfast|vidora|vidlink|vidcore):/,
    ""
  );
  const code = String(obj.code ?? nested?.code ?? "").toLowerCase();

  const isPlayback =
    eventName === "play" ||
    eventName === "playing" ||
    eventName === "timeupdate" ||
    eventName === "seeked" ||
    eventName === "pause" ||
    eventName === "loadedmetadata" ||
    eventName === "loadeddata" ||
    eventName === "sourceused" ||
    eventName === "media_data" ||
    (eventName === "playerstatus" && obj.playing === true);

  const isFatalError =
    eventName === "error" ||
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
    /^(cinesrc|vidfast|vidora|vidlink|vidcore):/,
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
    eventName === "pause" || eventName === "ended" || eventName === "complete";

  return { progressSeconds, durationSeconds, shouldFlush };
}

function appendStartAtParam(url: string, startAt?: number): string {
  if (!startAt || !Number.isFinite(startAt) || startAt < 10) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("startAt", String(Math.floor(startAt)));
    return parsed.toString();
  } catch {
    return url;
  }
}

const PROGRESS_SAVE_INTERVAL_MS = 25000;
const PROGRESS_MIN_DELTA_SEC = 5;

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
  /** Optional callback fired before switching stream source */
  onSourceChange?: (id: StreamSourceId) => void;
  /** Optional metadata to save throttled playback progress to MongoDB */
  tracking?: PlayerTrackingMeta;
  /** Optional resume timestamp in seconds (passed as ?startAt= on VidLink) */
  startAt?: number;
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
  onSourceChange,
  tracking,
  startAt,
  title,
  subtitle,
  shareTitle,
  shareSubtitle,
  sharePath,
  backHref,
  backLabel,
}: VidfastPlayerProps) {
  const { user } = useAuth();
  const playerStageRef = useRef<FullscreenDivElement | null>(null);
  const sourceMenuRef = useRef<HTMLDivElement | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);
  const hasLoadedRef = useRef(false);
  const hasPlaybackRef = useRef(false);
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
    }
  });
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

  const isExpanded = isTheater || isNativeFullscreen;

  // Restore saved stream preference & session-skipped sources on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SOURCE_STORAGE_KEY);
      if (saved === "auto" || isValidStreamSource(saved)) {
        queueMicrotask(() => setSourcePreference(saved));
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
  const themedActiveUrl =
    activeSource?.id === "vidora" ||
      activeSource?.id === "vidlink" ||
      activeSource?.id === "vidcore"
      ? applyPlayerThemeParams(
        rawActiveUrl,
        THEME_PLAYER_COLORS[theme],
        activeSource.id === "vidcore" ? "theme-only" : "full"
      )
      : rawActiveUrl;
  const activeUrl =
    activeSource?.id === "vidlink"
      ? appendStartAtParam(themedActiveUrl, startAt)
      : themedActiveUrl;

  const frameKey = `${activeUrl}-${reloadKey}`;
  const [loadedFrameKey, setLoadedFrameKey] = useState<string | null>(null);
  const isIframeLoading = loadedFrameKey !== frameKey;

  // Reset per-frame playback/load flags and hide loading overlay after 4s fallback
  useEffect(() => {
    hasLoadedRef.current = false;
    hasPlaybackRef.current = false;
    const timer = setTimeout(() => {
      setLoadedFrameKey(frameKey);
    }, 4000);
    return () => clearTimeout(timer);
  }, [frameKey]);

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
        onSourceChange?.(untried.id);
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
        onSourceChange?.(next.id);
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
      onSourceChange,
      persistSkipped,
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

  // Listen to player postMessage signals to lock Auto on playback, fail over on fatal errors, and sync progress
  useEffect(() => {
    function handlePlayerMessage(event: MessageEvent) {
      const origin = (event.origin || "").toLowerCase();
      if (
        !origin.includes("vidfast") &&
        !origin.includes("cinesrc") &&
        !origin.includes("vidora") &&
        !origin.includes("vidlink") &&
        !origin.includes("vidcore")
      ) {
        return;
      }

      const { isPlayback, isFatalError } = readMessageSignals(event.data);
      if (isPlayback) {
        hasPlaybackRef.current = true;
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
  }, [advanceToNextSource, savePlaybackProgress, sourcePreference]);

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

  const isTheaterRef = useRef(false);
  const wasNativeFullscreenRef = useRef(false);
  const exitRestoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (pref === "auto") {
      // Switching to Auto starts cleanly from the first healthy source
      persistSkipped([]);
      const firstId = sources?.[0]?.id ?? "vidfast";
      onSourceChange?.(firstId);
    } else {
      onSourceChange?.(pref);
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

  // Lock background scroll in theater mode or mobile source bottom sheet
  useBodyScrollLock(isTheater || (sourceMenuOpen && isMobileView));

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
              className="group inline-flex h-10 shrink-0 items-center gap-2 pr-2 text-sm font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)] active:opacity-75 sm:text-base"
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
                            Smart backup — auto-switches if needed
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

                        return (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() => handleSelectPreference(src.id)}
                            className={`flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition ${isManualActive
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-sm"
                              : isAutoRunning
                                ? "border-[var(--accent)]/45 bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 text-[var(--text-primary)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-elevated)]"
                              }`}
                          >
                            <div className="flex w-full items-center justify-between gap-1">
                              <span className="text-sm font-bold leading-tight">
                                {src.label}
                              </span>
                              {isManualActive ? (
                                <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                              ) : isAutoRunning ? (
                                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                              ) : isSkipped ? (
                                <span className="text-[9px] font-semibold uppercase text-[var(--text-muted)]">
                                  Skipped
                                </span>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {meta.tags.map((tag, idx) => {
                                const colorClass =
                                  idx === 0
                                    ? PRIMARY_TAG_STYLE
                                    : DEFAULT_TAG_STYLE;
                                return (
                                  <span
                                    key={tag}
                                    className={`inline-flex items-center rounded-full border px-1.5 py-[1px] text-[9px] font-semibold leading-tight ${colorClass}`}
                                  >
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
                        setReloadKey((k) => k + 1);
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
                onClick={() => setReloadKey((k) => k + 1)}
                title="Reload player"
                aria-label="Reload player"
                className="flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:w-auto sm:px-3"
              >
                <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Reload</span>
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
                  className="absolute right-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/96 p-1.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
                >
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
            ? "relative flex-1 w-full bg-black"
            : "mx-auto w-full max-w-[calc(82vh*16/9)] overflow-hidden bg-black sm:rounded-b-2xl"
        }
      >
        <div
          ref={playerStageRef}
          className={
            isExpanded
              ? "relative h-full w-full bg-black"
              : "relative w-full overflow-hidden bg-black pt-[56.25%]"
          }
        >
          <iframe
            key={frameKey}
            src={activeUrl}
            title={title}
            width="100%"
            height="100%"
            onLoad={() => {
              hasLoadedRef.current = true;
              setLoadedFrameKey(frameKey);
            }}
            className="absolute inset-0 block h-full w-full border-0"
            allowFullScreen
            allow="autoplay *; encrypted-media *; picture-in-picture *; fullscreen *"
            referrerPolicy="origin"
          />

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
                      Smart auto-switch if needed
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

                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => handleSelectPreference(src.id)}
                      className={`flex min-h-[60px] cursor-pointer flex-col justify-between gap-1 rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${isManualActive
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : isAutoRunning
                          ? "border-[var(--accent)]/45 bg-[var(--bg-elevated)] text-[var(--text-primary)]"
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
                          <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        ) : isAutoRunning ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          {meta.badge}
                        </span>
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
                  setReloadKey((k) => k + 1);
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
