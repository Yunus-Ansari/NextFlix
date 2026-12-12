"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Displays a YouTube-style top progress bar and subtle loading pill
 * whenever the user clicks a link or triggers route navigation.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isNavigating, setIsNavigating] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentUrlKey = `${pathname}?${searchParams.toString()}`;
  const prevUrlKeyRef = useRef(currentUrlKey);

  // Stop the loader as soon as the route finishes changing
  useEffect(() => {
    if (prevUrlKeyRef.current !== currentUrlKey) {
      prevUrlKeyRef.current = currentUrlKey;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      queueMicrotask(() => setIsNavigating(false));
    }
  }, [currentUrlKey]);

  // Listen for clicks on internal links and custom "nextflix:nav-start" events
  useEffect(() => {
    function startNavigation() {
      setIsNavigating(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      // Safety fallback in case navigation is aborted or stays on the same route
      timeoutRef.current = setTimeout(() => {
        setIsNavigating(false);
      }, 10000);
    }

    function handleClick(e: MouseEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const destKey = `${dest.pathname}${dest.search}`;
        const hereKey = `${window.location.pathname}${window.location.search}`;
        if (destKey === hereKey) return;
        startNavigation();
      } catch {
        // Ignore invalid URLs
      }
    }

    function handleCustomNavStart() {
      startNavigation();
    }

    document.addEventListener("click", handleClick, true);
    window.addEventListener("nextflix:nav-start", handleCustomNavStart);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("nextflix:nav-start", handleCustomNavStart);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!isNavigating) return null;

  return (
    <>
      {/* Sleek Top Indeterminate Progress Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-transparent">
        <div className="h-full w-1/2 animate-[loadingBar_1s_ease-in-out_infinite] rounded-r-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent)]" />
      </div>

      {/* Subtle Bottom-Right Loading Pill */}
      <div className="pointer-events-none fixed right-4 bottom-5 z-[100] flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-2xl backdrop-blur-md">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
        <span>Loading...</span>
      </div>
    </>
  );
}

/** Helper for programmatic router.push calls (e.g. SearchModal, Navbar) */
export function triggerNavigationLoader() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nextflix:nav-start"));
  }
}
