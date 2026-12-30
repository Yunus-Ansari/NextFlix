"use client";

import { useEffect, useRef, useState } from "react";
import { ImageWithFallback } from "@/components/ImageWithFallback";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Clock,
  Film,
  Loader2,
  Search,
  Star,
  Tv,
  X,
} from "lucide-react";
import {
  formatReleaseDate,
  getMediaDisplayInfo,
  getTmdbImageUrl,
  isMediaUnreleased,
} from "@/lib/media";
import { triggerNavigationLoader } from "@/components/NavigationProgress";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import type { MediaItem } from "@/types/tmdb";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional callback to also show full search results on the browse grid if requested */
  onApplyToPage?: (query: string, type: "all" | "movie" | "tv") => void;
}

const RECENT_STORAGE_KEY = "nextflix_recent_searches";

export function SearchModal({
  isOpen,
  onClose,
  onApplyToPage,
}: SearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | "movie" | "tv">("all");
  const [results, setResults] = useState<MediaItem[]>([]);
  // The search the current results (or error) belong to; anything else is still loading
  const [settledKey, setSettledKey] = useState("");
  const [failed, setFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(RECENT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const trimmedQuery = query.trim();
  const searchKey = trimmedQuery ? `${type}:${trimmedQuery}` : "";
  const loading = searchKey !== "" && settledKey !== searchKey;

  // Lock background scroll and focus input while modal is open
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    return () => {
      clearTimeout(focusTimer);
    };
  }, [isOpen]);

  // Fetch instant search suggestions from TMDB via our proxy API
  useEffect(() => {
    if (!isOpen || !loading) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          query: trimmedQuery,
          type,
          page: "1",
        });
        const res = await fetch(`/api/tmdb/discover?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const data = await res.json();
        if (controller.signal.aborted) return;
        setResults((data.results || []).slice(0, 10));
        setFailed(false);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Search modal error:", err);
        setResults([]);
        setFailed(true);
      }
      setActiveIndex(-1);
      setSettledKey(searchKey);
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, loading, searchKey, trimmedQuery, type]);

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (!nextValue.trim()) {
      setResults([]);
      setSettledKey("");
      setActiveIndex(-1);
    }
  }

  function handleTypeChange(nextType: "all" | "movie" | "tv") {
    if (nextType === type) return;
    setType(nextType);
    setResults([]);
    setActiveIndex(-1);
  }

  function saveRecentQuery(term: string) {
    const clean = term.trim();
    if (!clean) return;
    const updated = [
      clean,
      ...recentSearches.filter(
        (item) => item.toLowerCase() !== clean.toLowerCase()
      ),
    ].slice(0, 6);
    setRecentSearches(updated);
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  }

  function removeRecentQuery(term: string) {
    const updated = recentSearches.filter((item) => item !== term);
    setRecentSearches(updated);
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  }

  function openMediaItem(item: MediaItem) {
    const { title, type: itemType } = getMediaDisplayInfo(item);
    saveRecentQuery(query.trim() || title);
    triggerNavigationLoader();
    onClose();
    router.push(itemType === "tv" ? `/tv/${item.id}` : `/movie/${item.id}`);
  }

  function handleViewAllResults() {
    const trimmed = query.trim();
    if (!trimmed) return;
    saveRecentQuery(trimmed);
    onClose();
    if (onApplyToPage) {
      onApplyToPage(trimmed, type);
    } else {
      triggerNavigationLoader();
      router.push(
        `/?query=${encodeURIComponent(trimmed)}${type !== "all" ? `&type=${type}` : ""}`
      );
    }
  }

  /** Arrow keys only move the highlight, so the list has to be scrolled along with it */
  function scrollActiveResultIntoView() {
    requestAnimationFrame(() => {
      document
        .querySelector("[data-active-result]")
        ?.scrollIntoView({ block: "nearest" });
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      onClose();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
        scrollActiveResultIntoView();
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
        scrollActiveResultIntoView();
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        openMediaItem(results[activeIndex]);
      } else if (loading || results.length > 0) {
        handleViewAllResults();
      }
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    function handleWindowEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleWindowEsc);
    return () => window.removeEventListener("keydown", handleWindowEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-3 pt-12 backdrop-blur-sm sm:px-4 sm:pt-20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search movies and TV series"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Search Input Header */}
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[var(--accent)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search movies or TV series..."
            className="w-full min-w-0 bg-transparent text-base text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />

          {loading && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
          )}

          {query && (
            <button
              type="button"
              onClick={() => {
                handleQueryChange("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search text"
              className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            ESC
          </button>
        </div>

        {/* Media Type Pills inside Modal */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-4 py-2">
          <div className="flex items-center gap-1.5">
            {(["all", "movie", "tv"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleTypeChange(option)}
                className={`min-h-11 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  type === option
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                {option === "all"
                  ? "All"
                  : option === "movie"
                  ? "Movies"
                  : "TV Series"}
              </button>
            ))}
          </div>

          <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
            Use ↑ ↓ to navigate · Enter to open
          </span>
        </div>

        {/* Modal Results / Recent Searches Body */}
        <div className="max-h-[65vh] overflow-y-auto overscroll-contain p-2">
          {!query.trim() ? (
            recentSearches.length > 0 ? (
              <div className="p-2">
                <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Recent Searches
                </p>
                <div className="space-y-1">
                  {recentSearches.map((term) => (
                    <div
                      key={term}
                      className="flex items-center justify-between rounded-xl pl-3 text-sm text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                    >
                      <button
                        type="button"
                        onClick={() => handleQueryChange(term)}
                        className="flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 text-left"
                      >
                        <Clock className="h-4 w-4 text-[var(--text-muted)]" />
                        <span>{term}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRecentQuery(term)}
                        aria-label={`Remove ${term}`}
                        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                Type a movie or TV series title to see instant results.
              </div>
            )
          ) : loading && results.length === 0 ? (
            <div role="status" className="space-y-1">
              <span className="sr-only">Searching...</span>
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="flex animate-pulse items-center gap-3.5 p-2.5"
                >
                  <div className="h-16 w-11 shrink-0 rounded-lg bg-[var(--bg-elevated)]" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-3.5 w-2/5 rounded-full bg-[var(--bg-elevated)]" />
                    <div className="h-3 w-3/5 rounded-full bg-[var(--bg-elevated)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : failed && !loading ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 py-12 text-center text-sm text-[var(--text-muted)]"
            >
              Search isn&apos;t responding right now.
              <button
                type="button"
                onClick={() => setSettledKey("")}
                className="min-h-11 cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                Try again
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--text-muted)]">
              No results found for “{query.trim()}”.
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item, idx) => {
                const { title, year, rawDate, type: itemType } =
                  getMediaDisplayInfo(item);
                const unreleased = isMediaUnreleased(item);
                const posterUrl = getTmdbImageUrl(item.poster_path, "w185");
                const isSelected = idx === activeIndex;

                return (
                  <button
                    key={`${itemType}-${item.id}`}
                    type="button"
                    onClick={() => openMediaItem(item)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    data-active-result={isSelected || undefined}
                    className={`flex w-full cursor-pointer items-center gap-3.5 rounded-xl p-2.5 text-left transition ${
                      isSelected
                        ? "bg-[var(--bg-elevated)] ring-2 ring-inset ring-[var(--accent)]"
                        : "hover:bg-[var(--bg-elevated)]/60"
                    }`}
                  >
                    <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                      <ImageWithFallback
                        src={posterUrl}
                        alt={title}
                        fill
                        sizes="44px"
                        className="object-cover"
                        fallback={
                          <div className="flex h-full w-full items-center justify-center text-zinc-500">
                            {itemType === "tv" ? (
                              <Tv className="h-4 w-4" />
                            ) : (
                              <Film className="h-4 w-4" />
                            )}
                          </div>
                        }
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {title}
                        </span>
                        <span className="shrink-0 rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                          {itemType === "tv" ? "Series" : "Movie"}
                        </span>
                        {unreleased && (
                          <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-text)]">
                            Upcoming
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
                        <span>
                          {unreleased ? formatReleaseDate(rawDate) : year}
                        </span>
                        {item.vote_average > 0 && (
                          <span className="flex items-center gap-1 text-amber-500">
                            <Star className="h-3 w-3 fill-amber-500" />
                            {item.vote_average.toFixed(1)}
                          </span>
                        )}
                      </div>

                      {item.overview && (
                        <p className="mt-1 line-clamp-1 text-xs text-[var(--text-muted)]">
                          {item.overview}
                        </p>
                      )}
                    </div>

                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleViewAllResults}
                className="mt-1 flex w-full cursor-pointer items-center justify-center min-h-11 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 py-2.5 text-xs font-semibold text-[var(--accent)] transition hover:bg-[var(--bg-elevated)]"
              >
                <Search className="h-3.5 w-3.5" />
                See all results for “{query.trim()}”
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
