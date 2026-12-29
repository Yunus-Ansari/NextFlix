import { ImageWithFallback } from "@/components/ImageWithFallback";
import { Sparkles, User } from "lucide-react";
import { MediaCarouselRow } from "@/components/MediaCarouselRow";
import { getTmdbImageUrl, getTodayIsoDate } from "@/lib/media";
import type { CastMember, MediaItem } from "@/types/tmdb";

interface MediaExtrasProps {
  cast?: CastMember[];
  recommendations?: MediaItem[];
  mediaType: "movie" | "tv";
  /** Watch pages hide cast and display only the More Like This carousel */
  showCast?: boolean;
}

export function MediaExtras({
  cast = [],
  recommendations = [],
  mediaType,
  showCast = true,
}: MediaExtrasProps) {
  const topCast = showCast ? cast.slice(0, 10) : [];
  const todayIso = getTodayIsoDate();
  const topRecommendations = recommendations
    .filter((item) => item.poster_path)
    .slice(0, 14)
    .map((item) => ({
      ...item,
      media_type: item.media_type ?? mediaType,
    }));

  if (topCast.length === 0 && topRecommendations.length === 0) {
    return null;
  }

  return (
    <div className="space-y-10">
      {/* Top Cast (Details Page only — single section focus stop for TV/D-pad navigation) */}
      {topCast.length > 0 && (
        <section
          tabIndex={0}
          aria-label="Top Cast"
          className="nf-focus-ring -m-3 rounded-2xl p-3 transition"
        >
          <h2 className="mb-4 text-xl font-bold text-[var(--text-primary)]">
            Top Cast
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {topCast.map((person) => {
              const photoUrl = getTmdbImageUrl(person.profile_path, "w185");
              return (
                <div
                  key={person.id}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-zinc-800">
                    <ImageWithFallback
                      src={photoUrl}
                      alt={person.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                      fallback={
                        <div className="flex h-full w-full items-center justify-center text-zinc-500">
                          <User className="h-5 w-5" />
                        </div>
                      }
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {person.name}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {person.character || "Cast"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Horizontal More Like This Carousel */}
      {topRecommendations.length > 0 && (
        <MediaCarouselRow
          title="More Like This"
          icon={<Sparkles className="h-5 w-5 text-[var(--accent)]" />}
          items={topRecommendations}
          todayIso={todayIso}
          keyPrefix={`more-${mediaType}`}
        />
      )}
    </div>
  );
}
