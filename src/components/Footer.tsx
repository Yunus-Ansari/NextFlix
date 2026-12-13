"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Heart, Share2 } from "lucide-react";
import {
  isRunningInsideNativeApp,
  openAppDownloadPopup,
} from "@/components/AppDownloadPrompt";
import { NextFlixLogo } from "@/components/NextFlixLogo";
import { ShareModal } from "@/components/ShareModal";

export function Footer() {
  const [modalOpen, setModalOpen] = useState(false);
  const [showGetApp, setShowGetApp] = useState(false);

  useEffect(() => {
    if (!isRunningInsideNativeApp()) {
      queueMicrotask(() => setShowGetApp(true));
    }
  }, []);

  return (
    <>
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm sm:flex-row sm:px-6 lg:px-8">
          <Link href="/" className="transition hover:opacity-90">
            <NextFlixLogo size="sm" />
          </Link>

          <p className="flex items-center gap-1.5 text-center text-sm font-medium text-[var(--text-primary)]">
            <span>Made with</span>
            <Heart
              className="h-4 w-4 fill-[var(--accent)] text-[var(--accent)]"
              aria-label="Love"
            />
            <span>by Yunus</span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-[var(--text-muted)] sm:gap-4">
            <Link href="/" className="transition hover:text-[var(--text-primary)]">
              Discover
            </Link>
            <Link
              href="/?type=movie"
              className="transition hover:text-[var(--text-primary)]"
            >
              Movies
            </Link>
            <Link
              href="/?type=tv"
              className="transition hover:text-[var(--text-primary)]"
            >
              Series
            </Link>

            {showGetApp && (
              <button
                type="button"
                onClick={openAppDownloadPopup}
                className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-95"
              >
                <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Get App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              aria-label="Share NextFlix"
              className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </footer>

      <ShareModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
