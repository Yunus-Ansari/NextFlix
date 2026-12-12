"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Clock,
  Film,
  History,
  Loader2,
  Play,
  Trash2,
  Tv,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { SignedOutCard } from "@/components/SignedOutCard";
import { getTmdbImageUrl } from "@/lib/media";

export interface HistoryEntry {
  id: string;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  watchedAt: string;
}

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "movie" | "tv">("all");
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;

    let cancelled = false;

    async function loadHistory() {
      setLoading(true);
      try {
        const res = await fetch("/api/history", { cache: "no-store" });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setItems(data.items || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => item.mediaType === filter);
  }, [items, filter]);

  async function handleRemoveItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
    await fetch(`/api/history?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  async function handleClearAll() {
    setClearing(true);
    try {
      const res = await fetch("/api/history?clear=all", { method: "DELETE" });
      if (res.ok) setItems([]);
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      {authLoading || loading ? (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
          Loading your watch history...
        </div>
      ) : !user ? (
        <SignedOutCard
          icon="history"
          title="Track Every Movie & Episode"
          description="Sign in or create a free account so NextFlix automatically saves what you watch and lets you jump right back to your last episode."
        />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/20">
                <History className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  Watch History
                </h1>
                <p className="text-xs text-[var(--text-muted)] sm:text-sm">
                  Pick up right where you left off across movies and series
                </p>
              </div>
            </div>

            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                disabled={clearing}
                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50 sm:text-sm"
              >
                {clearing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Clear All History
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="mb-6 flex items-center gap-2">
            {(["all", "movie", "tv"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[42px] cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${
                  filter === tab
                    ? "bg-[var(--accent)] text-white shadow-[0_6px_20px_-6px_var(--accent-glow)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {tab === "all"
                  ? `All (${items.length})`
                  : tab === "movie"
                  ? "Movies"
                  : "TV Series"}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="nf-glass rounded-[28px] py-16 text-center">
              <p className="text-base font-bold text-[var(--text-primary)]">
                No watch history yet
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Start watching a movie or series and it will appear here.
              </p>
              <Link
                href="/"
                className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
              >
                Browse Titles
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredItems.map((item) => {
                const posterUrl = getTmdbImageUrl(item.posterPath, "w185");
                const resumeHref =
                  item.mediaType === "tv"
                    ? `/tv/${item.tmdbId}?s=${item.season || 1}&e=${
                        item.episode || 1
                      }`
                    : `/movie/${item.tmdbId}`;

                return (
                  <div
                    key={item.id}
                    className="nf-glass flex items-center gap-4 rounded-3xl p-4 transition duration-300 hover:-translate-y-0.5 hover:border-[var(--accent)]/50"
                  >
                    <Link
                      href={resumeHref}
                      className="relative h-28 w-20 shrink-0 overflow-hidden rounded-2xl bg-zinc-800 shadow-md"
                    >
                      {posterUrl ? (
                        <Image
                          src={posterUrl}
                          alt={item.title}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-500">
                          {item.mediaType === "tv" ? (
                            <Tv className="h-6 w-6" />
                          ) : (
                            <Film className="h-6 w-6" />
                          )}
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[var(--accent-text)]">
                          {item.mediaType === "tv"
                            ? `S${item.season || 1} E${item.episode || 1}`
                            : "Movie"}
                        </span>
                        <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                          <Clock className="h-3 w-3" />
                          {new Date(item.watchedAt).toLocaleDateString()}
                        </span>
                      </div>

                      <Link
                        href={resumeHref}
                        className="mt-1.5 block truncate text-base font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)]"
                      >
                        {item.title}
                      </Link>

                      {item.episodeTitle && (
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {item.episodeTitle}
                        </p>
                      )}

                      <div className="mt-3 flex items-center gap-2">
                        <Link
                          href={resumeHref}
                          className="flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_18px_-4px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
                        >
                          <Play className="h-3.5 w-3.5 fill-white" />
                          Resume
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          aria-label={`Remove ${item.title} from history`}
                          className="flex min-h-[40px] cursor-pointer items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] transition hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}
    </div>
  );
}
