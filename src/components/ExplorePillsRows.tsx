"use client";

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Globe,
  MonitorPlay,
} from "lucide-react";
import { useHorizontalStrip } from "@/hooks/useHorizontalStrip";
import { STREAMING_PLATFORMS } from "@/lib/platforms";
import type { Genre } from "@/types/tmdb";

export interface LanguageOption {
  code: string;
  nativeLabel: string;
  label: string;
  tintClass: string;
}

export const POPULAR_LANGUAGES: LanguageOption[] = [
  {
    code: "hi",
    nativeLabel: "हिन्दी",
    label: "Hindi",
    tintClass: "from-rose-500/22 via-orange-500/10 to-transparent",
  },
  {
    code: "en",
    nativeLabel: "English",
    label: "International",
    tintClass: "from-sky-500/22 via-indigo-500/10 to-transparent",
  },
  {
    code: "ta",
    nativeLabel: "தமிழ்",
    label: "Tamil",
    tintClass: "from-amber-500/22 via-yellow-500/10 to-transparent",
  },
  {
    code: "te",
    nativeLabel: "తెలుగు",
    label: "Telugu",
    tintClass: "from-emerald-500/22 via-teal-500/10 to-transparent",
  },
  {
    code: "kn",
    nativeLabel: "ಕನ್ನಡ",
    label: "Kannada",
    tintClass: "from-red-500/22 via-rose-500/10 to-transparent",
  },
  {
    code: "ml",
    nativeLabel: "മലയാളം",
    label: "Malayalam",
    tintClass: "from-violet-500/22 via-purple-500/10 to-transparent",
  },
  {
    code: "ko",
    nativeLabel: "한국어",
    label: "Korean",
    tintClass: "from-pink-500/22 via-fuchsia-500/10 to-transparent",
  },
  {
    code: "ja",
    nativeLabel: "日本語",
    label: "Japanese",
    tintClass: "from-cyan-500/22 via-blue-500/10 to-transparent",
  },
  {
    code: "es",
    nativeLabel: "Español",
    label: "Spanish",
    tintClass: "from-orange-500/22 via-amber-500/10 to-transparent",
  },
  {
    code: "fr",
    nativeLabel: "Français",
    label: "French",
    tintClass: "from-indigo-500/22 via-sky-500/10 to-transparent",
  },
];

const GENRE_TINTS = [
  "from-rose-500/20 via-transparent to-transparent",
  "from-blue-500/20 via-transparent to-transparent",
  "from-emerald-500/20 via-transparent to-transparent",
  "from-violet-500/20 via-transparent to-transparent",
  "from-amber-500/20 via-transparent to-transparent",
  "from-cyan-500/20 via-transparent to-transparent",
];

interface PopularLanguagesRowProps {
  selectedLanguage: string;
  onSelectLanguage: (code: string) => void;
}

export function PopularLanguagesRow({
  selectedLanguage,
  onSelectLanguage,
}: PopularLanguagesRowProps) {
  const {
    stripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState,
    onMouseDown,
    onClickCapture,
    scrollByDirection,
  } = useHorizontalStrip(POPULAR_LANGUAGES.length);

  return (
    <section className="nf-shelf-perf my-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          <Globe className="h-5 w-5 text-[var(--accent)]" />
          Popular Languages
        </h2>

        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            disabled={!canScrollLeft}
            aria-label="Scroll languages left"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            disabled={!canScrollRight}
            aria-label="Scroll languages right"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={stripRef}
        onScroll={updateArrowState}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="nf-shelf-track -mx-4 -mt-7 -mb-3 flex cursor-grab select-none gap-3.5 overflow-x-auto pl-4 pr-0.5 pt-10 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing after:block after:w-px after:shrink-0 sm:-mx-6 sm:gap-4 sm:pl-6 sm:pr-2 lg:-mx-8 lg:pl-8 lg:pr-4"
      >
        {POPULAR_LANGUAGES.map((lang) => {
          const isActive = selectedLanguage === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => onSelectLanguage(isActive ? "" : lang.code)}
              className={`nf-glass nf-card-focus group relative flex h-[116px] w-[198px] shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-4 text-left transition duration-200 ease-out hover:-translate-y-1 focus-visible:outline-none sm:h-[128px] sm:w-[224px] sm:p-5 ${
                isActive
                  ? "border-[var(--accent)] ring-1 ring-[var(--accent)] shadow-[0_14px_28px_-10px_var(--accent-glow)]"
                  : "hover:border-[var(--accent)]/60"
              }`}
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${lang.tintClass}`}
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="rounded-full bg-[var(--bg-app)]/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] backdrop-blur-md">
                  {lang.code}
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] opacity-0 transition group-hover:text-[var(--accent)] group-hover:opacity-100 group-focus-visible:text-[var(--accent)] group-focus-visible:opacity-100" />
              </div>

              <div className="relative z-10">
                <p className="truncate text-xl font-extrabold tracking-tight text-[var(--text-primary)] transition group-hover:text-[var(--accent)] group-focus-visible:text-[var(--accent)] sm:text-2xl">
                  {lang.nativeLabel}
                </p>
                <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-muted)]">
                  {lang.label}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface PopularGenresRowProps {
  genres: Genre[];
  selectedGenre: string;
  onSelectGenre: (genreId: string) => void;
}

export function PopularGenresRow({
  genres,
  selectedGenre,
  onSelectGenre,
}: PopularGenresRowProps) {
  const {
    stripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState,
    onMouseDown,
    onClickCapture,
    scrollByDirection,
  } = useHorizontalStrip(genres.length);

  if (genres.length === 0) return null;

  return (
    <section className="nf-shelf-perf my-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          <Clapperboard className="h-5 w-5 text-[var(--accent)]" />
          Popular Genres
        </h2>

        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            disabled={!canScrollLeft}
            aria-label="Scroll genres left"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            disabled={!canScrollRight}
            aria-label="Scroll genres right"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={stripRef}
        onScroll={updateArrowState}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="nf-shelf-track -mx-4 -mt-7 -mb-3 flex cursor-grab select-none gap-3.5 overflow-x-auto pl-4 pr-0.5 pt-10 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing after:block after:w-px after:shrink-0 sm:-mx-6 sm:gap-4 sm:pl-6 sm:pr-2 lg:-mx-8 lg:pl-8 lg:pr-4"
      >
        {genres.map((g, idx) => {
          const idStr = String(g.id);
          const isActive = selectedGenre === idStr;
          const tint = GENRE_TINTS[idx % GENRE_TINTS.length];

          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectGenre(isActive ? "" : idStr)}
              className={`nf-glass nf-card-focus group relative flex h-[116px] w-[198px] shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-4 text-left transition duration-200 ease-out hover:-translate-y-1 focus-visible:outline-none sm:h-[128px] sm:w-[224px] sm:p-5 ${
                isActive
                  ? "border-[var(--accent)] ring-1 ring-[var(--accent)] shadow-[0_14px_28px_-10px_var(--accent-glow)]"
                  : "hover:border-[var(--accent)]/60"
              }`}
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-tr ${tint}`}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="rounded-full bg-[var(--bg-app)]/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] backdrop-blur-md">
                  Genre
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] opacity-0 transition group-hover:text-[var(--accent)] group-hover:opacity-100 group-focus-visible:text-[var(--accent)] group-focus-visible:opacity-100" />
              </div>
              <span className="relative z-10 line-clamp-1 text-lg font-extrabold tracking-tight text-[var(--text-primary)] transition group-hover:text-[var(--accent)] group-focus-visible:text-[var(--accent)] sm:text-xl">
                {g.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface PopularPlatformsRowProps {
  selectedPlatform: string;
  onSelectPlatform: (platformId: string) => void;
}

export function PopularPlatformsRow({
  selectedPlatform,
  onSelectPlatform,
}: PopularPlatformsRowProps) {
  const {
    stripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState,
    onMouseDown,
    onClickCapture,
    scrollByDirection,
  } = useHorizontalStrip(STREAMING_PLATFORMS.length);

  return (
    <section className="nf-shelf-perf my-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          <MonitorPlay className="h-5 w-5 text-[var(--accent)]" />
          Streaming Studios
        </h2>

        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            disabled={!canScrollLeft}
            aria-label="Scroll streaming platforms left"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            disabled={!canScrollRight}
            aria-label="Scroll streaming platforms right"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={stripRef}
        onScroll={updateArrowState}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="nf-shelf-track -mx-4 -mt-7 -mb-3 flex cursor-grab select-none gap-3.5 overflow-x-auto pl-4 pr-0.5 pt-10 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing after:block after:w-px after:shrink-0 sm:-mx-6 sm:gap-4 sm:pl-6 sm:pr-2 lg:-mx-8 lg:pl-8 lg:pr-4"
      >
        {STREAMING_PLATFORMS.map((platform) => {
          const isActive = selectedPlatform === platform.id;
          return (
            <button
              key={platform.id}
              type="button"
              onClick={() => onSelectPlatform(isActive ? "" : platform.id)}
              className={`nf-glass nf-card-focus group relative flex h-[116px] w-[198px] shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-4 text-left transition duration-200 ease-out hover:-translate-y-1 focus-visible:outline-none sm:h-[128px] sm:w-[224px] sm:p-5 ${
                isActive
                  ? "border-[var(--accent)] ring-1 ring-[var(--accent)] shadow-[0_14px_28px_-10px_var(--accent-glow)]"
                  : "hover:border-[var(--accent)]/60"
              }`}
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${platform.tintClass}`}
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="rounded-full bg-[var(--bg-app)]/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] backdrop-blur-md">
                  Studio
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] opacity-0 transition group-hover:text-[var(--accent)] group-hover:opacity-100 group-focus-visible:text-[var(--accent)] group-focus-visible:opacity-100" />
              </div>

              <div className="relative z-10">
                <p className="truncate text-xl font-extrabold tracking-tight text-[var(--text-primary)] transition group-hover:text-[var(--accent)] group-focus-visible:text-[var(--accent)] sm:text-2xl">
                  {platform.label}
                </p>
                <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-muted)]">
                  {platform.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
