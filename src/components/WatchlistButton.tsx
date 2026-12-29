"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Loader2, Plus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { triggerNavigationLoader } from "@/components/NavigationProgress";
import { clearBecauseYouWatchedCache } from "@/hooks/useBecauseYouWatched";
import { withReturnUrl } from "@/lib/returnUrl";

interface WatchlistButtonProps {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate?: string;
  voteAverage?: number;
  /** Initial known state if passed by parent (avoids extra network call) */
  initialSaved?: boolean;
  /** "icon" renders a compact +/✓ square like Hotstar hero; "pill" renders text label; "hero" renders a frosted hero grid button */
  variant?: "icon" | "pill" | "hero";
}

export function WatchlistButton({
  tmdbId,
  mediaType,
  title,
  posterPath,
  backdropPath,
  releaseDate,
  voteAverage,
  initialSaved,
  variant = "pill",
}: WatchlistButtonProps) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [saved, setSaved] = useState(Boolean(initialSaved));
  const [saving, setSaving] = useState(false);
  const [redirecting, startRedirect] = useTransition();
  const busy = saving || redirecting;

  // Sync with parent initialSaved when slide changes
  useEffect(() => {
    if (initialSaved !== undefined) {
      queueMicrotask(() => setSaved(initialSaved));
    }
  }, [initialSaved, tmdbId, mediaType]);

  // If parent didn't pass initialSaved (e.g. Movie/TV detail page), check once for signed-in users
  useEffect(() => {
    if (initialSaved !== undefined || !user) return;
    let active = true;

    fetch("/api/watchlist")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.items) return;
        const found = (
          data.items as Array<{ tmdbId: number; mediaType: string }>
        ).some((i) => i.tmdbId === tmdbId && i.mediaType === mediaType);
        setSaved(found);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [initialSaved, user, tmdbId, mediaType]);

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    // Don't send a signed-in visitor to the login page while their session is still loading
    if (authLoading || busy) return;
    if (!user) {
      const loginUrl = withReturnUrl(
        "/login",
        `${window.location.pathname}${window.location.search}`
      );
      triggerNavigationLoader();
      startRedirect(() => {
        router.push(
          `${loginUrl}${loginUrl.includes("?") ? "&" : "?"}reason=watchlist`
        );
      });
      return;
    }

    const nextOptimistic = !saved;
    setSaved(nextOptimistic);
    setSaving(true);

    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdbId,
          mediaType,
          title,
          posterPath,
          backdropPath,
          releaseDate,
          voteAverage,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSaved(Boolean(data.saved));
        clearBecauseYouWatchedCache();
        window.dispatchEvent(new CustomEvent("nextflix:watchlist-updated"));
      } else {
        setSaved(!nextOptimistic);
      }
    } catch {
      setSaved(!nextOptimistic);
    } finally {
      setSaving(false);
    }
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        title={saved ? "Remove from Watchlist" : "Add to Watchlist"}
        aria-label={saved ? `Remove ${title} from Watchlist` : `Add ${title} to Watchlist`}
        className={`flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-2xl border backdrop-blur-md transition active:scale-95 sm:h-[46px] sm:w-[46px] ${
          saved
            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white"
            : "border-white/25 bg-black/55 text-white hover:border-white/60 hover:bg-white/20"
        }`}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : saved ? (
          <Check className="h-4 w-4 text-[var(--accent)]" strokeWidth={2.5} />
        ) : (
          <Plus className="h-5 w-5" />
        )}
      </button>
    );
  }

  if (variant === "hero") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        title={saved ? "Remove from Watchlist" : "Add to Watchlist"}
        className={`flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold backdrop-blur-md transition active:scale-95 sm:w-auto sm:px-4 sm:text-sm ${
          saved
            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white"
            : "border-white/20 bg-white/10 text-white hover:border-white/50 hover:bg-white/20"
        }`}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : saved ? (
          <Check className="h-4 w-4 text-[var(--accent)]" strokeWidth={2.5} />
        ) : (
          <Plus className="h-4 w-4" />
        )}
        <span>{saved ? "Saved" : "Watchlist"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      className={`flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition active:scale-95 sm:text-sm ${
        saved
          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]"
      }`}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : saved ? (
        <Check className="h-4 w-4" />
      ) : (
        <Bookmark className="h-4 w-4" />
      )}
      <span>{saved ? "In Watchlist" : "Watchlist"}</span>
    </button>
  );
}
