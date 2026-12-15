"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, Film, History, Search, Tv } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { triggerNavigationLoader } from "@/components/NavigationProgress";

const SCROLL_STOP_DELAY_MS = 900;

/**
 * Floating glass pill bottom dock shown on mobile (< md).
 * Dynamically shrinks smoothly on GPU while scrolling down,
 * then glides back open when scrolling stops or swiping up.
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const typeParam = searchParams.get("type");
  const [compact, setCompact] = useState(false);
  const [activeTypeOverride, setActiveTypeOverride] = useState<string | null>(
    null
  );

  const lastScrollYRef = useRef(0);
  const rafPendingRef = useRef(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync instant client-side tab changes (no SSR round-trip)
  useEffect(() => {
    function handleTypeChanged(event: Event) {
      const next = (event as CustomEvent<string>).detail;
      if (next === "all" || next === "movie" || next === "tv") {
        setActiveTypeOverride(next);
      }
    }
    window.addEventListener("nextflix:type-changed", handleTypeChanged);
    return () =>
      window.removeEventListener("nextflix:type-changed", handleTypeChanged);
  }, []);

  // Reset override whenever route or URL search param changes naturally
  useEffect(() => {
    queueMicrotask(() => setActiveTypeOverride(null));
  }, [pathname, typeParam]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    function processScroll() {
      rafPendingRef.current = false;
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }

      // Near top or intentional upward swipe -> expand smoothly
      if (currentY <= 36 || delta < -10) {
        setCompact(false);
        return;
      }

      // Scrolling down -> compact into mini capsule, expand cleanly once settled
      if (currentY > 56 && delta > 6) {
        setCompact(true);
      }

      idleTimerRef.current = setTimeout(() => {
        setCompact(false);
      }, SCROLL_STOP_DELAY_MS);
    }

    function handleScroll() {
      if (rafPendingRef.current) return;
      rafPendingRef.current = true;
      window.requestAnimationFrame(processScroll);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
    };
  }, []);

  const effectiveType =
    pathname === "/" && activeTypeOverride !== null
      ? activeTypeOverride
      : typeParam;
  const isDiscover =
    pathname === "/" && (!effectiveType || effectiveType === "all");
  const isMovies =
    (pathname === "/" && effectiveType === "movie") ||
    pathname.startsWith("/movie/");
  const isSeries =
    (pathname === "/" && effectiveType === "tv") || pathname.startsWith("/tv/");
  const isHistory = pathname === "/history";

  function openSearch() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("nextflix:open-search"));
    }
  }

  function handleTabClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    tabId: string,
    isCurrentlyActive: boolean
  ) {
    if (
      pathname === "/" &&
      (tabId === "home" || tabId === "movies" || tabId === "series")
    ) {
      e.preventDefault();
      if (isCurrentlyActive) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const nextType =
        tabId === "movies" ? "movie" : tabId === "series" ? "tv" : "all";
      setActiveTypeOverride(nextType);
      window.dispatchEvent(
        new CustomEvent("nextflix:set-type", { detail: nextType })
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (isCurrentlyActive && typeof window !== "undefined") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    triggerNavigationLoader();
  }

  const baseTabs = [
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
  ];

  const tabs = user
    ? [
        ...baseTabs,
        {
          id: "history",
          label: "History",
          href: "/history",
          icon: History,
          active: isHistory,
        },
      ]
    : baseTabs;

  const hasHistory = Boolean(user);

  // Keep focused auth pages clean and free of bottom-dock height pressure on mobile
  if (pathname === "/login" || pathname === "/signup") {
    return null;
  }

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="nf-bottom-nav pointer-events-none fixed inset-x-3 bottom-3 z-40 flex justify-center pb-[env(safe-area-inset-bottom)] transition-[transform,opacity] duration-200 will-change-transform [transform:translateZ(0)] md:hidden"
    >
      <div
        className={`pointer-events-auto w-full border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)]/92 px-1.5 py-1.5 shadow-[0_18px_42px_-10px_rgba(0,0,0,0.68)] backdrop-blur-2xl will-change-transform transition-[max-width,border-radius,transform,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          compact
            ? `${hasHistory ? "max-w-[268px]" : "max-w-[224px]"} translate-y-1.5 scale-[0.9] rounded-full opacity-92`
            : `${hasHistory ? "max-w-[448px]" : "max-w-[380px]"} translate-y-0 scale-100 rounded-[26px] opacity-100`
        }`}
      >
        <div
          className={`grid items-center gap-1 ${
            hasHistory ? "grid-cols-5" : "grid-cols-4"
          }`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const classes = `flex h-[46px] flex-col items-center justify-center px-1 text-[10px] font-semibold transition-colors duration-300 active:scale-95 ${
              compact ? "rounded-full" : "rounded-2xl"
            } ${
              tab.active
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`;

            const inner = (
              <>
                <Icon
                  className={`h-[19px] w-[19px] transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    compact ? "translate-y-[6px] scale-95" : "translate-y-0 scale-100"
                  }`}
                  strokeWidth={tab.active ? 2.4 : 2}
                />
                <span
                  className={`mt-0.5 leading-tight transition-[transform,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    compact
                      ? "pointer-events-none -translate-y-1 scale-90 opacity-0"
                      : "translate-y-0 scale-100 opacity-100"
                  }`}
                >
                  {tab.label}
                </span>
              </>
            );

            if (tab.href === null) {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={openSearch}
                  aria-label={tab.label}
                  className={`${classes} cursor-pointer`}
                >
                  {inner}
                </button>
              );
            }

            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-label={tab.label}
                onClick={(e) => handleTabClick(e, tab.id, tab.active)}
                className={classes}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
