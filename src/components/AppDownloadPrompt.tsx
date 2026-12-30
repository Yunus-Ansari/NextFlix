"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpCircle,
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
const UPDATE_SNOOZE_PREFIX = "nextflix_app_update_snooze_";
const UPDATE_SNOOZE_MS = 1000 * 60 * 60 * 24; // 24 hours

const APK_DOWNLOAD_URL =
  "https://github.com/Yunus-Ansari/NextFlix/releases/latest/download/NextFlix.apk";
// Installed Android apps block links to other sites, so their update has to come from this one
const IN_APP_APK_URL = "/downloads/NextFlix.apk";
const DESKTOP_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL ||
  "https://github.com/Yunus-Ansari/NextFlix/releases/latest/download/NextFlix-Windows.exe";

// These describe public/downloads/NextFlix.apk, so change them together with that file
const LATEST_ANDROID_VERSION = "1.3.0";
const ANDROID_APK_SIZE = "2.7 MB";
// Older versions were signed with a different key, so Android won't update them in place
const FIRST_UPDATABLE_ANDROID_VERSION = "1.2.0";
const LATEST_DESKTOP_VERSION =
  process.env.NEXT_PUBLIC_LATEST_DESKTOP_VERSION || "1.1.0";

type DetectedPlatform = "android" | "desktop" | "other";

type PromptState =
  | { kind: "install"; platform: DetectedPlatform }
  | {
      kind: "update";
      appType: "android" | "desktop";
      installedVersion: string;
      latestVersion: string;
    };

export function isRunningInsideNativeApp(): boolean {
  if (typeof navigator === "undefined") return true;
  const ua = navigator.userAgent || "";
  return /NextFlixAndroid|NextFlixDesktop|Electron|\bwv\b/i.test(ua);
}

function compareVersions(a: string, b: string): number {
  const partsA = a.split(".").map((n) => parseInt(n, 10) || 0);
  const partsB = b.split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function detectNativeUpdate(ua: string): PromptState | null {
  const androidMatch = ua.match(/NextFlixAndroid\/(\d+(?:\.\d+)*)/i);
  if (androidMatch) {
    const installedVersion = androidMatch[1];
    if (compareVersions(installedVersion, LATEST_ANDROID_VERSION) < 0) {
      return {
        kind: "update",
        appType: "android",
        installedVersion,
        latestVersion: LATEST_ANDROID_VERSION,
      };
    }
    return null;
  }

  const desktopMatch = ua.match(/NextFlixDesktop\/(\d+(?:\.\d+)*)/i);
  if (desktopMatch) {
    const installedVersion = desktopMatch[1];
    if (compareVersions(installedVersion, LATEST_DESKTOP_VERSION) < 0) {
      return {
        kind: "update",
        appType: "desktop",
        installedVersion,
        latestVersion: LATEST_DESKTOP_VERSION,
      };
    }
    return null;
  }

  return null;
}

export function openAppDownloadPopup() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nextflix:open-app-download"));
  }
}

export function AppDownloadPrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const [promptState, setPromptState] = useState<PromptState | null>(null);

  useBodyScrollLock(isOpen && Boolean(promptState));

  const dismissPrompt = useCallback(() => {
    setIsOpen(false);
    try {
      if (promptState?.kind === "update") {
        window.localStorage.setItem(
          `${UPDATE_SNOOZE_PREFIX}${promptState.appType}_${promptState.latestVersion}`,
          String(Date.now())
        );
      } else {
        window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
      }
    } catch {
      // Ignore storage errors
    }
  }, [promptState]);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const updateInfo = detectNativeUpdate(ua);

    // Inside Android or Windows Desktop app: only show Update popup when outdated
    if (isRunningInsideNativeApp()) {
      if (!updateInfo || updateInfo.kind !== "update") return;

      queueMicrotask(() => setPromptState(updateInfo));

      let shouldPromptUpdate = true;
      try {
        const key = `${UPDATE_SNOOZE_PREFIX}${updateInfo.appType}_${updateInfo.latestVersion}`;
        const raw = window.localStorage.getItem(key);
        if (raw && Date.now() - Number(raw) < UPDATE_SNOOZE_MS) {
          shouldPromptUpdate = false;
        }
      } catch {
        // Ignore storage errors
      }

      const timer = shouldPromptUpdate
        ? setTimeout(() => setIsOpen(true), 1000)
        : undefined;

      return () => {
        if (timer) clearTimeout(timer);
      };
    }

    // Standard web browser: show App Download prompt
    const detected: DetectedPlatform = /Android/i.test(ua)
      ? "android"
      : !/iPhone|iPad|iPod|Mobile/i.test(ua)
        ? "desktop"
        : "other";

    queueMicrotask(() =>
      setPromptState({ kind: "install", platform: detected })
    );

    function handleManualOpen() {
      setIsOpen(true);
    }
    window.addEventListener("nextflix:open-app-download", handleManualOpen);

    let shouldAutoOpen = detected === "android" || detected === "desktop";
    try {
      const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
      if (raw && Date.now() - Number(raw) < DISMISS_DURATION_MS) {
        shouldAutoOpen = false;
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
  }, [isOpen, dismissPrompt]);

  if (!isOpen || !promptState) return null;

  if (promptState.kind === "update") {
    const isAndroidApp = promptState.appType === "android";
    const updateUrl = isAndroidApp ? IN_APP_APK_URL : DESKTOP_DOWNLOAD_URL;
    const needsReinstall =
      isAndroidApp &&
      compareVersions(
        promptState.installedVersion,
        FIRST_UPDATABLE_ANDROID_VERSION
      ) < 0;

    return (
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        onClick={dismissPrompt}
        role="dialog"
        aria-modal="true"
        aria-label="Update NextFlix App"
      >
        <div
          className="nf-glass relative w-full max-h-full max-w-md overflow-x-hidden overflow-y-auto overscroll-contain rounded-[28px] bg-[var(--bg-surface-solid)] p-6 shadow-2xl sm:p-8"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-72 -translate-x-1/2 rounded-full bg-[var(--accent-soft)] blur-3xl" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <NextFlixLogo size="sm" />
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                <ArrowUpCircle className="h-3 w-3" />
                v{promptState.latestVersion}
              </span>
            </div>

            <button
              type="button"
              onClick={dismissPrompt}
              aria-label="Dismiss update popup"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative z-10 mt-5">
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {isAndroidApp
                ? "App Update Available"
                : "Desktop Update Available"}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
              {isAndroidApp
                ? `You're on v${promptState.installedVersion}. Download v${promptState.latestVersion} for the latest Android app improvements.`
                : `You're on v${promptState.installedVersion}. Download v${promptState.latestVersion} for the latest Windows app improvements.`}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Built-in Ad Blocker
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                Native Fullscreen
              </span>
            </div>

            {needsReinstall && (
              <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-sm leading-relaxed text-[var(--text-muted)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  This update needs a fresh install
                </p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-5">
                  <li>Download the new APK below.</li>
                  <li>Uninstall this app.</li>
                  <li>Open the downloaded file to install it.</li>
                </ol>
                <p className="mt-1.5">
                  Sign in again and your history and watchlist will be there.
                </p>
              </div>
            )}
          </div>

          <div className="relative z-10 mt-6 flex flex-col gap-3">
            <a
              href={updateUrl}
              target={isAndroidApp ? undefined : "_blank"}
              rel={isAndroidApp ? undefined : "noopener noreferrer"}
              download={isAndroidApp ? "NextFlix.apk" : undefined}
              onClick={dismissPrompt}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <span className="flex items-center gap-2.5">
                {isAndroidApp ? (
                  <Smartphone className="h-4 w-4 shrink-0" />
                ) : (
                  <Monitor className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {isAndroidApp
                    ? `Download APK v${promptState.latestVersion}`
                    : `Download Windows v${promptState.latestVersion}`}
                </span>
              </span>
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                {isAndroidApp ? ANDROID_APK_SIZE : ".exe"}
              </span>
            </a>

            <button
              type="button"
              onClick={dismissPrompt}
              className="min-h-11 cursor-pointer rounded-xl px-4 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isAndroid = promptState.platform === "android";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={dismissPrompt}
      role="dialog"
      aria-modal="true"
      aria-label="Download NextFlix App"
    >
      <div
        className="nf-glass relative w-full max-h-full max-w-md overflow-x-hidden overflow-y-auto overscroll-contain rounded-[28px] bg-[var(--bg-surface-solid)] p-6 shadow-2xl sm:p-8"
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
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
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
              ? "For phones, tablets, and Google TV, with automatic pop-up and ad-redirect blocking."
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
                onClick={dismissPrompt}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>Download APK</span>
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                  v{LATEST_ANDROID_VERSION} · {ANDROID_APK_SIZE}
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
                <span className="text-[11px] text-[var(--text-muted)]">v{LATEST_DESKTOP_VERSION} · .exe</span>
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
                  v{LATEST_DESKTOP_VERSION} · .exe
                </span>
              </a>

              <a
                href={APK_DOWNLOAD_URL}
                onClick={dismissPrompt}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>Download Android APK</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  v{LATEST_ANDROID_VERSION} · {ANDROID_APK_SIZE}
                </span>
              </a>
            </>
          )}

          <p className="text-center text-xs leading-relaxed text-[var(--text-muted)]">
            Have an Android app older than v{FIRST_UPDATABLE_ANDROID_VERSION}?
            Uninstall it before installing this one.
          </p>
        </div>

        {/* Footer Dismiss Link */}
        <div className="relative z-10 mt-5 border-t border-[var(--border-subtle)] pt-3 text-center">
          <button
            type="button"
            onClick={dismissPrompt}
            className="min-h-11 cursor-pointer px-4 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            Continue in browser
          </button>
        </div>
      </div>
    </div>
  );
}
