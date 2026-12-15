import Link from "next/link";
import { ArrowLeft, History, PlayCircle, Sparkles } from "lucide-react";
import { NextFlixLogo } from "@/components/NextFlixLogo";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: History,
    title: "Automatic Watch History",
    description: "Every movie and episode you watch stays saved in one place.",
  },
  {
    icon: PlayCircle,
    title: "Resume Exact Episodes",
    description: "Pick up any series at the exact season and episode you left off.",
  },
  {
    icon: Sparkles,
    title: "Personal Cinema Profile",
    description: "Customize your avatar, track watch stats, and pick your theme.",
  },
];

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip">
      {/* Subtle ambient glow (clipped horizontally, never adds scroll height) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_70%)] opacity-80 lg:hidden"
      />

      {/* Minimal mobile header: Back + Brand (avoids redundant navbar Sign In button) */}
      <header className="relative flex h-14 shrink-0 items-center justify-center px-4 md:hidden">
        <Link
          href="/"
          aria-label="Back to browse"
          className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] backdrop-blur-md transition active:scale-95 hover:border-[var(--accent)]"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <Link href="/" className="transition hover:opacity-90">
          <NextFlixLogo size="sm" />
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:px-6 md:py-10">
        <div className="w-full max-w-[400px] lg:nf-glass lg:grid lg:max-w-none lg:grid-cols-[1.05fr_1fr] lg:overflow-hidden lg:rounded-[28px]">
          {/* Left Editorial Cinema Panel (desktop) */}
          <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--border-subtle)] bg-gradient-to-br from-[var(--accent-soft)] via-transparent to-transparent p-10 lg:flex">
            <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-[var(--accent-soft)] blur-3xl" />

            <div className="relative z-10">
              <NextFlixLogo />
              <h2 className="mt-8 text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)]">
                Your personal cinema, synced everywhere.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                Stream movies and series effortlessly with your watch progress and
                profile always ready.
              </p>
            </div>

            <div className="relative z-10 mt-10 space-y-3.5">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5 backdrop-blur-md"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form Panel: clean & frameless on mobile, centered card inside glass split on desktop */}
          <div className="flex flex-col justify-center py-2 md:rounded-[28px] md:border md:border-[var(--border-subtle)] md:bg-[var(--bg-surface)] md:p-8 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-10">
            <div className="mb-6 flex flex-col items-center text-center lg:mb-7 lg:items-start lg:text-left">
              <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 max-w-[300px] text-sm leading-snug text-[var(--text-muted)] lg:max-w-none">
                {subtitle}
              </p>
            </div>

            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
