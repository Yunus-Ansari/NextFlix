"use client";

import { useEffect, useState } from "react";
import {
  Download,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { NextFlixLogo } from "@/components/NextFlixLogo";

const DISMISS_STORAGE_KEY = "nextflix_app_prompt_dismissed";
const DISMISS_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const APK_DOWNLOAD_URL = "/downloads/NextFlix.apk";
const DESKTOP_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL ||
  "https://github.com/Yunus-Ansari/NextFlix/releases";

type DetectedPlatform = "android" | "desktop" | "other";

export function isRunningInsideNativeApp(): boolean {
  if (typeof navigator === "undefined") return true;
  const ua = navigator.userAgent || "";
  return /NextFlixAndroid|NextFlixDesktop|Electron|\bwv\b/i.test(ua);
}

export function openAppDownloadPopup() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nextflix:open-app-download"));
  }
}

export function AppDownloadPrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const [platform, setPlatform] = useState<DetectedPlatform | null>(null);

  useEffect(() => {
    // Never show inside the Android WebView app or Windows Electron Desktop app
    if (isRunningInsideNativeApp()) return;

    const ua = navigator.userAgent || "";
    const detected: DetectedPlatform = /Android/i.test(ua)
      ? "android"
      : !/iPhone|iPad|iPod|Mobile/i.test(ua)
      ? "desktop"
      : "other";

    queueMicrotask(() => setPlatform(detected));

    function handleManualOpen() {
      setIsOpen(true);
    }
    window.addEventListener("nextflix:open-app-download", handleManualOpen);

    // Auto-show on Android & Desktop browsers unless recently dismissed
    let shouldAutoOpen = detected === "android" || detected === "desktop";
    try {
      const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
      if (raw) {
        const dismissedAt = Number(raw);
        if (Date.now() - dismissedAt < DISMISS_DURATION_MS) {
          shouldAutoOpen = false;
        }
      }
    } catch {
      // Ignore storage errors
    }

    const timer = shouldAutoOpen
      ? setTimeout(() => setIsOpen(true), 1400)
      : undefined;

    return () => {
      window.removeEventListener("nextflix:open-app-download", handleManualOpen);
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") dismissPrompt();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen]);

  function dismissPrompt() {
    setIsOpen(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  }

  if (!isOpen || !platform) return null;

  const isAndroid = platform === "android";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={dismissPrompt}
      role="dialog"
      aria-modal="true"
      aria-label="Download NextFlix App"
    >
      <div
        className="nf-glass relative w-full max-w-md overflow-hidden rounded-[28px] bg-[var(--bg-surface-solid)] p-6 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-16 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full bg-[var(--accent-soft)] blur-3xl" />

        {/* Header */}
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <NextFlixLogo size="sm" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
              <Sparkles className="h-3 w-3" />
              Official App
            </span>
          </div>

          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Dismiss download popup"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Title & Benefits */}
        <div className="relative z-10 mt-5">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {isAndroid
              ? "Get the NextFlix Android App"
              : "Get the NextFlix Desktop App"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
            {isAndroid
              ? "Enjoy faster playback, fullscreen landscape video, and built-in pop-up & redirect blocking on your phone."
              : "Stream in a dedicated Windows desktop window with built-in pop-up & ad-redirect blocking."}
          </p>

          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>Blocks third-party embed pop-ups & top-level redirects</span>
          </div>
        </div>

        {/* Platform-Aware Download Actions */}
        <div className="relative z-10 mt-6 space-y-2.5">
          {isAndroid ? (
            <>
              <a
                href={APK_DOWNLOAD_URL}
                download="NextFlix.apk"
                onClick={dismissPrompt}
                className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_26px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <Smartphone className="h-4 w-4" />
                <span>Download Android APK (3.5 MB)</span>
              </a>

              <a
                href={DESKTOP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={dismissPrompt}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                <Monitor className="h-4 w-4" />
                <span>Looking for Windows Desktop?</span>
              </a>
            </>
          ) : (
            <>
              <a
                href={DESKTOP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={dismissPrompt}
                className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_26px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <Monitor className="h-4 w-4" />
                <span>Download for Windows (.exe)</span>
              </a>

              <a
                href={APK_DOWNLOAD_URL}
                download="NextFlix.apk"
                onClick={dismissPrompt}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                <Download className="h-4 w-4 text-[var(--accent)]" />
                <span>Download Android APK (3.5 MB)</span>
              </a>
            </>
          )}

          <button
            type="button"
            onClick={dismissPrompt}
            className="w-full cursor-pointer py-2 text-center text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            Continue in browser
          </button>
        </div>
      </div>
    </div>
  );
}
