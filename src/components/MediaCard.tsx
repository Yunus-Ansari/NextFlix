import Image from "next/image";
import Link from "next/link";
import { Play, Star, Film, Tv } from "lucide-react";
import { getMediaDisplayInfo, getTmdbImageUrl } from "@/lib/media";
import type { MediaItem } from "@/types/tmdb";

interface MediaCardProps {
  item: MediaItem;
}

export function MediaCard({ item }: MediaCardProps) {
  const { title, year, type } = getMediaDisplayInfo(item);
  const posterUrl = getTmdbImageUrl(item.poster_path, "w500");
  const href = type === "tv" ? `/tv/${item.id}` : `/movie/${item.id}`;
  const rating = item.vote_average ? item.vote_average.toFixed(1) : "NR";

  return (
    <Link
      href={href}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition duration-300 hover:-translate-y-1 hover:border-[var(--accent)] hover:shadow-xl"
    >
      {/* Poster Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-800">
        {posterUrl ? (
          <Image
            src={posterUrl}
            alt={title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-zinc-400">
            {type === "tv" ? (
              <Tv className="h-10 w-10" />
            ) : (
              <Film className="h-10 w-10" />
            )}
            <span className="text-xs font-medium">{title}</span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
          <span className="rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur-md">
            {type === "tv" ? "Series" : "Movie"}
          </span>
          <span className="flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-amber-400 backdrop-blur-md">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {rating}
          </span>
        </div>

        {/* Hover Play Overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition duration-300 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg transition duration-300 group-hover:scale-110">
            <Play className="ml-0.5 h-5 w-5 fill-white" />
          </span>
        </div>
      </div>

      {/* Card Footer */}
      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--accent)]">
          {title}
        </h3>
        <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>{year}</span>
          <span className="text-[11px] opacity-80">TMDB #{item.id}</span>
        </div>
      </div>
    </Link>
  );
}
