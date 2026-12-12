import { History, PlayCircle, Sparkles } from "lucide-react";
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
    <main className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <div className="nf-glass grid w-full overflow-hidden rounded-[28px] lg:grid-cols-[1.05fr_1fr]">
        {/* Left Editorial Cinema Panel */}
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

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <div className="mb-7 flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="mb-4 lg:hidden">
              <NextFlixLogo />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </main>
  );
}
