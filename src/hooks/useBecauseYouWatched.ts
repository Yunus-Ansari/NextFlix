"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import type { MediaItem } from "@/types/tmdb";

export interface BecauseYouWatchedSource {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
}

export interface ContinueWatchingItem extends BecauseYouWatchedSource {
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  progressSeconds?: number;
  durationSeconds?: number;
  isNextEpisode?: boolean;
}

export interface BecauseYouWatchedSection {
  source: BecauseYouWatchedSource;
  recommendations: MediaItem[];
}

interface PersonalizedHomeData {
  continueWatching: ContinueWatchingItem[];
  watchlist: MediaItem[];
  sections: BecauseYouWatchedSection[];
}

interface CachedPayload extends PersonalizedHomeData {
  userId: string;
  cachedAt: number;
}

const CACHE_KEY_PREFIX = "nextflix_byw_cache_";
const CACHE_TTL_MS = 1000 * 60 * 5; // 5 minutes
const EMPTY_DATA: PersonalizedHomeData = {
  continueWatching: [],
  watchlist: [],
  sections: [],
};

export function clearBecauseYouWatchedCache() {
  if (typeof window === "undefined") return;
  try {
    for (const suffix of ["all", "movie", "tv"]) {
      window.sessionStorage.removeItem(`${CACHE_KEY_PREFIX}${suffix}`);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Fetches Continue Watching, Watchlist, and up to 3 "Because You Watched" shelves
 * in a single non-blocking background request for signed-in users.
 */
export function useBecauseYouWatched(
  enabled: boolean,
  mediaType: "all" | "movie" | "tv" = "all"
): PersonalizedHomeData {
  const { user, loading: authLoading } = useAuth();
  const [cacheByType, setCacheByType] = useState<
    Record<string, PersonalizedHomeData>
  >({});
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    function handleWatchlistUpdated() {
      clearBecauseYouWatchedCache();
      setRefreshTick((t) => t + 1);
    }
    window.addEventListener("nextflix:watchlist-updated", handleWatchlistUpdated);
    return () => {
      window.removeEventListener(
        "nextflix:watchlist-updated",
        handleWatchlistUpdated
      );
    };
  }, []);

  useEffect(() => {
    if (!enabled || authLoading || !user) return;
    const activeUserId = user.id;
    const cacheKey = `${CACHE_KEY_PREFIX}${mediaType}`;
    const stateKey = `${activeUserId}:${mediaType}`;

    try {
      const raw = window.sessionStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedPayload;
        if (
          parsed.userId === activeUserId &&
          Array.isArray(parsed.continueWatching) &&
          Array.isArray(parsed.watchlist) &&
          Array.isArray(parsed.sections) &&
          Date.now() - parsed.cachedAt < CACHE_TTL_MS
        ) {
          queueMicrotask(() =>
            setCacheByType((prev) => ({
              ...prev,
              [stateKey]: {
                continueWatching: parsed.continueWatching,
                watchlist: parsed.watchlist,
                sections: parsed.sections,
              },
            }))
          );
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    const controller = new AbortController();

    fetch(`/api/tmdb/because-you-watched?type=${mediaType}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!payload || !Array.isArray(payload.sections)) return;
        const nextData: PersonalizedHomeData = {
          continueWatching: Array.isArray(payload.continueWatching)
            ? (payload.continueWatching as ContinueWatchingItem[])
            : [],
          watchlist: Array.isArray(payload.watchlist)
            ? (payload.watchlist as MediaItem[])
            : [],
          sections: payload.sections as BecauseYouWatchedSection[],
        };
        setCacheByType((prev) => ({ ...prev, [stateKey]: nextData }));

        try {
          const toCache: CachedPayload = {
            userId: activeUserId,
            cachedAt: Date.now(),
            ...nextData,
          };
          window.sessionStorage.setItem(cacheKey, JSON.stringify(toCache));
        } catch {
          // Ignore storage errors
        }
      })
      .catch(() => {
        // Silently skip if aborted or network fails
      });

    return () => controller.abort();
  }, [enabled, mediaType, user, authLoading, refreshTick]);

  if (!enabled || authLoading || !user) return EMPTY_DATA;
  return cacheByType[`${user.id}:${mediaType}`] ?? EMPTY_DATA;
}
