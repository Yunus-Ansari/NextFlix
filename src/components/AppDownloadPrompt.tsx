"use client";

import { useEffect, useState } from "react";
import {
  Download,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  X,
} from "lucide-react";
import { NextFlixLogo } from "@/components/NextFlixLogo";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

const DISMISS_STORAGE_KEY = "nextflix_app_prompt_dismissed";
const DISMISS_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const APK_DOWNLOAD_URL = "/downloads/NextFlix.apk";
const DESKTOP_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL ||
  "https://github.com/Yunus-Ansari/NextFlix/releases/latest/download/NextFlix-Windows.exe";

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

  useBodyScrollLock(isOpen && Boolean(platform));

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={dismissPrompt}
      role="dialog"
      aria-modal="true"
      aria-label="Download NextFlix App"
    >
      <div
        className="nf-glass relative w-full max-w-md overflow-hidden rounded-[28px] bg-[var(--bg-surface-solid)] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-72 -translate-x-1/2 rounded-full bg-[var(--accent-soft)] blur-3xl" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <NextFlixLogo size="sm" />
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
              <Sparkles className="h-3 w-3" />
              App
            </span>
          </div>

          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Dismiss download popup"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Heading & Feature Chips */}
        <div className="relative z-10 mt-5">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {isAndroid
              ? "Stream Better on Android"
              : "Stream Better on Desktop"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
            {isAndroid
              ? "Dedicated mobile player with automatic pop-up and ad-redirect blocking."
              : "Watch in a distraction-free Windows app with built-in pop-up blocking."}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              No Ad Redirects
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
              <Tv className="h-3.5 w-3.5 text-[var(--accent)]" />
              Synced with Web
            </span>
          </div>
        </div>

        {/* Spacious, Non-Touching Download Buttons */}
        <div className="relative z-10 mt-6 flex flex-col gap-3.5">
          {isAndroid ? (
            <>
              <a
                href={APK_DOWNLOAD_URL}
                download="NextFlix.apk"
                onClick={dismissPrompt}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>Download Android APK</span>
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                  3.5 MB
                </span>
              </a>

              <a
                href={DESKTOP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={dismissPrompt}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Monitor className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>Windows Desktop App</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">.exe</span>
              </a>
            </>
          ) : (
            <>
              <a
                href={DESKTOP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={dismissPrompt}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Monitor className="h-4 w-4 shrink-0" />
                  <span>Download for Windows</span>
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                  .exe
                </span>
              </a>

              <a
                href={APK_DOWNLOAD_URL}
                download="NextFlix.apk"
                onClick={dismissPrompt}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>Download Android APK</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  3.5 MB
                </span>
              </a>
            </>
          )}
        </div>

        {/* Footer Dismiss Link */}
        <div className="relative z-10 mt-5 border-t border-[var(--border-subtle)] pt-3 text-center">
          <button
            type="button"
            onClick={dismissPrompt}
            className="min-h-[36px] cursor-pointer px-4 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            Continue in browser
          </button>
        </div>
      </div>
    </div>
  );
}
