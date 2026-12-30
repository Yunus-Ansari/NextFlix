"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { ImageWithFallback } from "@/components/ImageWithFallback";
import {
  ArrowLeft,
  Cast,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Settings,
  SkipForward,
  SlidersHorizontal,
  Subtitles,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

export interface VidriftOptionItem {
  value: string;
  label: string;
  state?: "ready" | "failed" | "" | string;
}

export interface VidriftSubtitleStyle {
  size: number;
  color: string;
  background: "box" | "shadow" | string;
  font: "default" | "system" | "serif" | string;
  position: number;
}

export interface VidriftAniListInfo {
  id: number;
  mal?: number | null;
  episode?: number | null;
}

export interface VidriftState {
  tmdbId?: number;
  mediaType?: "movie" | "tv";
  season?: number | null;
  episode?: number | null;
  anilist?: VidriftAniListInfo | null;
  paused: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  speed: number;
  server?: string;
  servers: VidriftOptionItem[];
  source?: string;
  sources: VidriftOptionItem[];
  quality?: string;
  qualities: VidriftOptionItem[];
  audio?: string;
  audios: VidriftOptionItem[];
  subtitle?: string;
  subtitles: VidriftOptionItem[];
  subtitleStyle?: VidriftSubtitleStyle;
  subtitleOffset?: number;
  cast?: "unavailable" | "available" | "connecting" | "connected";
}

export interface VidriftNextEpisodeInfo {
  season: number;
  episode: number;
  name?: string;
  still?: string | null;
}

export interface VidriftCommandNotice {
  message: string;
  id: number;
}

export type VidriftSendFn = (message: Record<string, unknown>) => void;

interface VidriftCustomControlsProps {
  state: VidriftState | null;
  currentTime: number;
  currentTimeUpdatedAt: number;
  duration: number;
  title: string;
  subtitle?: string;
  isExpanded: boolean;
  uiVisibleFromPlayer: boolean;
  pointerWakeTick?: number;
  hasInteracted: boolean;
  /** Temporarily let clicks pass straight into the VidRift iframe when click-required is returned */
  passThrough?: boolean;
  notice: VidriftCommandNotice | null;
  onDismissNotice: () => void;
  nextEpisode?: VidriftNextEpisodeInfo | null;
  nextUpVisible: boolean;
  onDismissNextUp: () => void;
  onPlayNextEpisode?: () => void;
  onToggleFullscreen: () => void;
  onExit?: () => void;
  onSwitchToNativeUi: () => void;
  send: VidriftSendFn;
  onOptimisticSeek: (time: number) => void;
}

type OpenMenu = null | "settings" | "subtitles";
type SettingsSubPage = "main" | "quality" | "server" | "source" | "audio";

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SUB_SIZE_OPTIONS = [75, 100, 125, 150, 175];
const SUB_COLOR_OPTIONS = ["#ffffff", "#facc15", "#38bdf8", "#4ade80"];
const IDLE_HIDE_MS = 3000;
/** Longer than for a mouse, because moving along the controls takes several presses */
const KEYBOARD_IDLE_HIDE_MS = 5000;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M7.5 4.85c0-1.15 1.24-1.87 2.24-1.3l10.6 6.15c1 .58 1 2.02 0 2.6l-10.6 6.15c-1 .57-2.24-.15-2.24-1.3V4.85Z" />
    </svg>
  );
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <rect x="6" y="4.5" width="4.4" height="15" rx="1.6" />
      <rect x="13.6" y="4.5" width="4.4" height="15" rx="1.6" />
    </svg>
  );
}

function Skip10Icon({
  direction,
  size = "sm",
  pulseKey = 0,
}: {
  direction: "back" | "forward";
  size?: "sm" | "md" | "lg";
  pulseKey?: number;
}) {
  const animClass =
    pulseKey > 0
      ? direction === "back"
        ? "nf-skip-nudge-back"
        : "nf-skip-nudge-fwd"
      : "";

  const chevronClass =
    size === "lg"
      ? "h-5 w-5"
      : size === "md"
        ? "h-4 w-4"
        : "h-3.5 w-3.5";

  const labelClass =
    size === "lg"
      ? "text-[15px] font-bold tracking-tight"
      : size === "md"
        ? "text-[13px] font-bold tracking-tight"
        : "text-[11px] font-bold tracking-tight";

  if (direction === "back") {
    return (
      <span
        key={pulseKey}
        className={`inline-flex items-center gap-0.5 tabular-nums ${animClass}`}
      >
        <span className="inline-flex items-center -space-x-2.5">
          <ChevronLeft className={chevronClass} strokeWidth={2.3} />
          <ChevronLeft className={`${chevronClass} opacity-65`} strokeWidth={2.3} />
        </span>
        <span className={labelClass}>10</span>
      </span>
    );
  }

  return (
    <span
      key={pulseKey}
      className={`inline-flex items-center gap-0.5 tabular-nums ${animClass}`}
    >
      <span className={labelClass}>10</span>
      <span className="inline-flex items-center -space-x-2.5">
        <ChevronRight className={`${chevronClass} opacity-65`} strokeWidth={2.3} />
        <ChevronRight className={chevronClass} strokeWidth={2.3} />
      </span>
    </span>
  );
}

export function VidriftCustomControls({
  state,
  currentTime,
  currentTimeUpdatedAt,
  duration,
  title,
  subtitle,
  isExpanded,
  uiVisibleFromPlayer,
  pointerWakeTick = 0,
  hasInteracted,
  passThrough = false,
  notice,
  onDismissNotice,
  nextEpisode,
  nextUpVisible,
  onDismissNextUp,
  onPlayNextEpisode,
  onToggleFullscreen,
  onExit,
  onSwitchToNativeUi,
  send,
  onOptimisticSeek,
}: VidriftCustomControlsProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [settingsPage, setSettingsPage] = useState<SettingsSubPage>("main");
  const [subtitlePage, setSubtitlePage] = useState<"main" | "style">("main");
  const [showRemaining, setShowRemaining] = useState(true);
  const [isLocalActive, setIsLocalActive] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [castHintHide, setCastHintHide] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isCompactHeight, setIsCompactHeight] = useState(false);
  const [controlsForceHidden, setControlsForceHidden] = useState(false);
  const [hasKeyboardFocus, setHasKeyboardFocus] = useState(false);
  const [keyActivityTick, setKeyActivityTick] = useState(0);
  const [volumeAdjusting, setVolumeAdjusting] = useState(false);
  const [isDraggingVol, setIsDraggingVol] = useState(false);
  const [volHover, setVolHover] = useState(false);
  const [localVolume, setLocalVolume] = useState<number | null>(null);
  const [localMuted, setLocalMuted] = useState<boolean | null>(null);
  const [localPaused, setLocalPaused] = useState<boolean | null>(null);
  const [skipPulse, setSkipPulse] = useState<{
    dir: "back" | "forward";
    total: number;
    seq: number;
  } | null>(null);
  const [backPulseKey, setBackPulseKey] = useState(0);
  const [fwdPulseKey, setFwdPulseKey] = useState(0);
  const [isHoldFast, setIsHoldFast] = useState(false);
  const skipPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ time: number; zone: "left" | "center" | "right" } | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdActiveRef = useRef(false);
  const prevSpeedRef = useRef(1);

  const controlsRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const volumeBarRef = useRef<HTMLDivElement | null>(null);
  const lastVolumeRef = useRef<number>(1);
  const lastVolSendRef = useRef<number>(0);
  const volClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pauseClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const castHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Detect narrow mobile viewport (vertical bottom sheets & portrait center transport)
  // and compact viewport height (horizontal fullscreen side-drawer for Subtitles & Settings).
  useEffect(() => {
    const mqWidth = window.matchMedia("(max-width: 639px)");
    const mqHeight = window.matchMedia("(max-height: 540px)");
    const sync = () => {
      setIsMobileViewport(mqWidth.matches);
      setIsCompactHeight(mqHeight.matches);
    };
    sync();
    mqWidth.addEventListener("change", sync);
    mqHeight.addEventListener("change", sync);
    return () => {
      mqWidth.removeEventListener("change", sync);
      mqHeight.removeEventListener("change", sync);
    };
  }, []);

  // Only portal outside player when mobile AND not in native fullscreen (fullscreen elements mask document.body portals)
  const useMobileSheet = isMobileViewport && !isExpanded;
  const useSideDrawer = isExpanded && isCompactHeight;
  const isMobileLayout = isMobileViewport || useSideDrawer;
  useBodyScrollLock(Boolean(openMenu && useMobileSheet));

  const statePaused = state?.paused ?? true;
  const isPaused = localPaused ?? statePaused;
  const speed = state?.speed ?? 1;
  const volume = localVolume ?? state?.volume ?? 1;
  const muted = localMuted ?? state?.muted ?? false;
  const effectiveDuration = Math.max(duration || state?.duration || 0, 0);
  // VidRift's own loading screen puts its status text and progress bar where our play
  // controls sit, and they can't do anything yet, so they wait until there is a video.
  const isVideoReady = state
    ? state.duration > 0 || state.currentTime > 0
    : currentTime > 0;
  const whenReadyClass = isVideoReady
    ? "opacity-100 transition-opacity delay-500 duration-300"
    : "invisible opacity-0";

  // Drop optimistic pause override the moment VidRift confirms the matching state
  useEffect(() => {
    if (localPaused !== null && state?.paused === localPaused) {
      queueMicrotask(() => setLocalPaused(null));
      if (pauseClearTimerRef.current) {
        clearTimeout(pauseClearTimerRef.current);
        pauseClearTimerRef.current = null;
      }
    }
  }, [localPaused, state?.paused]);

  // Drop optimistic volume override once drag ends and VidRift reports back close to the target
  useEffect(() => {
    if (isDraggingVol || localVolume === null) return;
    if (
      state &&
      Math.abs((state.volume ?? 1) - localVolume) < 0.03 &&
      (localMuted === null || Boolean(state.muted) === localMuted)
    ) {
      queueMicrotask(() => {
        setLocalVolume(null);
        setLocalMuted(null);
      });
    }
  }, [isDraggingVol, localMuted, localVolume, state]);

  const bumpLocalVisibility = useCallback(() => {
    setControlsForceHidden(false);
    setIsLocalActive(true);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setIsLocalActive(false);
    }, IDLE_HIDE_MS);
  }, []);

  useEffect(() => {
    if (pointerWakeTick === 0) return;
    queueMicrotask(() => {
      // Only let passive pointer movement wake controls if user didn't explicitly tap to hide
      setControlsForceHidden((hidden) => {
        if (!hidden) bumpLocalVisibility();
        return hidden;
      });
    });
  }, [bumpLocalVisibility, pointerWakeTick]);

  // Smooth local clock interpolation while playing between VidRift's 5s progress updates
  useEffect(() => {
    if (isPaused || isScrubbing || !hasInteracted) return;
    const id = setInterval(() => setNowTick(Date.now()), 250);
    return () => clearInterval(id);
  }, [hasInteracted, isPaused, isScrubbing]);

  const interpolatedTime = useMemo(() => {
    if (isScrubbing && scrubTime !== null) return scrubTime;
    const base = Math.max(0, currentTime);
    if (isPaused || !currentTimeUpdatedAt) return base;
    const elapsedSec = Math.max(0, (nowTick - currentTimeUpdatedAt) / 1000);
    const projected = base + elapsedSec * speed;
    return effectiveDuration > 0
      ? Math.min(effectiveDuration, projected)
      : projected;
  }, [
    currentTime,
    currentTimeUpdatedAt,
    effectiveDuration,
    isPaused,
    isScrubbing,
    nowTick,
    scrubTime,
    speed,
  ]);

  const progressRatio =
    effectiveDuration > 0
      ? Math.min(1, Math.max(0, interpolatedTime / effectiveDuration))
      : 0;

  const showControls =
    !castHintHide &&
    (Boolean(openMenu) ||
      hasKeyboardFocus ||
      isScrubbing ||
      (!controlsForceHidden &&
        (isLocalActive || uiVisibleFromPlayer || isPaused || !hasInteracted)));

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (castHintTimerRef.current) clearTimeout(castHintTimerRef.current);
      if (skipPulseTimerRef.current) clearTimeout(skipPulseTimerRef.current);
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      if (volClearTimerRef.current) clearTimeout(volClearTimerRef.current);
      if (pauseClearTimerRef.current) clearTimeout(pauseClearTimerRef.current);
    };
  }, []);

  // Focus alone would keep the controls on screen for the whole movie when using a remote
  useEffect(() => {
    if (!hasKeyboardFocus || isPaused || openMenu || isScrubbing) return;
    const id = setTimeout(() => setHasKeyboardFocus(false), KEYBOARD_IDLE_HIDE_MS);
    return () => clearTimeout(id);
  }, [hasKeyboardFocus, isPaused, isScrubbing, keyActivityTick, openMenu]);

  const closeMenu = useCallback(() => {
    setOpenMenu(null);
    setSettingsPage("main");
    setSubtitlePage("main");
  }, []);

  // Close desktop/fullscreen popover on outside click; Escape closes any menu
  useEffect(() => {
    if (!openMenu) return;

    function handleOutside(e: MouseEvent | TouchEvent) {
      if (useMobileSheet || useSideDrawer) return;
      const target = e.target as Node;
      if (
        controlsRef.current &&
        !controlsRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        closeMenu();
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeMenu();
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [closeMenu, openMenu, useMobileSheet, useSideDrawer]);

  const handleSkip = useCallback(
    (seconds: number) => {
      const dir = seconds < 0 ? "back" : "forward";
      if (dir === "back") setBackPulseKey((k) => k + 1);
      else setFwdPulseKey((k) => k + 1);

      setSkipPulse((prev) => ({
        dir,
        total:
          prev && prev.dir === dir
            ? prev.total + Math.abs(seconds)
            : Math.abs(seconds),
        seq: (prev?.seq ?? 0) + 1,
      }));
      if (skipPulseTimerRef.current) clearTimeout(skipPulseTimerRef.current);
      skipPulseTimerRef.current = setTimeout(() => setSkipPulse(null), 680);

      // Prefer exact vidrift:resume seek when we know playback time so VidRift's own native white seek ball doesn't flash over our custom animation
      if (effectiveDuration > 0 || interpolatedTime > 0) {
        const nextTime = Math.max(
          0,
          effectiveDuration > 0
            ? Math.min(effectiveDuration, interpolatedTime + seconds)
            : interpolatedTime + seconds
        );
        onOptimisticSeek(nextTime);
        send({ type: "vidrift:resume", currentTime: nextTime });
      } else {
        send({ type: "vidrift:skip", seconds });
      }
      bumpLocalVisibility();
    },
    [bumpLocalVisibility, effectiveDuration, interpolatedTime, onOptimisticSeek, send]
  );

  // Parent-window keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      const onPlayerStage = Boolean(target?.hasAttribute("data-player-stage"));
      const onSeekSlider = target?.getAttribute("aria-label") === "Seek timeline";
      const onVolumeSlider = target?.getAttribute("aria-label") === "Volume";
      const inPlayerControl = Boolean(
        target?.closest('[data-nextflix-custom-player="true"]')
      );
      const inDialog = Boolean(
        target?.closest('[role="dialog"], [role="menu"], [role="listbox"]')
      );

      if (inPlayerControl && !onPlayerStage) {
        // Any key brings hidden controls back and restarts the hide countdown
        setHasKeyboardFocus(true);
        setKeyActivityTick((n) => n + 1);
        bumpLocalVisibility();
      }

      if (e.key === "Enter" && onPlayerStage) {
        // Enter on outer Player Frame enters player mode directly on the Seek bar (without pausing)
        e.preventDefault();
        setHasKeyboardFocus(true);
        bumpLocalVisibility();
        requestAnimationFrame(() => {
          progressBarRef.current?.focus({ preventScroll: true });
        });
        return;
      }

      if (e.key === "Enter" && onVolumeSlider && !openMenu && !inDialog) {
        // Enter toggles active volume adjustment mode (Left/Right adjust volume while active)
        e.preventDefault();
        setVolumeAdjusting((prev) => !prev);
        bumpLocalVisibility();
        return;
      }

      if (e.key === "Escape" && inPlayerControl && !onPlayerStage && !openMenu && !inDialog && !isExpanded) {
        if (volumeAdjusting && onVolumeSlider) {
          e.preventDefault();
          setVolumeAdjusting(false);
          return;
        }
        const stageEl = controlsRef.current?.querySelector<HTMLElement>(
          '[data-player-stage="true"]'
        );
        if (stageEl) {
          e.preventDefault();
          setHasKeyboardFocus(false);
          setVolumeAdjusting(false);
          stageEl.focus({ preventScroll: true });
          return;
        }
      }

      if (key === " " || key === "k") {
        if (
          !onPlayerStage &&
          (target?.tagName === "BUTTON" || target?.tagName === "A")
        ) {
          return;
        }
        e.preventDefault();
        const nextPaused = !isPaused;
        setLocalPaused(nextPaused);
        if (pauseClearTimerRef.current) clearTimeout(pauseClearTimerRef.current);
        pauseClearTimerRef.current = setTimeout(() => setLocalPaused(null), 1000);
        send({ type: nextPaused ? "vidrift:pause" : "vidrift:play" });
        bumpLocalVisibility();
      } else if (key === "l") {
        e.preventDefault();
        handleSkip(10);
      } else if (key === "j") {
        e.preventDefault();
        handleSkip(-10);
      } else if (
        (e.key === "ArrowRight" || e.key === "ArrowLeft") &&
        !openMenu &&
        !inDialog
      ) {
        // Scope ArrowLeft/ArrowRight strictly to the Seek timeline, Volume slider,
        // or fullscreen idle background. Never accidentally seek from the outer Player Frame.
        if (onVolumeSlider && volumeAdjusting) {
          e.preventDefault();
          const curVol = muted ? 0 : Math.min(1, Math.max(0, volume));
          const delta = e.key === "ArrowRight" ? 0.05 : -0.05;
          const nextVol = Math.min(
            1,
            Math.max(0, Math.round((curVol + delta) * 100) / 100)
          );
          if (nextVol > 0) lastVolumeRef.current = nextVol;
          setLocalVolume(nextVol);
          setLocalMuted(nextVol === 0);
          if (volClearTimerRef.current) clearTimeout(volClearTimerRef.current);
          volClearTimerRef.current = setTimeout(() => {
            setLocalMuted(null);
            setLocalVolume(null);
          }, 600);
          send({ type: "vidrift:set", volume: nextVol, muted: nextVol === 0 });
          bumpLocalVisibility();
        } else if (
          onSeekSlider ||
          (isExpanded && !inPlayerControl && (!target || target === document.body))
        ) {
          e.preventDefault();
          handleSkip(e.key === "ArrowRight" ? 10 : -10);
        }
      } else if (key === "m") {
        e.preventDefault();
        send({ type: "vidrift:set", muted: !muted });
        bumpLocalVisibility();
      } else if (key === "f") {
        e.preventDefault();
        onToggleFullscreen();
        bumpLocalVisibility();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    bumpLocalVisibility,
    handleSkip,
    isExpanded,
    isPaused,
    muted,
    onToggleFullscreen,
    openMenu,
    send,
    volume,
    volumeAdjusting,
  ]);

  // Play/Pause, Rewind and Fast Forward buttons on a TV remote (sent by the Android TV app)
  useEffect(() => {
    function handleMediaKey(e: Event) {
      const action = (e as CustomEvent<string>).detail;
      if (action === "rewind" || action === "forward") {
        handleSkip(action === "forward" ? 10 : -10);
        return;
      }
      const nextPaused = action === "toggle" ? !isPaused : action === "pause";
      setLocalPaused(nextPaused);
      if (pauseClearTimerRef.current) clearTimeout(pauseClearTimerRef.current);
      pauseClearTimerRef.current = setTimeout(() => setLocalPaused(null), 1000);
      send({ type: nextPaused ? "vidrift:pause" : "vidrift:play" });
      bumpLocalVisibility();
    }
    window.addEventListener("nextflix:media-key", handleMediaKey);
    return () => window.removeEventListener("nextflix:media-key", handleMediaKey);
  }, [bumpLocalVisibility, handleSkip, isPaused, send]);

  const computeRatioFromClientX = useCallback((clientX: number): number => {
    const el = progressBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }, []);

  const handleScrubPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (effectiveDuration <= 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = computeRatioFromClientX(e.clientX);
    setIsScrubbing(true);
    setScrubTime(ratio * effectiveDuration);
    bumpLocalVisibility();
  };

  const handleScrubPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ratio = computeRatioFromClientX(e.clientX);
    setHoverRatio(ratio);
    if (isScrubbing && effectiveDuration > 0) {
      setScrubTime(ratio * effectiveDuration);
      bumpLocalVisibility();
    }
  };

  const handleScrubPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
    const finalTime =
      effectiveDuration > 0
        ? computeRatioFromClientX(e.clientX) * effectiveDuration
        : (scrubTime ?? 0);
    setIsScrubbing(false);
    setScrubTime(null);
    onOptimisticSeek(finalTime);
    send({ type: "vidrift:resume", currentTime: finalTime });
    bumpLocalVisibility();
  };

  const handleTogglePlay = () => {
    const nextPaused = !isPaused;
    // Flip icon immediately (optimistic UI) instead of waiting for iframe postMessage round-trip
    setLocalPaused(nextPaused);
    if (pauseClearTimerRef.current) clearTimeout(pauseClearTimerRef.current);
    pauseClearTimerRef.current = setTimeout(() => {
      setLocalPaused(null);
    }, 1000);
    send({ type: nextPaused ? "vidrift:pause" : "vidrift:play" });
    bumpLocalVisibility();
  };

  const handleToggleMute = () => {
    if (muted || volume === 0) {
      const restored = lastVolumeRef.current > 0 ? lastVolumeRef.current : 1;
      setLocalMuted(false);
      setLocalVolume(restored);
      send({ type: "vidrift:set", muted: false, volume: restored });
    } else {
      lastVolumeRef.current = volume;
      setLocalMuted(true);
      send({ type: "vidrift:set", muted: true });
    }
    if (volClearTimerRef.current) clearTimeout(volClearTimerRef.current);
    volClearTimerRef.current = setTimeout(() => {
      setLocalMuted(null);
      setLocalVolume(null);
    }, 600);
    bumpLocalVisibility();
  };

  const handleVolumeChange = (next: number, forceSend = false) => {
    const clamped = Math.min(1, Math.max(0, next));
    if (clamped > 0) lastVolumeRef.current = clamped;
    // Instant 60fps local visual update
    setLocalVolume(clamped);
    setLocalMuted(clamped === 0);
    // Throttle cross-origin postMessage so dragging stays silky smooth
    const now = performance.now();
    if (forceSend || now - lastVolSendRef.current >= 40) {
      lastVolSendRef.current = now;
      send({ type: "vidrift:set", volume: clamped, muted: clamped === 0 });
    }
    bumpLocalVisibility();
  };

  const computeVolumeFromClientX = useCallback((clientX: number): number => {
    const el = volumeBarRef.current;
    if (!el) return 1;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 1;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }, []);

  const handleVolPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingVol(true);
    if (volClearTimerRef.current) clearTimeout(volClearTimerRef.current);
    handleVolumeChange(computeVolumeFromClientX(e.clientX), true);
  };

  const handleVolPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingVol) return;
    e.stopPropagation();
    handleVolumeChange(computeVolumeFromClientX(e.clientX), false);
  };

  const handleVolPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingVol) return;
    e.stopPropagation();
    const finalVol = computeVolumeFromClientX(e.clientX);
    handleVolumeChange(finalVol, true);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
    setIsDraggingVol(false);
    if (volClearTimerRef.current) clearTimeout(volClearTimerRef.current);
    volClearTimerRef.current = setTimeout(() => {
      setLocalVolume(null);
      setLocalMuted(null);
    }, 500);
  };

  const effectiveVolume = muted ? 0 : Math.min(1, Math.max(0, volume));

  const handleCast = () => {
    send({ type: "vidrift:cast" });
    closeMenu();
    setCastHintHide(true);
    if (castHintTimerRef.current) clearTimeout(castHintTimerRef.current);
    castHintTimerRef.current = setTimeout(() => setCastHintHide(false), 8200);
  };

  const activeServerLabel =
    state?.servers.find((s) => s.value === state.server)?.label ??
    state?.server ??
    "Auto";
  const activeQualityLabel =
    state?.qualities.find((q) => q.value === state.quality)?.label ??
    (state?.quality || "Auto");
  const activeSourceLabel =
    state?.sources.find((s) => s.value === state.source)?.label ??
    state?.source ??
    "Default";
  const activeAudioLabel =
    state?.audios.find((a) => a.value === state.audio)?.label ??
    (state?.audios.length ? state.audio || "Default" : "Single");
  const activeSubtitleObj = state?.subtitles.find(
    (s) => s.value === state.subtitle
  );
  const isSubtitleActive = Boolean(
    state?.subtitle && state.subtitle !== "off"
  );
  const activeSubtitleLabel = isSubtitleActive
    ? activeSubtitleObj?.label ?? state?.subtitle ?? "On"
    : "Off";

  const subStyle: VidriftSubtitleStyle = state?.subtitleStyle ?? {
    size: 100,
    color: "#ffffff",
    background: "shadow",
    font: "default",
    position: 0,
  };
  const subOffset = state?.subtitleOffset ?? 0;

  const previewFontFamily =
    subStyle.font === "serif"
      ? "Georgia, Cambria, serif"
      : subStyle.font === "system"
        ? "system-ui, -apple-system, sans-serif"
        : "Inter, ui-sans-serif, system-ui, sans-serif";

  // Shared Settings / Subtitles panel body used inside both the desktop popover and mobile vertical bottom sheet
  const renderMenuContent = (isSheet: boolean) => {
    const rowPad = isSheet ? "min-h-[48px] px-4 py-3 text-sm" : "px-3 py-2 text-xs";

    if (openMenu === "subtitles") {
      const styleSummary = `${subStyle.size}% · ${
        subStyle.background === "box" ? "Box" : "Shadow"
      }${subOffset !== 0 ? ` · ${subOffset > 0 ? `+${subOffset.toFixed(1)}s` : `${subOffset.toFixed(1)}s`}` : ""}`;

      if (subtitlePage === "style") {
        return (
          <div className={isSheet ? "space-y-4" : "space-y-3"}>
            {/* Style Header */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSubtitlePage("main")}
                className="flex cursor-pointer items-center gap-1 py-1 text-sm font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)]"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Style &amp; Timing</span>
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    send({
                      type: "vidrift:set",
                      subtitleStyle: {
                        size: 100,
                        color: "#ffffff",
                        background: "shadow",
                        font: "default",
                        position: 0,
                      },
                      subtitleOffset: 0,
                    })
                  }
                  className="cursor-pointer rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label="Close subtitles"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Live Cinema Preview */}
            <div className="relative flex h-16 items-end justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-b from-zinc-900 via-neutral-950 to-black px-4 pb-2.5">
              <span
                style={{
                  color: subStyle.color || "#ffffff",
                  fontFamily: previewFontFamily,
                  fontSize: `${Math.min(18, Math.max(11, 13 * (subStyle.size / 100)))}px`,
                  transform: `translateY(-${Math.min(20, (subStyle.position ?? 0) * 0.45)}px)`,
                  textShadow:
                    subStyle.background === "shadow"
                      ? "0 2px 6px rgba(0,0,0,0.95)"
                      : "none",
                  backgroundColor:
                    subStyle.background === "box"
                      ? "rgba(0,0,0,0.78)"
                      : "transparent",
                  padding: subStyle.background === "box" ? "3px 10px" : "0",
                  borderRadius: subStyle.background === "box" ? "6px" : "0",
                }}
                className="truncate font-medium transition-all duration-150"
              >
                Sample caption preview
              </span>
            </div>

            {/* Grouped, breathable controls */}
            <div className="space-y-3.5">
              {/* Size */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Size
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--accent-text)] tabular-nums">
                    {subStyle.size}%
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--bg-elevated)]/65 p-1">
                  {SUB_SIZE_OPTIONS.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        send({ type: "vidrift:set", subtitleStyle: { size: sz } })
                      }
                      className={`cursor-pointer rounded-lg font-semibold transition tabular-nums ${
                        isSheet ? "py-2 text-xs" : "py-1.5 text-[11px]"
                      } ${
                        subStyle.size === sz
                          ? "bg-[var(--accent)] text-white shadow-sm"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {sz}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Appearance + Text Color (clean separate rows) */}
              <div className="space-y-2.5 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Appearance
                  </span>
                  <div className="flex gap-1 rounded-lg bg-[var(--bg-surface-solid)]/70 p-0.5">
                    {(["shadow", "box"] as const).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() =>
                          send({
                            type: "vidrift:set",
                            subtitleStyle: { background: bg },
                          })
                        }
                        className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-semibold capitalize transition ${
                          subStyle.background === bg
                            ? "bg-[var(--accent)] text-white shadow-sm"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Text color
                  </span>
                  <div className="flex items-center gap-2.5">
                    {SUB_COLOR_OPTIONS.map((color) => {
                      const active = subStyle.color?.toLowerCase() === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Subtitle color ${color}`}
                          onClick={() =>
                            send({ type: "vidrift:set", subtitleStyle: { color } })
                          }
                          style={{ backgroundColor: color }}
                          className={`cursor-pointer rounded-full border transition ${
                            isSheet ? "h-7 w-7" : "h-5.5 w-5.5"
                          } ${
                            active
                              ? "scale-110 border-white ring-2 ring-[var(--accent)]"
                              : "border-black/25 opacity-85 hover:opacity-100"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Font
                  </span>
                  <div className="flex gap-1 rounded-lg bg-[var(--bg-surface-solid)]/70 p-0.5">
                    {(
                      [
                        { id: "default", label: "Default", family: "Inter, ui-sans-serif, system-ui, sans-serif" },
                        { id: "system", label: "System", family: "system-ui, -apple-system, sans-serif" },
                        { id: "serif", label: "Serif", family: "Georgia, Cambria, serif" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        style={{ fontFamily: f.family }}
                        onClick={() =>
                          send({ type: "vidrift:set", subtitleStyle: { font: f.id } })
                        }
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          subStyle.font === f.id
                            ? "bg-[var(--accent)] text-white shadow-sm"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Height & Timing Sync */}
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 px-3 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Height
                  </span>
                  <div className="flex flex-1 items-center justify-end gap-2.5">
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={2}
                      value={subStyle.position ?? 0}
                      onChange={(e) =>
                        send({
                          type: "vidrift:set",
                          subtitleStyle: { position: Number(e.target.value) },
                        })
                      }
                      aria-label="Subtitle vertical position"
                      className="h-1.5 w-32 cursor-pointer accent-[var(--accent)]"
                    />
                    <span className="w-8 text-right font-mono text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                      {subStyle.position ?? 0}%
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Timing sync
                  </span>
                  <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface-solid)]/75 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        send({
                          type: "vidrift:set",
                          subtitleOffset: Math.max(-30, subOffset - 0.5),
                        })
                      }
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                    >
                      −0.5s
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        send({ type: "vidrift:set", subtitleOffset: 0 })
                      }
                      title="Reset offset"
                      className="min-w-[52px] cursor-pointer rounded-lg bg-[var(--accent-soft)] px-2 py-1.5 text-center font-mono text-[11px] font-bold text-[var(--accent-text)] tabular-nums"
                    >
                      {subOffset > 0
                        ? `+${subOffset.toFixed(1)}s`
                        : `${subOffset.toFixed(1)}s`}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        send({
                          type: "vidrift:set",
                          subtitleOffset: Math.min(30, subOffset + 0.5),
                        })
                      }
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                    >
                      +0.5s
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      // Main uncluttered Subtitles track picker
      return (
        <div className={isSheet ? "space-y-3.5" : "space-y-2.5"}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3
                className={`font-bold text-[var(--text-primary)] ${
                  isSheet
                    ? "text-base"
                    : "text-xs tracking-wide uppercase text-[var(--text-muted)]"
                }`}
              >
                Subtitles
              </h3>
              {isSubtitleActive && (
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-text)]">
                  {activeSubtitleLabel}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Close subtitles"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Spacious, clean track list */}
          <div
            className={`divide-y divide-[var(--border-subtle)] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 ${
              isSheet
                ? "max-h-[48vh]"
                : useSideDrawer
                  ? "max-h-[calc(100vh-150px)]"
                  : "max-h-56"
            }`}
          >
            {(state?.subtitles?.length
              ? state.subtitles
              : [{ value: "off", label: "Off" }]
            ).map((sub) => {
              const active =
                (state?.subtitle ?? "off") === sub.value ||
                (!state?.subtitle && sub.value === "off");
              return (
                <button
                  key={sub.value}
                  type="button"
                  onClick={() =>
                    send({ type: "vidrift:set", subtitle: sub.value })
                  }
                  className={`flex w-full cursor-pointer items-center justify-between text-left font-medium transition ${rowPad} ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span className="truncate">{sub.label}</span>
                  {active && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Single sleek "More options" row to open Style & Timing sub-view */}
          <button
            type="button"
            onClick={() => setSubtitlePage("style")}
            className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 text-left transition hover:border-[var(--accent)]/50 hover:bg-[var(--bg-elevated)] ${
              isSheet ? "min-h-[50px] px-4 py-3" : "px-3 py-2.5"
            }`}
          >
            <span className="flex items-center gap-2.5 font-semibold text-[var(--text-primary)]">
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
              <span className={isSheet ? "text-sm" : "text-xs"}>
                More options
              </span>
            </span>
            <span className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
              <span>{styleSummary}</span>
              <ChevronRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      );
    }

    // Settings sub-page view
    if (settingsPage !== "main") {
      const items: VidriftOptionItem[] =
        settingsPage === "quality"
          ? state?.qualities?.length
            ? state.qualities
            : [{ value: "auto", label: "Auto" }]
          : settingsPage === "server"
            ? state?.servers ?? []
            : settingsPage === "source"
              ? state?.sources ?? []
              : state?.audios ?? [];

      const activeVal =
        settingsPage === "quality"
          ? state?.quality ?? "auto"
          : settingsPage === "server"
            ? state?.server
            : settingsPage === "source"
              ? state?.source
              : state?.audio;

      return (
        <div className={isSheet ? "space-y-3" : "space-y-2"}>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSettingsPage("main")}
              className="flex cursor-pointer items-center gap-1.5 py-1 text-sm font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)]"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
              <span className="capitalize">{settingsPage}</span>
            </button>
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Close settings"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className={`space-y-1 overflow-y-auto overscroll-contain ${
              isSheet ? "max-h-[48vh]" : "max-h-56"
            }`}
          >
            {items.map((item) => {
              const active = activeVal === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    send({
                      type: "vidrift:set",
                      [settingsPage]: item.value,
                    });
                    setSettingsPage("main");
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl font-medium transition ${rowPad} ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {settingsPage === "server" && (
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          item.state === "ready"
                            ? "bg-emerald-400"
                            : item.state === "failed"
                              ? "bg-rose-500"
                              : "bg-[var(--text-muted)]/40"
                        }`}
                      />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {active && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    // Settings main list (clean hairline list rows — Apple TV+ / Linear style)
    return (
      <div className={isSheet ? "space-y-3" : "space-y-2"}>
        <div className="flex items-center justify-between">
          <h3
            className={`font-bold text-[var(--text-primary)] ${
              isSheet ? "text-base" : "text-xs tracking-wide uppercase text-[var(--text-muted)]"
            }`}
          >
            Settings
          </h3>
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close settings"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40">
          <button
            type="button"
            onClick={() => setSettingsPage("quality")}
            className={`flex w-full cursor-pointer items-center justify-between text-left transition hover:bg-[var(--bg-elevated)] ${rowPad}`}
          >
            <span className="font-medium text-[var(--text-primary)]">Quality</span>
            <span className="flex items-center gap-1 text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">
                {activeQualityLabel}
              </span>
              <ChevronRight className="h-4 w-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsPage("server")}
            className={`flex w-full cursor-pointer items-center justify-between text-left transition hover:bg-[var(--bg-elevated)] ${rowPad}`}
          >
            <span className="font-medium text-[var(--text-primary)]">Server</span>
            <span className="flex items-center gap-1 text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="font-semibold text-[var(--text-primary)]">
                {activeServerLabel}
              </span>
              <ChevronRight className="h-4 w-4" />
            </span>
          </button>

          <button
            type="button"
            disabled={!state?.audios?.length}
            onClick={() => setSettingsPage("audio")}
            className={`flex w-full items-center justify-between text-left transition ${rowPad} ${
              state?.audios?.length
                ? "cursor-pointer hover:bg-[var(--bg-elevated)]"
                : "cursor-not-allowed opacity-45"
            }`}
          >
            <span className="font-medium text-[var(--text-primary)]">Audio</span>
            <span className="flex items-center gap-1 text-[var(--text-muted)]">
              <span className="max-w-[140px] truncate font-semibold text-[var(--text-primary)]">
                {activeAudioLabel}
              </span>
              {state?.audios?.length ? (
                <ChevronRight className="h-4 w-4" />
              ) : null}
            </span>
          </button>

          {state?.sources && state.sources.length > 1 && (
            <button
              type="button"
              onClick={() => setSettingsPage("source")}
              className={`flex w-full cursor-pointer items-center justify-between text-left transition hover:bg-[var(--bg-elevated)] ${rowPad}`}
            >
              <span className="font-medium text-[var(--text-primary)]">Source</span>
              <span className="flex items-center gap-1 text-[var(--text-muted)]">
                <span className="max-w-[140px] truncate font-semibold text-[var(--text-primary)]">
                  {activeSourceLabel}
                </span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          )}
        </div>

        {/* Clean Speed Strip */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Playback Speed
            </span>
            <span className="font-mono text-xs font-semibold text-[var(--accent-text)] tabular-nums">
              {speed}×
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1 rounded-xl bg-[var(--bg-elevated)]/65 p-1">
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => send({ type: "vidrift:set", speed: sp })}
                className={`cursor-pointer rounded-lg font-semibold transition tabular-nums ${
                  isSheet ? "py-2 text-xs" : "py-1.5 text-[11px]"
                } ${
                  speed === sp
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>

        {/* Switch to Native UI link */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            onSwitchToNativeUi();
          }}
          className={`w-full cursor-pointer rounded-xl bg-[var(--bg-elevated)]/70 font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] ${
            isSheet ? "min-h-[46px] text-sm" : "py-2 text-[11px]"
          }`}
        >
          Switch to Native UI (download / sleep timer / SRT)
        </button>
      </div>
    );
  };

  const handleGesturePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdActiveRef.current = false;
    holdTimerRef.current = setTimeout(() => {
      holdActiveRef.current = true;
      prevSpeedRef.current = speed;
      setIsHoldFast(true);
      send({ type: "vidrift:set", speed: 2 });
    }, 450);
  };

  const endHoldSpeed = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdActiveRef.current) {
      holdActiveRef.current = false;
      setIsHoldFast(false);
      send({ type: "vidrift:set", speed: prevSpeedRef.current || 1 });
      return true;
    }
    return false;
  };

  const handleGesturePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (endHoldSpeed()) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio =
      rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const zone: "left" | "center" | "right" =
      xRatio < 0.36 ? "left" : xRatio > 0.64 ? "right" : "center";

    const now = Date.now();
    // In all mobile views (vertical & horizontal fullscreen), a single tap on the center immediately plays/pauses.
    if (isMobileLayout && zone === "center") {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = null;
      handleTogglePlay();
      return;
    }

    const prev = lastTapRef.current;
    const isDouble = prev && now - prev.time < 290 && prev.zone === zone;

    if (isDouble) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: now, zone };
      if (zone === "left") {
        handleSkip(-10);
      } else if (zone === "right") {
        handleSkip(10);
      } else {
        handleTogglePlay();
      }
      return;
    }

    lastTapRef.current = { time: now, zone };
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      // Single click/tap anywhere on empty video toggles ALL controls cleanly hidden ↔ shown (double-tap left/right skips, center double-tap toggles fullscreen, Space/K toggles Play/Pause).
      if (showControls) {
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        setIsLocalActive(false);
        setControlsForceHidden(true);
      } else {
        bumpLocalVisibility();
      }
    }, 220);
  };

  const gestureActive = hasInteracted && !castHintHide && !passThrough && !openMenu;

  return (
    <>
      <div
        ref={controlsRef}
        data-nextflix-custom-player="true"
        onFocusCapture={(e) => {
          if (!(e.target instanceof HTMLElement)) return;
          if (e.target.hasAttribute("data-player-stage")) {
            setHasKeyboardFocus(false);
          } else if (e.target.matches(":focus-visible")) {
            setHasKeyboardFocus(true);
            bumpLocalVisibility();
          }
        }}
        onBlurCapture={(e) => {
          if (
            e.target instanceof HTMLElement &&
            e.target.getAttribute("aria-label") === "Volume"
          ) {
            setVolumeAdjusting(false);
          }
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHasKeyboardFocus(false);
            setVolumeAdjusting(false);
          }
        }}
        className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between select-none"
      >
        {/* Gesture capture layer + TV/keyboard focus stop (Enter/Space toggles Play/Pause, Left/Right seeks ±10s, Down opens control bar) */}
        {gestureActive && (
          <div
            data-player-stage="true"
            data-spatial-default="true"
            role="button"
            tabIndex={0}
            aria-label="Video player. Press Enter to control playback, or Down to scroll the page."
            onPointerDown={handleGesturePointerDown}
            onPointerUp={handleGesturePointerUp}
            onPointerCancel={endHoldSpeed}
            onPointerLeave={endHoldSpeed}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-auto absolute inset-0 z-0 cursor-pointer touch-manipulation"
          />
        )}

        {/* 2x hold-speed indicator */}
        {isHoldFast && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 font-mono text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
            2× Speed »
          </div>
        )}

        {/* Minimal cinema top scrim — only shown in fullscreen/theater or gently on hover */}
        <div
          className={`relative z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/75 via-black/30 to-transparent px-4 pt-3 pb-10 transition-opacity duration-300 sm:px-5 sm:pt-4 ${
            showControls ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`min-w-0 ${
              isExpanded && showControls
                ? "pointer-events-auto"
                : "pointer-events-none"
            }`}
          >
            {isExpanded && (
              <div className="flex items-center gap-2.5">
                {onExit && (
                  <button
                    type="button"
                    onClick={onExit}
                    aria-label="Exit fullscreen"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-95"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold tracking-tight text-white drop-shadow sm:text-base">
                    {title}
                  </p>
                  {subtitle && (
                    <p className="truncate text-xs text-white/70 drop-shadow">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className={`flex shrink-0 items-center gap-3 ${
              showControls ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            {state?.quality && state.quality !== "auto" && (
              <span className="hidden text-[11px] font-semibold tracking-wide text-white/80 uppercase drop-shadow sm:inline">
                {activeQualityLabel}
              </span>
            )}
            <button
              type="button"
              onClick={onSwitchToNativeUi}
              title="Switch to VidRift's built-in player UI"
              className="hidden cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium text-white/75 backdrop-blur-sm transition hover:bg-white/12 hover:text-white sm:inline-flex"
            >
              Native UI
            </button>
          </div>
        </div>

        {/* Notice toast */}
        {notice && (
          <div className="pointer-events-auto absolute top-14 left-1/2 z-30 flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/95 px-4 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-2xl backdrop-blur-xl">
            <span className="truncate">{notice.message}</span>
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Dismiss notice"
              className="cursor-pointer rounded-full p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Up Next card (TV) */}
        {nextUpVisible && nextEpisode && onPlayNextEpisode && (
          <div className="pointer-events-auto absolute right-4 bottom-20 z-20 flex w-[264px] items-center gap-3 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/95 p-2.5 shadow-2xl backdrop-blur-2xl sm:bottom-24 sm:w-[300px]">
            <ImageWithFallback
              src={nextEpisode.still}
              alt={nextEpisode.name || `Episode ${nextEpisode.episode}`}
              width={96}
              height={56}
              unoptimized
              className="h-14 w-24 shrink-0 rounded-xl object-cover"
              fallback={
                <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-500">
                  <Tv className="h-5 w-5" />
                </div>
              }
            />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
                Up Next
              </p>
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                S{nextEpisode.season} E{nextEpisode.episode}
                {nextEpisode.name ? ` · ${nextEpisode.name}` : ""}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onPlayNextEpisode}
                  className="cursor-pointer rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[var(--accent-hover)]"
                >
                  Play Next
                </button>
                <button
                  type="button"
                  onClick={onDismissNextUp}
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  Stay
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Custom Directional Skip-Wave Overlay (replaces iframe's native white seek ball with smooth chevron ripple + accumulating seconds) */}
        {skipPulse && (
          <div
            key={skipPulse.seq}
            className={`nf-skip-wave pointer-events-none absolute inset-y-0 z-20 flex w-[38%] flex-col items-center justify-center gap-1.5 text-white ${
              skipPulse.dir === "back"
                ? "left-0 rounded-r-full bg-gradient-to-r from-black/55 via-black/30 to-transparent"
                : "right-0 rounded-l-full bg-gradient-to-l from-black/55 via-black/30 to-transparent"
            }`}
          >
            <div className="flex items-center">
              {[0, 1, 2].map((i) => {
                const Chevron =
                  skipPulse.dir === "back" ? ChevronLeft : ChevronRight;
                const delayIdx = skipPulse.dir === "back" ? 2 - i : i;
                return (
                  <Chevron
                    key={i}
                    className="-mx-1 h-5 w-5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] sm:h-6 sm:w-6"
                    strokeWidth={2.4}
                    style={{
                      animation: `nfSkipChevron 560ms ease-out ${delayIdx * 90}ms both`,
                      color: i === (skipPulse.dir === "back" ? 0 : 2) ? "var(--accent)" : "#ffffff",
                    }}
                  />
                );
              })}
            </div>
            <span className="nf-skip-label font-mono text-xs font-semibold tracking-tight text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] tabular-nums sm:text-sm">
              {skipPulse.dir === "back" ? `-${skipPulse.total}s` : `+${skipPulse.total}s`}
            </span>
          </div>
        )}

        {/* Mobile center skip pair: only ‹‹ 10 and 10 ›› flanking the center (zero duplicate Play/Pause icon) */}
        {isMobileLayout && (
          <div
            className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-250 ${
              showControls ? "opacity-100" : "opacity-0"
            }`}
          >
            <div
              className={`flex items-center ${
                useSideDrawer ? "gap-36" : "gap-24"
              }`}
            >
              <button
                type="button"
                onClick={() => handleSkip(-10)}
                aria-label="Back 10 seconds"
                className={`flex cursor-pointer items-center justify-center px-2 py-2 text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] transition duration-150 hover:text-white active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  showControls ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                <Skip10Icon
                  direction="back"
                  size={useSideDrawer ? "lg" : "md"}
                  pulseKey={backPulseKey}
                />
              </button>

              <button
                type="button"
                onClick={() => handleSkip(10)}
                aria-label="Forward 10 seconds"
                className={`flex cursor-pointer items-center justify-center px-2 py-2 text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] transition duration-150 hover:text-white active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  showControls ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                <Skip10Icon
                  direction="forward"
                  size={useSideDrawer ? "lg" : "md"}
                  pulseKey={fwdPulseKey}
                />
              </button>
            </div>
          </div>
        )}

        {/* Calm, cinema-grade bottom scrim & bare controls */}
        <div
          className={`relative z-10 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pt-12 pb-2.5 transition-opacity duration-300 sm:px-5 sm:pb-3.5 ${
            showControls ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`relative ${
              showControls ? "pointer-events-auto" : "pointer-events-none"
            }`}
            onMouseEnter={bumpLocalVisibility}
            onMouseMove={bumpLocalVisibility}
          >
            {/* Desktop Popover (rendered inside player stage; horizontal mobile fullscreen uses full-height right-side drawer below) */}
            {openMenu && !useMobileSheet && !useSideDrawer && (
              <div
                ref={popoverRef}
                role="dialog"
                aria-label={
                  openMenu === "settings" ? "Player settings" : "Subtitles"
                }
                className="absolute right-0 bottom-full z-30 mb-3 max-h-[min(420px,65vh)] w-[328px] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/96 p-3.5 text-[var(--text-primary)] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
              >
                {renderMenuContent(false)}
              </div>
            )}

            {/* Razor-thin accent scrubber bar */}
            <div
              ref={progressBarRef}
              onPointerDown={handleScrubPointerDown}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              onPointerCancel={handleScrubPointerUp}
              onPointerLeave={() => setHoverRatio(null)}
              role="slider"
              aria-label="Seek timeline"
              aria-valuemin={0}
              aria-valuemax={Math.floor(effectiveDuration)}
              aria-valuenow={Math.floor(interpolatedTime)}
              tabIndex={0}
              className={`group relative flex h-5 w-full cursor-pointer touch-none items-center ${whenReadyClass}`}
            >
              {hoverRatio !== null && effectiveDuration > 0 && (
                <div
                  style={{ left: `${hoverRatio * 100}%` }}
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-black/90 px-2 py-0.5 font-mono text-[11px] font-medium text-white shadow-lg tabular-nums"
                >
                  {formatTime(hoverRatio * effectiveDuration)}
                </div>
              )}
              <div className="relative h-[3px] w-full rounded-full bg-white/25 transition-all duration-150 group-hover:h-[5px] group-focus-visible:h-[5px]">
                <div
                  style={{ width: `${progressRatio * 100}%` }}
                  className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent)]"
                />
                <div
                  style={{ left: `${progressRatio * 100}%` }}
                  className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_var(--accent-glow)] transition-transform duration-150 ${
                    isScrubbing
                      ? "scale-125"
                      : "scale-0 group-hover:scale-100 group-focus-visible:scale-125"
                  }`}
                />
              </div>
            </div>

            {/* Clean borderless control row */}
            <div className="mt-0.5 flex items-center justify-between gap-2 sm:mt-1">
              {/* Left */}
              <div
                className={`flex min-w-0 items-center gap-0 sm:gap-1 ${whenReadyClass}`}
              >
                {!isMobileLayout && (
                  <>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      aria-label={isPaused ? "Play" : "Pause"}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition hover:bg-white/12 hover:text-[var(--accent)] active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:h-10 sm:w-10"
                    >
                      {isPaused ? (
                        <PlayIcon className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
                      ) : (
                        <PauseIcon className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSkip(-10)}
                      aria-label="Back 10 seconds"
                      className="flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-1.5 text-white/90 transition hover:bg-white/12 hover:text-white active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:h-10 sm:px-2"
                    >
                      <Skip10Icon
                        direction="back"
                        size="sm"
                        pulseKey={backPulseKey}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSkip(10)}
                      aria-label="Forward 10 seconds"
                      className="flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-1.5 text-white/90 transition hover:bg-white/12 hover:text-white active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:h-10 sm:px-2"
                    >
                      <Skip10Icon
                        direction="forward"
                        size="sm"
                        pulseKey={fwdPulseKey}
                      />
                    </button>
                  </>
                )}

                {/* Always-visible premium volume slider */}
                <div
                  className="group/vol flex shrink-0 items-center gap-1 pr-1"
                  onMouseEnter={() => setVolHover(true)}
                  onMouseLeave={() => setVolHover(false)}
                >
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 hover:text-white active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:h-9 sm:w-9"
                  >
                    {effectiveVolume === 0 ? (
                      <VolumeX className="h-[18px] w-[18px] text-[var(--accent)]" />
                    ) : effectiveVolume < 0.5 ? (
                      <Volume1 className="h-[18px] w-[18px]" />
                    ) : (
                      <Volume2 className="h-[18px] w-[18px]" />
                    )}
                  </button>

                  <div
                    ref={volumeBarRef}
                    data-volume-active={volumeAdjusting ? "true" : undefined}
                    onPointerDown={handleVolPointerDown}
                    onPointerMove={handleVolPointerMove}
                    onPointerUp={handleVolPointerUp}
                    onPointerCancel={handleVolPointerUp}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && volumeAdjusting) {
                        e.preventDefault();
                        e.stopPropagation();
                        setVolumeAdjusting(false);
                      }
                    }}
                    role="slider"
                    aria-label="Volume"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(effectiveVolume * 100)}
                    tabIndex={0}
                    className="group/volslider relative flex h-6 w-11 cursor-pointer touch-none items-center rounded-full sm:w-20"
                  >
                    {(isDraggingVol || volHover || volumeAdjusting) && (
                      <div
                        style={{ left: `${effectiveVolume * 100}%` }}
                        className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded-md bg-black/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white shadow tabular-nums"
                      >
                        {Math.round(effectiveVolume * 100)}%
                      </div>
                    )}
                    <div className="relative h-[3px] w-full rounded-full bg-white/25 transition-all duration-150 group-hover/vol:h-[4px] group-focus-visible/volslider:h-[4px]">
                      <div
                        style={{ width: `${effectiveVolume * 100}%` }}
                        className={`absolute inset-y-0 left-0 rounded-full will-change-[width] ${
                          isDraggingVol || volHover || volumeAdjusting
                            ? "bg-[var(--accent)]"
                            : "bg-white transition-colors duration-150 group-focus-visible/volslider:bg-[var(--accent)]"
                        }`}
                      />
                      <div
                        style={{ left: `${effectiveVolume * 100}%` }}
                        className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.75)] will-change-[left,transform] ${
                          isDraggingVol || volumeAdjusting
                            ? "scale-125 ring-2 ring-[var(--accent)]/60"
                            : volHover
                              ? "scale-105 transition-transform duration-150"
                              : "scale-90 transition-transform duration-150 group-focus-visible/volslider:scale-125"
                        }`}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowRemaining((v) => !v)}
                  className="ml-0.5 cursor-pointer rounded-md px-1 py-1 font-mono text-[11px] font-medium whitespace-nowrap text-white/90 tabular-nums transition hover:bg-white/10 sm:ml-1 sm:px-1.5 sm:text-xs"
                >
                  <span>{formatTime(interpolatedTime)}</span>
                  <span className="mx-1 hidden text-white/40 sm:inline">/</span>
                  <span className="hidden text-white/65 sm:inline">
                    {effectiveDuration > 0
                      ? showRemaining
                        ? `-${formatTime(Math.max(0, effectiveDuration - interpolatedTime))}`
                        : formatTime(effectiveDuration)
                      : "--:--"}
                  </span>
                </button>
              </div>

              {/* Right */}
              <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                {nextEpisode && onPlayNextEpisode && (
                  <button
                    type="button"
                    onClick={onPlayNextEpisode}
                    title={`Next: S${nextEpisode.season} E${nextEpisode.episode}`}
                    aria-label="Next episode"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
                  >
                    <SkipForward className="h-[18px] w-[18px]" />
                  </button>
                )}

                {state?.cast && state.cast !== "unavailable" && (
                  <button
                    type="button"
                    onClick={handleCast}
                    aria-label="Cast to TV"
                    className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/15 sm:h-10 sm:w-10 ${
                      state.cast === "connected"
                        ? "text-[var(--accent)]"
                        : "text-white/90 hover:text-white"
                    }`}
                  >
                    <Cast className="h-[18px] w-[18px]" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSettingsPage("main");
                    setSubtitlePage("main");
                    setOpenMenu((m) => (m === "subtitles" ? null : "subtitles"));
                    bumpLocalVisibility();
                  }}
                  aria-label="Subtitles"
                  title={`Subtitles: ${activeSubtitleLabel}`}
                  className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/15 sm:h-10 sm:w-10 ${
                    openMenu === "subtitles" || isSubtitleActive
                      ? "text-[var(--accent)]"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  <Subtitles className="h-[19px] w-[19px]" />
                  {isSubtitleActive && (
                    <span className="absolute bottom-1.5 h-[2px] w-3.5 rounded-full bg-[var(--accent)]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsPage("main");
                    setOpenMenu((m) => (m === "settings" ? null : "settings"));
                    bumpLocalVisibility();
                  }}
                  aria-label="Settings"
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/15 sm:h-10 sm:w-10 ${
                    openMenu === "settings"
                      ? "text-[var(--accent)]"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  <Settings
                    className={`h-[18px] w-[18px] transition-transform duration-200 ${
                      openMenu === "settings" ? "rotate-45" : ""
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={isExpanded ? "Exit fullscreen" : "Fullscreen"}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
                >
                  {isExpanded ? (
                    <Minimize2 className="h-[18px] w-[18px]" />
                  ) : (
                    <Maximize2 className="h-[18px] w-[18px]" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Mobile Fullscreen Full-Height Right-Side Drawer (stays inside player stage so fullscreen remains active & gives full vertical height) */}
      {openMenu && useSideDrawer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            openMenu === "settings" ? "Player settings" : "Subtitles"
          }
          onClick={closeMenu}
          className="absolute inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[min(330px,84vw)] overflow-y-auto overscroll-contain border-l border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/97 px-4 py-3.5 text-[var(--text-primary)] shadow-2xl backdrop-blur-2xl"
          >
            {renderMenuContent(false)}
          </div>
        </div>
      )}

      {/* Mobile vertical bottom-sheet modal (rendered outside the player iframe container on document.body) */}
      {openMenu &&
        useMobileSheet &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              openMenu === "settings" ? "Player settings" : "Subtitles"
            }
            onClick={closeMenu}
            className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] w-full overflow-y-auto overscroll-contain rounded-t-[26px] border-t border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-subtle)]" />
              {renderMenuContent(true)}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
