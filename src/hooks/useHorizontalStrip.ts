"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Provides mouse-wheel horizontal scrolling, click-and-drag panning, arrow button
 * scrolling, and edge state for horizontal card/pill strips on desktop & mobile.
 */
export function useHorizontalStrip(itemCount: number) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const dragRef = useRef({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const updateArrowState = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const maxScroll = strip.scrollWidth - strip.clientWidth;
    setCanScrollLeft(strip.scrollLeft > 4);
    setCanScrollRight(maxScroll > 4 && strip.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    const rafId = requestAnimationFrame(updateArrowState);

    function handleWheel(e: WheelEvent) {
      if (!strip || strip.scrollWidth <= strip.clientWidth) return;

      // Normalize delta across pixel (0), line (1, e.g. Firefox), and page (2) modes
      const scale =
        e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? strip.clientWidth : 1;
      const dx = e.deltaX * scale;
      const dy = e.deltaY * scale;

      if (Math.abs(dy) >= Math.abs(dx) && dy !== 0) {
        e.preventDefault();
        strip.scrollLeft += dy;
      } else if (dx !== 0) {
        e.preventDefault();
        strip.scrollLeft += dx;
      }
    }

    function handleWindowMouseMove(e: MouseEvent) {
      const drag = dragRef.current;
      if (!strip || !drag.isDown) return;
      const delta = e.pageX - drag.startX;
      if (Math.abs(delta) > 5) {
        drag.didDrag = true;
      }
      if (drag.didDrag) {
        strip.scrollLeft = drag.startScrollLeft - delta;
      }
    }

    function handleWindowMouseUp() {
      dragRef.current.isDown = false;
    }

    strip.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("resize", updateArrowState);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateArrowState);
      resizeObserver.observe(strip);
    }

    return () => {
      cancelAnimationFrame(rafId);
      strip.removeEventListener("wheel", handleWheel);
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      window.removeEventListener("resize", updateArrowState);
      resizeObserver?.disconnect();
    };
  }, [itemCount, updateArrowState]);

  const onMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const strip = stripRef.current;
    if (!strip) return;
    dragRef.current = {
      isDown: true,
      startX: e.pageX,
      startScrollLeft: strip.scrollLeft,
      didDrag: false,
    };
  }, []);

  const onClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.didDrag) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.didDrag = false;
    }
  }, []);

  const scrollByDirection = useCallback((direction: -1 | 1) => {
    const strip = stripRef.current;
    if (!strip) return;
    const distance = Math.max(260, Math.round(strip.clientWidth * 0.72));
    strip.scrollBy({ left: direction * distance, behavior: "smooth" });
  }, []);

  return {
    stripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState,
    onMouseDown,
    onClickCapture,
    scrollByDirection,
  };
}
