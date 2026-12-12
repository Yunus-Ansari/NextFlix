"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Heart,
  Mail,
  MessageCircle,
  Share2,
  Smartphone,
  X,
} from "lucide-react";
import { NextFlixLogo } from "@/components/NextFlixLogo";

const SHARE_ORIGIN = "https://next-flix-omega.vercel.app";

export function Footer() {
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState(SHARE_ORIGIN);
  const [canNativeShare, setCanNativeShare] = useState(false);

  // Lock background scroll and close on Escape while centered Share modal is open
  useEffect(() => {
    if (!modalOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setModalOpen(false);
    }

    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [modalOpen]);

  function handleOpenShareModal() {
    if (typeof window !== "undefined") {
      const pathAndQuery = `${window.location.pathname}${window.location.search}`;
      setShareUrl(
        pathAndQuery && pathAndQuery !== "/"
          ? `${SHARE_ORIGIN}${pathAndQuery}`
          : SHARE_ORIGIN
      );
      setCanNativeShare(typeof navigator.share === "function");
    }
    setCopied(false);
    setModalOpen(true);
  }

  const shareMessage = `Discover & stream movies and TV series on NextFlix — made with ❤️ by Yunus!\nCheck it out here: ${shareUrl}`;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore if clipboard permission is unavailable
    }
  }

  async function handleNativeShare() {
    if (typeof navigator.share !== "function") return;
    try {
      await navigator.share({
        title: "NextFlix — Stream Movies & Series by Yunus",
        text: "Discover & stream movies and TV series on NextFlix — made with ❤️ by Yunus!",
        url: shareUrl,
      });
      setModalOpen(false);
    } catch {
      // User dismissed native share sheet
    }
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(
    "Watch Movies & Series on NextFlix — by Yunus"
  )}&body=${encodeURIComponent(shareMessage)}`;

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

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-[var(--text-muted)] sm:gap-5">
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

            <button
              type="button"
              onClick={handleOpenShareModal}
              aria-label="Share NextFlix"
              className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Centered Share Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Share NextFlix"
        >
          <div
            className="nf-glass relative w-full max-w-lg overflow-hidden rounded-[28px] bg-[var(--bg-surface-solid)] p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Subtle top glow */}
            <div className="pointer-events-none absolute -top-16 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full bg-[var(--accent-soft)] blur-3xl" />

            {/* Modal Header */}
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Share2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                    Share NextFlix
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Invite friends to watch movies & series · by Yunus
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close share modal"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Share Preview Box */}
            <div className="relative z-10 mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Message Preview
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
                Discover & stream movies and TV series on NextFlix — made with ❤️
                by Yunus!
              </p>
              <p className="mt-1.5 truncate text-xs font-semibold text-[var(--accent)]">
                {shareUrl}
              </p>
            </div>

            {/* Share Action Buttons with clean spacing */}
            <div className="relative z-10 mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setModalOpen(false)}
                className="flex min-h-[48px] items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-400 transition hover:bg-emerald-500/25 active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <a
                href={mailHref}
                onClick={() => setModalOpen(false)}
                className="flex min-h-[48px] items-center justify-center gap-2.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-sm font-bold text-[var(--accent-text)] transition hover:opacity-90 active:scale-[0.98]"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>Email</span>
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-[0.98] ${
                  canNativeShare ? "" : "sm:col-span-2"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    <span>Copy Link & Text</span>
                  </>
                )}
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-bold text-white shadow-[0_8px_22px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>More Apps</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
