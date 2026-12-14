"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

function hasScrollableAncestor(target: EventTarget | null, deltaY: number): boolean {
  let el = target instanceof HTMLElement ? target : null;

  while (el && el !== document.documentElement && el !== document.body) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
      el.scrollHeight > el.clientHeight + 2
    ) {
      const canScrollDown = deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      const canScrollUp = deltaY < 0 && el.scrollTop > 1;
      if (canScrollDown || canScrollUp) {
        return true;
      }
    }
    el = el.parentElement;
  }

  return false;
}

/**
 * Adds silky 60/120fps exponential-damped wheel gliding for stepped desktop
 * mouse wheels while leaving trackpads, touchscreens, modals, horizontal
 * carousels, and prefers-reduced-motion completely native.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId: number | null = null;
    let isAnimating = false;
    let isApplyingScroll = false;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastTs = 0;

    function stopAnimation() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      isAnimating = false;
    }

    function step(ts: number) {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      targetY = Math.min(maxScroll, Math.max(0, targetY));

      // Frame-rate independent exponential smoothing
      const alpha = 1 - Math.exp(-dt * 14);
      currentY += (targetY - currentY) * alpha;

      const done = Math.abs(targetY - currentY) < 0.6;
      const nextY = done ? targetY : currentY;

      isApplyingScroll = true;
      window.scrollTo({ top: nextY, behavior: "instant" });
      isApplyingScroll = false;

      if (done) {
        currentY = targetY;
        stopAnimation();
        return;
      }

      rafId = requestAnimationFrame(step);
    }

    function handleWheel(e: WheelEvent) {
      if (e.defaultPrevented || motionQuery.matches) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (document.documentElement.hasAttribute("data-modal-open")) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      // Only smooth stepped desktop mouse-wheel ticks; preserve native trackpad inertia
      const isSteppedWheel =
        e.deltaMode === 1 ||
        (e.deltaMode === 0 &&
          Math.abs(e.deltaY) >= 48 &&
          Number.isInteger(e.deltaY));
      if (!isSteppedWheel) return;

      const deltaPx = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;

      if (deltaPx === 0 || hasScrollableAncestor(e.target, deltaPx)) return;

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (maxScroll <= 0) return;

      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      const nextTarget = Math.min(maxScroll, Math.max(0, targetY + deltaPx));
      if (nextTarget === targetY && !isAnimating) return;

      e.preventDefault();
      targetY = nextTarget;

      if (!isAnimating) {
        isAnimating = true;
        lastTs = 0;
        rafId = requestAnimationFrame(step);
      }
    }

    function handleExternalScroll() {
      if (isApplyingScroll || !isAnimating) return;
      if (Math.abs(window.scrollY - currentY) > 4) {
        stopAnimation();
      }
    }

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("scroll", handleExternalScroll, { passive: true });

    return () => {
      stopAnimation();
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("scroll", handleExternalScroll);
    };
  }, [pathname]);

  return null;
}
