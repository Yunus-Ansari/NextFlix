"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isTvApp } from "@/lib/tvApp";

type Direction = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type='hidden'])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Single-line text boxes, where Up/Down have no use and can move the focus instead */
function isTextInput(el: HTMLElement | null): boolean {
  return (
    el?.tagName === "INPUT" &&
    !["range", "number", "date", "time"].includes((el as HTMLInputElement).type)
  );
}

function isTypingOrSliderTarget(el: HTMLElement | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    const input = el as HTMLInputElement;
    if (
      tag === "INPUT" &&
      (input.type === "button" ||
        input.type === "submit" ||
        input.type === "reset" ||
        input.type === "checkbox" ||
        input.type === "radio")
    ) {
      return false;
    }
    return true;
  }
  if (el.isContentEditable) return true;
  // Let custom player sliders (Seek timeline & Volume bar) pass through so
  // SpatialNavigation handles Up/Down/Backspace and non-active Volume Left/Right.
  if (
    el.getAttribute("role") === "slider" &&
    !el.closest('[data-nextflix-custom-player="true"]')
  ) {
    return true;
  }
  return false;
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (
    el.hasAttribute("disabled") ||
    el.getAttribute("aria-hidden") === "true"
  ) {
    return false;
  }
  if (el.closest("[inert], [aria-hidden='true']")) return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    // The player frame lets clicks through to the video but still takes focus
    (style.pointerEvents === "none" && !el.hasAttribute("data-player-stage")) ||
    Number(style.opacity) === 0
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width >= 4 && rect.height >= 4;
}

function getActiveScope(): HTMLElement {
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"][aria-modal="true"], [role="dialog"], [role="menu"], [role="listbox"]'
    )
  ).filter(isElementVisible);

  if (dialogs.length > 0) {
    return dialogs[dialogs.length - 1];
  }
  return document.body;
}

function getFocusableCandidates(scope: HTMLElement): HTMLElement[] {
  const raw = Array.from(
    scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  );
  return raw.filter((el) => {
    if (el.tagName === "IFRAME") return false;
    return isElementVisible(el);
  });
}

function pickBestCandidate(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: Direction
): HTMLElement | null {
  const cur = current.getBoundingClientRect();
  const curCx = cur.left + cur.width / 2;
  const curCy = cur.top + cur.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;

    const dx = cx - curCx;
    const dy = cy - curCy;

    if (dir === "ArrowRight" && dx <= 4) continue;
    if (dir === "ArrowLeft" && dx >= -4) continue;
    if (dir === "ArrowDown" && dy <= 4) continue;
    if (dir === "ArrowUp" && dy >= -4) continue;

    const isHorizontal = dir === "ArrowLeft" || dir === "ArrowRight";
    let primaryDist: number;
    let crossDist: number;
    let hasOrthogonalOverlap: boolean;

    if (isHorizontal) {
      primaryDist =
        dir === "ArrowRight"
          ? Math.max(0, r.left - cur.right)
          : Math.max(0, cur.left - r.right);
      if (primaryDist === 0) primaryDist = Math.abs(dx) * 0.5;
      hasOrthogonalOverlap = r.bottom > cur.top + 4 && r.top < cur.bottom - 4;
      crossDist = hasOrthogonalOverlap ? Math.abs(dy) * 0.35 : Math.abs(dy);
    } else {
      primaryDist =
        dir === "ArrowDown"
          ? Math.max(0, r.top - cur.bottom)
          : Math.max(0, cur.top - r.bottom);
      if (primaryDist === 0) primaryDist = Math.abs(dy) * 0.5;
      hasOrthogonalOverlap = r.right > cur.left + 4 && r.left < cur.right - 4;
      crossDist = hasOrthogonalOverlap ? Math.abs(dx) * 0.35 : Math.abs(dx);
    }

    const score = primaryDist + crossDist * (hasOrthogonalOverlap ? 1.2 : 2.6);

    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

/** Smoothly centers a section (or card) vertically below the sticky header, and centers the card horizontally inside any overflow-x shelf without canceling either animation. */
function scrollFocusIntoCenter(el: HTMLElement, inOverlay: boolean) {
  if (inOverlay) {
    try {
      el.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    } catch {
      el.scrollIntoView();
    }
    return;
  }

  // On watch pages, scroll vertically with block: "nearest" so moving between the tall player,
  // toolbar, controls, and info bar doesn't jump the whole page unexpectedly.
  const isWatchPage = window.location.pathname.endsWith("/watch");
  const shelf = el.closest<HTMLElement>(".overflow-x-auto");
  if (shelf && shelf.scrollWidth > shelf.clientWidth) {
    const shelfRect = shelf.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const targetLeft =
      shelf.scrollLeft +
      (elRect.left - shelfRect.left) -
      (shelf.clientWidth - elRect.width) / 2;
    shelf.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }

  if (isWatchPage && !shelf) {
    try {
      el.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    } catch {
      el.scrollIntoView();
    }
    return;
  }

  // 2) Vertical window scroll centering the section below the sticky header
  const header = document.querySelector("header");
  const headerHeight = header ? header.getBoundingClientRect().height : 0;
  const anchor = el.closest("section") ?? el;
  const anchorRect = anchor.getBoundingClientRect();
  const availHeight = Math.max(120, window.innerHeight - headerHeight);

  // If the section is taller than the viewport, align to the focused element instead
  const targetRect =
    anchorRect.height <= availHeight * 0.92
      ? anchorRect
      : el.getBoundingClientRect();

  const targetTop =
    window.scrollY +
    targetRect.top -
    headerHeight -
    Math.max(12, (availHeight - targetRect.height) / 2);

  window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
}

/** Where focus starts on a page: the main action if one is marked, otherwise the first control */
function pickEntryPoint(candidates: HTMLElement[]): HTMLElement | null {
  return (
    candidates.find((el) => el.hasAttribute("data-spatial-default")) ??
    candidates[0] ??
    null
  );
}

function getHeaderFocusTarget(): HTMLElement | null {
  const header = document.querySelector("header");
  if (!header) return null;
  const candidates = getFocusableCandidates(header);
  if (candidates.length === 0) return null;
  // Prefer the active nav button/link (accent pill) or Discover/first visible control
  const activeNav = candidates.find((el) =>
    el.className.toString().includes("bg-[var(--accent)]")
  );
  return activeNav ?? candidates[0] ?? null;
}

function getFullscreenElement(): Element | null {
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

/** Moves from the outer player frame to the controls (or into the embed when it draws its own) */
function focusPlayerControls(stage: HTMLElement) {
  stage.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
  );
}

interface TvBackWindow extends Window {
  /** Called by the Android TV app when Back is pressed. True means the page handled it. */
  __nextflixTvBack?: () => boolean;
}

/**
 * Lightweight global D-pad / arrow-key spatial navigation for Android TV & projector remotes
 * (and laptop testing with arrow keys + Backspace as Back).
 *
 * - Zero impact on touch scrolling or desktop mouse clicks (:focus-visible only).
 * - ArrowUp/ArrowDown moves strictly between main sections (skipping the sticky header) and centers each section.
 * - Backspace (outside text inputs) scrolls back to top and focuses the header.
 * - Automatically scopes inside open dialogs/menus and yields Left/Right to VidRift's custom player skip shortcuts.
 */
export function SpatialNavigation() {
  const pathname = usePathname();

  // On a TV something should always be highlighted, so focus the main action when a page opens
  useEffect(() => {
    if (!isTvApp()) return;
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      const active = document.activeElement;
      const main = document.querySelector("main");
      const target = main?.querySelector<HTMLElement>("[data-spatial-default]");
      const nothingFocused = !active || active === document.body;
      if (
        nothingFocused &&
        target &&
        isElementVisible(target) &&
        getActiveScope() === document.body
      ) {
        target.focus({ preventScroll: true });
      }
      // Keep going for a while: the player swaps its focus stop once the video starts
      if (tries >= 60) clearInterval(id);
    }, 400);
    return () => clearInterval(id);
  }, [pathname]);

  // Android moves the focus to the first link (or the bare iframe) each time the video enters or
  // leaves fullscreen, so put it back on the player
  useEffect(() => {
    if (!isTvApp()) return;
    let timers: ReturnType<typeof setTimeout>[] = [];

    function refocusPlayer() {
      const fullscreen = getFullscreenElement();
      const active = document.activeElement;
      if (fullscreen?.tagName === "IFRAME") {
        (fullscreen as HTMLElement).focus();
        return;
      }
      const stage = document.querySelector<HTMLElement>(
        '[data-player-stage="true"]'
      );
      const onPlayer = Boolean(
        active?.closest('[data-nextflix-custom-player="true"]') ||
          active?.hasAttribute("data-player-stage")
      );
      if (stage && !onPlayer) stage.focus({ preventScroll: true });
    }

    function handleFullscreenChange() {
      timers.forEach(clearTimeout);
      // Android's own focus change can land a little after the event
      timers = [50, 250, 700, 1500].map((ms) => setTimeout(refocusPlayer, ms));
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  // Remote control Back button (Android TV app only)
  useEffect(() => {
    let lastContentFocus: HTMLElement | null = null;

    function rememberContentFocus(e: FocusEvent) {
      const el = e.target;
      if (
        el instanceof HTMLElement &&
        !el.closest('[role="dialog"], [role="menu"], [role="listbox"]')
      ) {
        lastContentFocus = el;
      }
    }

    function handleTvBack(): boolean {
      const active = document.activeElement as HTMLElement | null;

      // 1) Close the open dialog or menu and return to the button that opened it
      if (getActiveScope() !== document.body) {
        (active ?? document.body).dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
        );
        const returnTo = lastContentFocus;
        requestAnimationFrame(() => {
          const lost =
            !document.activeElement || document.activeElement === document.body;
          if (lost && returnTo?.isConnected) {
            returnTo.focus({ preventScroll: true });
          }
        });
        return true;
      }

      // 2) Fullscreen video: let the app leave fullscreen
      if (getFullscreenElement()) return false;

      // 3) Inside the player controls or embed: step out to the player frame
      const stage = document.querySelector<HTMLElement>(
        '[data-player-stage="true"]'
      );
      const inPlayer =
        active?.tagName === "IFRAME" ||
        Boolean(active?.closest('[data-nextflix-custom-player="true"]'));
      if (stage && inPlayer && active !== stage) {
        active?.blur();
        stage.focus({ preventScroll: true });
        return true;
      }

      // 4) Scrolled down on Home: go to the top before leaving the app
      if (window.location.pathname === "/" && window.scrollY > 80) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        getHeaderFocusTarget()?.focus({ preventScroll: true });
        return true;
      }
      return false;
    }

    const tvWindow = window as TvBackWindow;
    tvWindow.__nextflixTvBack = handleTvBack;
    document.addEventListener("focusin", rememberContentFocus);
    return () => {
      delete tvWindow.__nextflixTvBack;
      document.removeEventListener("focusin", rememberContentFocus);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

      const active = document.activeElement as HTMLElement | null;
      const isVerticalKey = e.key === "ArrowUp" || e.key === "ArrowDown";
      if (
        isTypingOrSliderTarget(active) &&
        !(isVerticalKey && isTextInput(active))
      ) {
        return;
      }

      const scope = getActiveScope();
      const inOverlay = scope !== document.body;

      // Backspace acts as TV Back button:
      // 1) inside an open dialog/menu -> close it via Escape
      // 2) inside player controls mode -> exit back to outer Player Frame
      // 3) elsewhere on page -> return to top & focus the header bar
      if (e.key === "Backspace") {
        if (inOverlay) {
          // Close topmost dialog/menu via Escape so existing Escape handlers run cleanly
          e.preventDefault();
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          return;
        }
        const inInnerControl = Boolean(
          active?.closest('[data-nextflix-custom-player="true"]') &&
            !active?.hasAttribute("data-player-stage")
        );
        if (inInnerControl) {
          if (active?.hasAttribute("data-volume-active")) {
            // Let Volume slider's handler exit volume-adjust mode first (keeps focus on Volume bar)
            e.preventDefault();
            return;
          }
          const stageEl = active
            ?.closest('[data-nextflix-custom-player="true"]')
            ?.querySelector<HTMLElement>('[data-player-stage="true"]');
          if (stageEl) {
            e.preventDefault();
            stageEl.focus({ preventScroll: true });
            return;
          }
        }
        const headerTarget = getHeaderFocusTarget();
        if (headerTarget && !active?.closest("header")) {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
          headerTarget.focus({ preventScroll: true });
        }
        return;
      }

      if (
        e.key !== "ArrowUp" &&
        e.key !== "ArrowDown" &&
        e.key !== "ArrowLeft" &&
        e.key !== "ArrowRight"
      ) {
        return;
      }

      // On the watch page, yield ArrowLeft/ArrowRight only when focus is on the Seek timeline
      // (skips ±10s) or an active Volume slider (after pressing Enter on it, adjusts ±5%).
      // All other player buttons & inactive Volume bar navigate normally.
      const onPlayerStage = Boolean(
        active?.hasAttribute("data-player-stage")
      );
      const inCustomPlayer = Boolean(
        active?.closest('[data-nextflix-custom-player="true"]')
      );
      const isSeekSlider =
        inCustomPlayer && active?.getAttribute("aria-label") === "Seek timeline";
      const isActiveVolumeSlider =
        inCustomPlayer && active?.hasAttribute("data-volume-active");
      if (
        !inOverlay &&
        (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
        (isSeekSlider || isActiveVolumeSlider)
      ) {
        return;
      }

      const allCandidates = getFocusableCandidates(scope);
      if (allCandidates.length === 0) return;

      const currentValid =
        active &&
        active !== document.body &&
        scope.contains(active) &&
        isElementVisible(active)
          ? active
          : null;

      let next: HTMLElement | null = null;
      const inHeader = Boolean(!inOverlay && currentValid?.closest("header"));

      if (!currentValid && !inOverlay && getFullscreenElement()) {
        // Only the player is on screen, so never focus the page hidden behind it
        e.preventDefault();
        const stage = document.querySelector<HTMLElement>(
          '[data-player-stage="true"]'
        );
        // Controls that just faded out come back by themselves on this key press
        if (stage && !inCustomPlayer) {
          stage.focus({ preventScroll: true });
          focusPlayerControls(stage);
        }
        return;
      }
      if (!currentValid && inCustomPlayer) {
        e.preventDefault();
        return;
      }

      if (!currentValid) {
        const mainRoot = inOverlay
          ? scope
          : document.querySelector("main") ?? scope;
        const mainCandidates = allCandidates.filter((el) =>
          mainRoot.contains(el)
        );
        next = pickEntryPoint(mainCandidates) ?? allCandidates[0] ?? null;
      } else if (inOverlay) {
        next = pickBestCandidate(currentValid, allCandidates, e.key);
      } else if (inHeader) {
        if (e.key === "ArrowDown") {
          const mainRoot = document.querySelector("main");
          const mainCandidates = mainRoot
            ? allCandidates.filter((el) => mainRoot.contains(el))
            : [];
          next = pickEntryPoint(mainCandidates);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const headerCandidates = allCandidates.filter((el) =>
            el.closest("header")
          );
          next = pickBestCandidate(currentValid, headerCandidates, e.key);
        }
      } else if (!inOverlay && onPlayerStage) {
        if (getFullscreenElement()) {
          // The page around the player is hidden in fullscreen, so arrows open the controls
          e.preventDefault();
          focusPlayerControls(currentValid);
          return;
        }
        // Outer Player Frame mode: DO NOT enter player controls until user presses Enter/OK.
        // Up/Down smoothly skip the player to the toolbar above or Watch Info / Episodes below.
        const stageRect = currentValid.getBoundingClientRect();
        if (e.key === "ArrowDown") {
          const below = allCandidates.filter(
            (el) =>
              el !== currentValid &&
              !el.closest("header, .nf-bottom-nav") &&
              !el.closest('[data-nextflix-custom-player="true"]') &&
              el.getBoundingClientRect().top >= stageRect.bottom - 4
          );
          next = pickBestCandidate(currentValid, below, "ArrowDown");
        } else if (e.key === "ArrowUp") {
          const above = allCandidates.filter(
            (el) =>
              el !== currentValid &&
              !el.closest("header, .nf-bottom-nav") &&
              !el.closest('[data-nextflix-custom-player="true"]') &&
              el.getBoundingClientRect().bottom <= stageRect.top + 8
          );
          next = pickBestCandidate(currentValid, above, "ArrowUp");
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          // Outer Player Frame ignores Left/Right until Enter is pressed (no accidental seek or scroll)
          e.preventDefault();
          return;
        }
      } else if (!inOverlay && inCustomPlayer) {
        // Inside player mode (entered via Enter on Player Frame):
        // ALWAYS prevent default arrow scrolling so the page never jumps up/down while inside the player.
        e.preventDefault();
        const playerRoot = currentValid.closest<HTMLElement>(
          '[data-nextflix-custom-player="true"]'
        );
        const playerControls = playerRoot
          ? getFocusableCandidates(playerRoot).filter(
              (el) => !el.hasAttribute("data-player-stage")
            )
          : [];
        const seekSlider = playerControls.find(
          (el) => el.getAttribute("aria-label") === "Seek timeline"
        );
        const curIsSeek =
          currentValid.getAttribute("aria-label") === "Seek timeline";
        const curIsActiveVolume =
          currentValid.hasAttribute("data-volume-active");

        if (curIsActiveVolume && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          // Stay locked on Volume slider while adjusting volume
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          // Keep Left/Right strictly on the control buttons row (never jump up to the full-width Seek bar)
          const rowButtons = curIsSeek
            ? playerControls
            : playerControls.filter(
                (el) => el.getAttribute("aria-label") !== "Seek timeline"
              );
          next = pickBestCandidate(currentValid, rowButtons, e.key);
        } else if (e.key === "ArrowUp") {
          if (!curIsSeek) {
            next =
              pickBestCandidate(currentValid, playerControls, "ArrowUp") ??
              seekSlider ??
              null;
          }
        } else if (e.key === "ArrowDown") {
          next = pickBestCandidate(currentValid, playerControls, "ArrowDown");
        }
        if (!next) return;
      } else {
        // Inside main / footer sections: never hijack ArrowUp/Down into the sticky header (use Backspace for top/header).
        // Also never wander directly into inner player controls — always enter via the outer Player Frame + Enter.
        const contentCandidates = allCandidates.filter(
          (el) =>
            !el.closest("header") &&
            !el.closest(".nf-bottom-nav") &&
            !(
              el.closest('[data-nextflix-custom-player="true"]') &&
              !el.hasAttribute("data-player-stage")
            )
        );
        const currentSection = currentValid.closest("section");

        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          // On single-row horizontal shelves, jump straight to the adjacent section in 1 press
          // (skipping tab pills / View All buttons inside the shelf). On multi-row grids, move row-by-row.
          const isShelfSection = Boolean(
            currentSection?.querySelector(".overflow-x-auto") &&
              !currentSection.hasAttribute("data-spatial-hero")
          );
          if (currentSection && isShelfSection) {
            const otherSectionCandidates = contentCandidates.filter(
              (el) => el.closest("section") !== currentSection
            );
            next = pickBestCandidate(
              currentValid,
              otherSectionCandidates,
              e.key
            );
          }
          if (!next) {
            next = pickBestCandidate(currentValid, contentCandidates, e.key);
          }
        } else {
          // Left/Right: prefer staying within the same section/shelf first
          const sameSectionCandidates = currentSection
            ? contentCandidates.filter(
                (el) => el.closest("section") === currentSection
              )
            : contentCandidates;
          next =
            pickBestCandidate(currentValid, sameSectionCandidates, e.key) ??
            pickBestCandidate(currentValid, contentCandidates, e.key);
        }
      }

      // Up from the top of the page opens the header, since a remote has no Backspace key
      if (
        !next &&
        e.key === "ArrowUp" &&
        !inOverlay &&
        !inHeader &&
        !getFullscreenElement()
      ) {
        const headerTarget = getHeaderFocusTarget();
        if (headerTarget) {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
          headerTarget.focus({ preventScroll: true });
        }
        return;
      }

      if (!next) return;

      e.preventDefault();
      next.focus({ preventScroll: true });
      scrollFocusIntoCenter(next, inOverlay);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return null;
}
