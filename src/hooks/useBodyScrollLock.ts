"use client";

import { useEffect } from "react";

let activeLockCount = 0;
let savedHtmlOverflow = "";
let savedBodyOverflow = "";
let savedHtmlOverscroll = "";
let savedBodyOverscroll = "";
let savedBodyPaddingRight = "";

function lockScroll() {
  if (typeof document === "undefined") return;

  if (activeLockCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    savedHtmlOverflow = html.style.overflow;
    savedBodyOverflow = body.style.overflow;
    savedHtmlOverscroll = html.style.overscrollBehavior;
    savedBodyOverscroll = body.style.overscrollBehavior;
    savedBodyPaddingRight = body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - html.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(
        window.getComputedStyle(body).paddingRight || "0"
      );
      body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";
    html.setAttribute("data-modal-open", "true");
  }

  activeLockCount += 1;
}

function unlockScroll() {
  if (typeof document === "undefined" || activeLockCount === 0) return;

  activeLockCount -= 1;
  if (activeLockCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    html.style.overflow = savedHtmlOverflow;
    body.style.overflow = savedBodyOverflow;
    html.style.overscrollBehavior = savedHtmlOverscroll;
    body.style.overscrollBehavior = savedBodyOverscroll;
    body.style.paddingRight = savedBodyPaddingRight;
    html.removeAttribute("data-modal-open");
  }
}

/**
 * Prevents the background page (html + body) from scrolling while any modal,
 * popup, or slide-over drawer is open. Reference-counted for nested modals.
 */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [locked]);
}
