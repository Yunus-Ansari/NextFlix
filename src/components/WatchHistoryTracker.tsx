"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { clearBecauseYouWatchedCache } from "@/hooks/useBecauseYouWatched";

interface WatchHistoryTrackerProps {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
}

/**
 * Automatically records the currently viewed movie or TV episode
 * to MongoDB Atlas when the user is signed in.
 */
export function WatchHistoryTracker({
  tmdbId,
  mediaType,
  title,
  posterPath,
  backdropPath,
  season,
  episode,
  episodeTitle,
}: WatchHistoryTrackerProps) {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    clearBecauseYouWatchedCache();

    fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tmdbId,
        mediaType,
        title,
        posterPath,
        backdropPath,
        season,
        episode,
        episodeTitle,
      }),
    }).catch(() => {
      // Silently ignore background tracking errors
    });
  }, [
    user,
    tmdbId,
    mediaType,
    title,
    posterPath,
    backdropPath,
    season,
    episode,
    episodeTitle,
  ]);

  return null;
}
