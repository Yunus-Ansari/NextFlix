import Link from "next/link";
import { withReturnUrl } from "@/lib/returnUrl";
import { ArrowRight, Film, LogIn, Play, Tv, UserPlus } from "lucide-react";

interface SignedOutCardProps {
  icon: "history" | "profile";
  title: string;
  description: string;
}

const PREVIEW_CARDS = [
  { label: "Movie", title: "Inception", sub: "Watched recently", type: "movie" },
  { label: "S2 · E4", title: "Severance", sub: "Continue Series", type: "tv" },
  { label: "S1 · E8", title: "The Bear", sub: "Resume Episode", type: "tv" },
];

export function SignedOutCard({
  icon,
  title,
  description,
}: SignedOutCardProps) {
  const returnUrl = icon === "history" ? "/history" : "/profile";

  return (
    <main className="mx-auto flex min-h-[calc(100vh-140px)] max-w-4xl items-center justify-center px-4 py-10 sm:px-6">
      <div className="nf-glass relative w-full overflow-hidden rounded-[28px] p-6 sm:p-10">
        {/* Soft ambient glow */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full bg-[var(--accent-soft)] blur-3xl" />

        {/* Stylized blurred preview strip showing what unlocked state looks like */}
        <div
          aria-hidden="true"
          className="relative mb-8 grid grid-cols-1 gap-3 opacity-55 blur-[1px] sm:grid-cols-3"
        >
          {PREVIEW_CARDS.map((card) => (
            <div
              key={card.title}
              className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-3"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                {card.type === "tv" ? (
                  <Tv className="h-5 w-5" />
                ) : (
                  <Film className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-text)]">
                  {card.label}
                </span>
                <p className="mt-0.5 truncate text-sm font-bold text-[var(--text-primary)]">
                  {card.title}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {card.sub}
                </p>
              </div>
              <Play className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            </div>
          ))}
        </div>

        {/* Centered Call-to-Action */}
        <div className="relative z-10 mx-auto max-w-lg text-center">
          <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/25">
            {icon === "history" ? (
              <Play className="h-6 w-6 fill-current" />
            ) : (
              <UserPlus className="h-6 w-6" />
            )}
          </span>

          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            {description}
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={withReturnUrl("/login", returnUrl)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_28px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98] sm:w-auto"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </Link>
            <Link
              href={withReturnUrl("/signup", returnUrl)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-[0.98] sm:w-auto"
            >
              <UserPlus className="h-4 w-4 text-[var(--accent)]" />
              Create Account
            </Link>
          </div>

          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            Continue browsing as guest
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </main>
  );
}
