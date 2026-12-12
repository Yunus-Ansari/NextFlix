"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import { ShareButton } from "@/components/ShareButton";

interface VidfastPlayerProps {
  /** Full Vidfast iframe URL, e.g. https://vidfast.vc/movie/550 or https://vidfast.vc/tv/95396/1/1 */
  embedUrl: string;
  title: string;
  subtitle?: string;
  shareTitle?: string;
  shareSubtitle?: string;
  sharePath?: string;
}

export function VidfastPlayer({
  embedUrl,
  title,
  subtitle,
  shareTitle,
  shareSubtitle,
  sharePath,
}: VidfastPlayerProps) {
  // Changing reloadKey forces React to remount the iframe if the user clicks Reload
  const [reloadKey, setReloadKey] = useState(0);
  const [isTheater, setIsTheater] = useState(false);
  const frameKey = `${embedUrl}-${reloadKey}`;
  const [loadedFrameKey, setLoadedFrameKey] = useState<string | null>(null);
  const isIframeLoading = loadedFrameKey !== frameKey;

  // Allow exiting Theater Mode with the Escape key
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 sm:py-3">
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

        <div className="flex items-center gap-2">
          <code className="hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] lg:inline-block">
            {embedUrl}
          </code>

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            title="Reload player"
            className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
          >
            <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">Reload</span>
          </button>

          <button
            type="button"
            onClick={() => setIsTheater((prev) => !prev)}
            title={isTheater ? "Exit theater mode" : "Fit to full screen"}
            className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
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
            href={embedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-text)] transition hover:opacity-90 sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
          >
            <ExternalLink className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">Open Source</span>
          </a>
        </div>
      </div>

      {/* Responsive 16:9 Vidfast Iframe Container */}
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
          {/* sandbox omits allow-popups & allow-top-navigation to block ad pop-ups and redirects */}
          <iframe
            key={frameKey}
            src={embedUrl}
            title={title}
            width="100%"
            height="100%"
            onLoad={() => setLoadedFrameKey(frameKey)}
            className="absolute inset-0 block h-full w-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
            allowFullScreen
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="origin"
          />

          {isIframeLoading && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 backdrop-blur-xs">
              <Loader2 className="h-9 w-9 animate-spin text-[var(--accent)]" />
              <p className="text-xs font-semibold text-zinc-200 sm:text-sm">
                Loading stream player...
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
