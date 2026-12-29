"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Download, Heart, Share2 } from "lucide-react";
import {
  isRunningInsideNativeApp,
  openAppDownloadPopup,
} from "@/components/AppDownloadPrompt";
import { NextFlixLogo } from "@/components/NextFlixLogo";
import { ShareModal } from "@/components/ShareModal";

export function Footer() {
  const pathname = usePathname();
  const [modalOpen, setModalOpen] = useState(false);
  const [showGetApp, setShowGetApp] = useState(false);

  useEffect(() => {
    if (!isRunningInsideNativeApp()) {
      queueMicrotask(() => setShowGetApp(true));
    }
  }, []);

  // Focused Watch and Auth pages omit the bulky site footer cleanly
  if (
    pathname?.endsWith("/watch") ||
    pathname === "/login" ||
    pathname === "/signup"
  ) {
    return null;
  }

  return (
    <>
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24 pt-8 backdrop-blur-xl md:pb-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Top Row: True 3-Column Balanced Grid (Left Brand, Centered Nav, Right Actions) */}
          <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr] md:gap-6">
            <div className="flex flex-col items-center gap-1.5 text-center md:items-start md:text-left">
              <Link
                href="/"
                className="flex min-h-11 items-center transition hover:opacity-90"
              >
                <NextFlixLogo size="sm" />
              </Link>
              <p className="max-w-[260px] text-xs leading-relaxed text-[var(--text-muted)]">
                Stream movies &amp; series seamlessly across web, Android &amp; desktop.
              </p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="inline-flex items-center justify-center justify-self-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-1 text-xs font-semibold text-[var(--text-muted)] sm:gap-1"
            >
              <Link
                href="/"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 transition hover:bg-[var(--bg-surface-solid)] hover:text-[var(--text-primary)] sm:px-3.5"
              >
                Discover
              </Link>
              <Link
                href="/?type=movie"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 transition hover:bg-[var(--bg-surface-solid)] hover:text-[var(--text-primary)] sm:px-3.5"
              >
                Movies
              </Link>
              <Link
                href="/?type=tv"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 transition hover:bg-[var(--bg-surface-solid)] hover:text-[var(--text-primary)] sm:px-3.5"
              >
                Series
              </Link>
              <Link
                href="/history"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 transition hover:bg-[var(--bg-surface-solid)] hover:text-[var(--text-primary)] sm:px-3.5"
              >
                History
              </Link>
            </nav>

            <div className="flex items-center justify-center justify-self-center gap-2.5 md:justify-self-end">
              {showGetApp && (
                <button
                  type="button"
                  onClick={openAppDownloadPopup}
                  className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-95"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Get App</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                aria-label="Share NextFlix"
                className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-white shadow-[0_8px_20px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-95"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Bottom Strip */}
          <div className="mt-6 flex flex-col items-center justify-between gap-2 border-t border-[var(--border-subtle)]/70 pt-5 text-center text-xs text-[var(--text-muted)] sm:flex-row sm:text-left">
            <p className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              <span>Made with</span>
              <Heart
                className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]"
                aria-label="Love"
              />
              <span>by Yunus</span>
            </p>
            <p className="text-[11px]">
              Metadata by TMDB · Streaming via VidRift, VidFast, CineSrc, Vidora, VidLink &amp; VidCore ·{" "}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- /tv is a raw plain-HTML Route Handler, not a React page */}
              <a
                href="/tv"
                className="-my-4 inline-block py-4 underline decoration-[var(--border-subtle)] underline-offset-2 transition hover:text-[var(--text-primary)]"
              >
                Lite / TV Mode
              </a>
            </p>
          </div>
        </div>
      </footer>

      <ShareModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        sharePath="/"
      />
    </>
  );
}
