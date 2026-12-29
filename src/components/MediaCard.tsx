import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import { CalendarClock, Play, Star, Film, Tv } from "lucide-react";
import {
  formatReleaseDate,
  getMediaDisplayInfo,
  getTmdbImageUrl,
  isMediaUnreleased,
} from "@/lib/media";
import type { MediaItem } from "@/types/tmdb";

interface MediaCardProps {
  item: MediaItem;
  todayIso?: string;
  /** Rendered width of the card; defaults to the browse grid's columns */
  sizes?: string;
}

const GRID_SIZES =
  "(max-width: 639px) 50vw, (max-width: 767px) 33vw, (max-width: 1023px) 25vw, 230px";

export function MediaCard({
  item,
  todayIso,
  sizes = GRID_SIZES,
}: MediaCardProps) {
  const { title, year, rawDate, type } = getMediaDisplayInfo(item);
  const unreleased = isMediaUnreleased(item, todayIso);
  const posterUrl = getTmdbImageUrl(item.poster_path, "w500");
  const href = type === "tv" ? `/tv/${item.id}` : `/movie/${item.id}`;
  const rating = item.vote_average ? item.vote_average.toFixed(1) : "NR";

  return (
    <Link
      href={href}
      draggable={false}
      className="nf-glass nf-card-focus group relative flex flex-col overflow-hidden rounded-2xl transition duration-200 ease-out hover:-translate-y-1.5 hover:border-[var(--accent)]/60 hover:shadow-[0_18px_38px_-12px_var(--accent-glow)] focus-visible:outline-none"
    >
      {/* Poster Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-800">
        <ImageWithFallback
          src={posterUrl}
          alt={title}
          fill
          draggable={false}
          sizes={sizes}
          className="object-cover transition duration-500 group-hover:scale-105"
          fallback={
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-zinc-400">
              {type === "tv" ? (
                <Tv className="h-10 w-10" />
              ) : (
                <Film className="h-10 w-10" />
              )}
              <span className="text-xs font-medium">{title}</span>
            </div>
          }
        />

        {/* Top Badges — inset 12px from edges so pills never touch rounded card border */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="rounded-lg bg-black/75 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-md">
            {type === "tv" ? "Series" : "Movie"}
          </span>
          {rating !== "NR" && (
            <span className="flex items-center gap-1 rounded-lg bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-amber-400 backdrop-blur-md">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {rating}
            </span>
          )}
        </div>

        {/* Subtle bottom scrim + Upcoming Badge */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent ${
            unreleased ? "h-16 from-black/80 via-black/30" : "h-12 from-black/45"
          }`}
        />
        {unreleased && (
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
            Upcoming
          </span>
        )}

        {/* Hover Action Overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-3 opacity-0 transition duration-300 group-hover:opacity-100">
          {unreleased ? (
            <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-black/80 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md">
              <CalendarClock className="h-3.5 w-3.5 text-[var(--accent)]" />
              Details Only
            </span>
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg transition duration-300 group-hover:scale-110">
              <Play className="ml-0.5 h-5 w-5 fill-white" />
            </span>
          )}
        </div>
      </div>

      {/* Card Footer */}
      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--accent)]">
          {title}
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {unreleased ? formatReleaseDate(rawDate) : year}
        </p>
      </div>
    </Link>
  );
}
