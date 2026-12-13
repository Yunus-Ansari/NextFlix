"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  PlayCircle,
  RefreshCw,
  Server,
} from "lucide-react";
import { ShareButton } from "@/components/ShareButton";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import type { StreamSourceId, StreamSourceOption } from "@/lib/media";

const SOURCE_STORAGE_KEY = "nextflix_stream_source";

interface VidfastPlayerProps {
  /** Primary embed URL fallback */
  embedUrl: string;
  /** Optional list of alternative stream sources (e.g. VidFast + CineSrc) */
  sources?: StreamSourceOption[];
  /** Optional callback fired before switching stream source */
  onSourceChange?: (id: StreamSourceId) => void;
  title: string;
  subtitle?: string;
  shareTitle?: string;
  shareSubtitle?: string;
  sharePath?: string;
}

export function VidfastPlayer({
  embedUrl,
  sources,
  onSourceChange,
  title,
  subtitle,
  shareTitle,
  shareSubtitle,
  sharePath,
}: VidfastPlayerProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const [isTheater, setIsTheater] = useState(false);
  const [selectedSourceId, setSelectedSourceId] =
    useState<StreamSourceId>("vidfast");

  // Restore saved stream source preference on client mount without hydration mismatch
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        SOURCE_STORAGE_KEY
      ) as StreamSourceId | null;
      if (saved === "vidfast" || saved === "cinesrc") {
        queueMicrotask(() => setSelectedSourceId(saved));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const activeSource =
    sources?.find((s) => s.id === selectedSourceId) ?? sources?.[0];
  const activeUrl = activeSource?.url ?? embedUrl;

  const frameKey = `${activeUrl}-${reloadKey}`;
  const [loadedFrameKey, setLoadedFrameKey] = useState<string | null>(null);
  const isIframeLoading = loadedFrameKey !== frameKey;

  // Safety fallback: auto-hide the loading overlay after 4s even if a third-party iframe delays onLoad
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoadedFrameKey(frameKey);
    }, 4000);
    return () => clearTimeout(timer);
  }, [frameKey]);

  function handleSelectSource(id: StreamSourceId) {
    onSourceChange?.(id);
    setSelectedSourceId(id);
    try {
      window.localStorage.setItem(SOURCE_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  // Lock background scroll and allow exiting Theater Mode with Escape
  useBodyScrollLock(isTheater);

  useEffect(() => {
    if (!isTheater) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsTheater(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTheater]);

  return (
    <section
      className={
        isTheater
          ? "fixed inset-0 z-50 flex flex-col bg-black"
          : "-mx-4 overflow-hidden border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl sm:mx-0 sm:rounded-2xl sm:border"
      }
    >
      {/* Player Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <PlayCircle className="h-5 w-5 shrink-0 text-[var(--accent)]" />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-xs text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          {/* Stream Source Switcher: VidFast / CineSrc */}
          {sources && sources.length > 1 && (
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
              <span className="hidden items-center gap-1 px-2 text-[11px] font-semibold text-[var(--text-muted)] sm:flex">
                <Server className="h-3 w-3 text-[var(--accent)]" />
                Source
              </span>
              {sources.map((src) => {
                const isActive = (activeSource?.id ?? "vidfast") === src.id;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => handleSelectSource(src.id)}
                    className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      isActive
                        ? "bg-[var(--accent)] text-white shadow-sm"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {src.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Reload player"
              aria-label="Reload player"
              className="flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:h-auto sm:w-auto sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
            >
              <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Reload</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTheater((prev) => !prev)}
              title={isTheater ? "Exit theater mode" : "Fit to full screen"}
              aria-label={isTheater ? "Exit theater mode" : "Fit to full screen"}
              className="flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:h-auto sm:w-auto sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
            >
              {isTheater ? (
                <>
                  <Minimize2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden sm:inline">Exit Fit</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden sm:inline">Fit Screen</span>
                </>
              )}
            </button>

            <ShareButton
              compact
              mediaTitle={shareTitle || title}
              mediaSubtitle={shareSubtitle || subtitle}
              sharePath={sharePath}
            />

            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open external source"
              aria-label="Open external source"
              className="flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent-text)] transition hover:opacity-90 sm:h-auto sm:w-auto sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
            >
              <ExternalLink className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Open Source</span>
            </a>
          </div>
        </div>
      </div>

      {/* Responsive 16:9 Stream Iframe Container */}
      <div
        className={
          isTheater
            ? "relative flex-1 w-full bg-black"
            : "mx-auto w-full max-w-[calc(82vh*16/9)] bg-black"
        }
      >
        <div
          className={
            isTheater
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
            onLoad={() => setLoadedFrameKey(frameKey)}
            className="absolute inset-0 block h-full w-full border-0"
            allowFullScreen
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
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
    </section>
  );
}
