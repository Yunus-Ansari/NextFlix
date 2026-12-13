"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, Film, History, Search, Tv } from "lucide-react";
import { triggerNavigationLoader } from "@/components/NavigationProgress";

/**
 * Floating glass pill bottom dock shown on mobile (< md),
 * styled like modern streaming apps for thumb-friendly navigation.
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");

  const isDiscover = pathname === "/" && (!typeParam || typeParam === "all");
  const isMovies =
    (pathname === "/" && typeParam === "movie") ||
    pathname.startsWith("/movie/");
  const isSeries =
    (pathname === "/" && typeParam === "tv") || pathname.startsWith("/tv/");
  const isHistory = pathname === "/history";

  function openSearch() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("nextflix:open-search"));
    }
  }

  function handleTabClick(isCurrentlyActive: boolean) {
    if (isCurrentlyActive && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    triggerNavigationLoader();
  }

  const tabs = [
    {
      id: "home",
      label: "Home",
      href: "/",
      icon: Compass,
      active: isDiscover,
    },
    {
      id: "movies",
      label: "Movies",
      href: "/?type=movie",
      icon: Film,
      active: isMovies,
    },
    {
      id: "series",
      label: "Series",
      href: "/?type=tv",
      icon: Tv,
      active: isSeries,
    },
    {
      id: "search",
      label: "Search",
      href: null,
      icon: Search,
      active: false,
    },
    {
      id: "history",
      label: "History",
      href: "/history",
      icon: History,
      active: isHistory,
    },
  ] as const;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/92 px-1.5 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-[0_18px_42px_-10px_rgba(0,0,0,0.68)] backdrop-blur-2xl will-change-transform [transform:translateZ(0)] md:hidden"
    >
      <div className="grid grid-cols-5 items-center gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const classes = `flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition active:scale-95 ${
            tab.active
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`;

          if (tab.href === null) {
            return (
              <button
                key={tab.id}
                type="button"
                onClick={openSearch}
                className={`${classes} cursor-pointer`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={2} />
                <span>{tab.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={tab.id}
              href={tab.href}
              onClick={() => handleTabClick(tab.active)}
              className={classes}
            >
              <Icon
                className="h-[19px] w-[19px]"
                strokeWidth={tab.active ? 2.4 : 2}
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
