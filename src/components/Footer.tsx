import Link from "next/link";
import { Heart } from "lucide-react";
import { NextFlixLogo } from "@/components/NextFlixLogo";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm sm:flex-row sm:px-6 lg:px-8">
        <Link href="/" className="transition hover:opacity-90">
          <NextFlixLogo size="sm" />
        </Link>

        <p className="flex items-center gap-1.5 text-center text-sm font-medium text-[var(--text-primary)]">
          <span>Made with</span>
          <Heart
            className="h-4 w-4 fill-[var(--accent)] text-[var(--accent)]"
            aria-label="Love"
          />
          <span>by Yunus</span>
        </p>

        <div className="flex items-center gap-4 text-xs font-medium text-[var(--text-muted)]">
          <Link href="/" className="transition hover:text-[var(--text-primary)]">
            Discover
          </Link>
          <Link
            href="/?type=movie"
            className="transition hover:text-[var(--text-primary)]"
          >
            Movies
          </Link>
          <Link
            href="/?type=tv"
            className="transition hover:text-[var(--text-primary)]"
          >
            Series
          </Link>
        </div>
      </div>
    </footer>
  );
}
