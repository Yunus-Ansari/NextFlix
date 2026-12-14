"use client";

import { useEffect, useState } from "react";
import { X, Youtube } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface TrailerModalProps {
  trailerKey: string;
  title: string;
  variant?: "default" | "hero";
}

/**
 * Plays a TMDB YouTube trailer inside a centered cinema overlay
 * so users never leave the NextFlix Details or Watch page.
 */
export function TrailerModal({
  trailerKey,
  title,
  variant = "default",
}: TrailerModalProps) {
  const [open, setOpen] = useState(false);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const buttonClass =
    variant === "hero"
      ? "flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition hover:border-red-400/60 hover:bg-red-500/20 active:scale-95 sm:w-auto sm:px-4 sm:text-sm"
      : "flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-500/25 active:scale-95 sm:text-sm";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass}
      >
        <Youtube className="h-4 w-4 text-red-500" />
        <span>Trailer</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} Trailer`}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-zinc-950 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <Youtube className="h-5 w-5 shrink-0 text-red-500" />
                <p className="truncate text-sm font-bold text-white sm:text-base">
                  {title} — Official Trailer
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close trailer"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-zinc-200 transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0`}
                title={`${title} Trailer`}
                className="absolute inset-0 h-full w-full border-0"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
