import Image from "next/image";
import { User } from "lucide-react";
import { getTmdbImageUrl } from "@/lib/media";
import { MediaCard } from "@/components/MediaCard";
import type { CastMember, MediaItem } from "@/types/tmdb";

interface MediaExtrasProps {
  cast?: CastMember[];
  recommendations?: MediaItem[];
  mediaType: "movie" | "tv";
}

export function MediaExtras({
  cast = [],
  recommendations = [],
  mediaType,
}: MediaExtrasProps) {
  const topCast = cast.slice(0, 10);
  const topRecommendations = recommendations
    .filter((item) => item.poster_path)
    .slice(0, 10)
    .map((item) => ({
      ...item,
      media_type: item.media_type ?? mediaType,
    }));

  return (
    <div className="space-y-12">
      {/* Top Cast */}
      {topCast.length > 0 && (
        <section>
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
                    {photoUrl ? (
                      <Image
                        src={photoUrl}
                        alt={person.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-500">
                        <User className="h-5 w-5" />
                      </div>
                    )}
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

      {/* Recommendations */}
      {topRecommendations.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-bold text-[var(--text-primary)]">
            More Like This
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {topRecommendations.map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
