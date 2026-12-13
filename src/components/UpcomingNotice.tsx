import Image from "next/image";
import { CalendarClock, Clock, Youtube } from "lucide-react";
import { ShareButton } from "@/components/ShareButton";
import { formatReleaseDate } from "@/lib/media";

interface UpcomingNoticeProps {
  title: string;
  mediaType: "movie" | "tv";
  releaseDate?: string | null;
  todayIso: string;
  backdropUrl?: string | null;
  trailerKey?: string | null;
  sharePath: string;
}

function getDaysUntilRelease(
  releaseDate: string | null | undefined,
  todayIso: string
): number | null {
  if (!releaseDate) return null;
  const target = new Date(`${releaseDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  if (Number.isNaN(target) || Number.isNaN(today)) return null;
  const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : null;
}

export function UpcomingNotice({
  title,
  mediaType,
  releaseDate,
  todayIso,
  backdropUrl,
  trailerKey,
  sharePath,
}: UpcomingNoticeProps) {
  const formattedDate = formatReleaseDate(releaseDate);
  const daysLeft = getDaysUntilRelease(releaseDate, todayIso);

  return (
    <section className="nf-glass relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {backdropUrl && (
        <div className="pointer-events-none absolute inset-0">
          <Image
            src={backdropUrl}
            alt={title}
            fill
            sizes="100vw"
            className="object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg-app)] via-[var(--bg-app)]/85 to-[var(--bg-app)]/65" />
        </div>
      )}

      <div className="relative z-10 flex flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow">
              <CalendarClock className="h-3.5 w-3.5" />
              Upcoming {mediaType === "tv" ? "Series" : "Movie"}
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">
              Release: {formattedDate}
            </span>

            {daysLeft !== null && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">
                <Clock className="h-3 w-3" />
                {daysLeft === 1 ? "Releases tomorrow" : `In ${daysLeft} days`}
              </span>
            )}
          </div>

          <h2 className="text-xl font-extrabold text-[var(--text-primary)] sm:text-2xl">
            Not Yet Released — Details Only
          </h2>

          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
            {title} has not been released yet, so playback is disabled. Once it
            releases{releaseDate ? ` on ${formattedDate}` : ""}, it will move
            out of Upcoming and stream normally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {trailerKey && (
            <a
              href={`https://www.youtube.com/watch?v=${trailerKey}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
            >
              <Youtube className="h-4 w-4" />
              Watch Trailer
            </a>
          )}

          <ShareButton
            label={mediaType === "tv" ? "Share Series" : "Share Movie"}
            mediaTitle={title}
            mediaSubtitle={`Upcoming · ${formattedDate}`}
            sharePath={sharePath}
          />
        </div>
      </div>
    </section>
  );
}
