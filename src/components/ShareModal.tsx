"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
  Smartphone,
  X,
} from "lucide-react";

export const SHARE_ORIGIN = "https://next-flix-omega.vercel.app";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional movie or series title to customize the share message */
  mediaTitle?: string;
  /** Optional subtitle like "Movie · 1999" or "S1 E1 · Episode Title" */
  mediaSubtitle?: string;
  /** Optional path override (e.g. "/movie/550" or "/tv/95396?s=1&e=1") */
  sharePath?: string;
}

export function ShareModal({
  isOpen,
  onClose,
  mediaTitle,
  mediaSubtitle,
  sharePath,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = (() => {
    if (sharePath) {
      return sharePath === "/" ? SHARE_ORIGIN : `${SHARE_ORIGIN}${sharePath}`;
    }
    if (typeof window !== "undefined") {
      const pathAndQuery = `${window.location.pathname}${window.location.search}`;
      return pathAndQuery && pathAndQuery !== "/"
        ? `${SHARE_ORIGIN}${pathAndQuery}`
        : SHARE_ORIGIN;
    }
    return SHARE_ORIGIN;
  })();

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const headline = mediaTitle
    ? `Share "${mediaTitle}"`
    : "Share NextFlix";

  const shareText = mediaTitle
    ? `Watch "${mediaTitle}"${
        mediaSubtitle ? ` (${mediaSubtitle})` : ""
      } on NextFlix — made with ❤️ by Yunus!`
    : "Discover & stream movies and TV series on NextFlix — made with ❤️ by Yunus!";

  const shareMessage = `${shareText}\nWatch here: ${shareUrl}`;

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: mediaTitle
          ? `${mediaTitle} — NextFlix by Yunus`
          : "NextFlix — Stream Movies & Series by Yunus",
        text: shareText,
        url: shareUrl,
      });
      onClose();
    } catch {
      // User cancelled native share sheet
    }
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(
    mediaTitle
      ? `Watch "${mediaTitle}" on NextFlix — by Yunus`
      : "Watch Movies & Series on NextFlix — by Yunus"
  )}&body=${encodeURIComponent(shareMessage)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={headline}
    >
      <div
        className="nf-glass relative w-full max-w-lg overflow-hidden rounded-[28px] bg-[var(--bg-surface-solid)] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-16 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full bg-[var(--accent-soft)] blur-3xl" />

        {/* Modal Header */}
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] text-[var(--accent)]">
              <Share2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                {headline}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Invite friends to watch · made by Yunus
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Message Preview */}
        <div className="relative z-10 mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Message Preview
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
            {shareText}
          </p>
          <p className="mt-1.5 truncate text-xs font-semibold text-[var(--accent)]">
            {shareUrl}
          </p>
        </div>

        {/* Share Action Buttons */}
        <div className="relative z-10 mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex min-h-[48px] items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-400 transition hover:bg-emerald-500/25 active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>WhatsApp</span>
          </a>

          <a
            href={mailHref}
            onClick={onClose}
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
  );
}
