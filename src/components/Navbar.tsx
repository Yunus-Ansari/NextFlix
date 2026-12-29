"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Film, History, LogIn, Palette, Search, Tv, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { triggerNavigationLoader } from "@/components/NavigationProgress";
import { NextFlixLogo } from "@/components/NextFlixLogo";
import { SearchModal } from "@/components/SearchModal";
import { ThemePicker } from "@/components/ThemePicker";
import { THEME_OPTIONS, useTheme } from "@/components/ThemeProvider";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { withReturnUrl } from "@/lib/returnUrl";

interface NavbarProps {
  activeType?: "all" | "movie" | "tv";
  onTypeSelect?: (type: "all" | "movie" | "tv") => void;
  /** Hide header search button when the page already renders its own search bar */
  showSearchButton?: boolean;
  /** Optional callback if user clicks "See all results" inside the Search Modal on Home */
  onApplySearchToPage?: (query: string, type: "all" | "movie" | "tv") => void;
  /** Controlled modal open state when triggered from BrowseClient */
  externalSearchOpen?: boolean;
  onExternalSearchOpenChange?: (open: boolean) => void;
  /** Hide top navbar on mobile (< md) for focused Watch pages */
  hideOnMobile?: boolean;
}

export function Navbar({
  activeType,
  onTypeSelect,
  showSearchButton = true,
  onApplySearchToPage,
  externalSearchOpen,
  onExternalSearchOpenChange,
  hideOnMobile = false,
}: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const currentTheme =
    THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0];

  const [internalOpen, setInternalOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [mobileThemeOpen, setMobileThemeOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const isSearchOpen =
    externalSearchOpen !== undefined ? externalSearchOpen : internalOpen;

  const setSearchOpenRef = useRef((open: boolean) => {
    setInternalOpen(open);
  });

  useEffect(() => {
    setSearchOpenRef.current = (open: boolean) => {
      if (onExternalSearchOpenChange) {
        onExternalSearchOpenChange(open);
      } else {
        setInternalOpen(open);
      }
    };
  }, [onExternalSearchOpenChange]);

  // Global keyboard shortcuts (Ctrl+K, Cmd+K, or "/" outside inputs) + bottom-nav search trigger
  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpenRef.current(true);
        return;
      }

      if (e.key === "/" && !isTypingField) {
        e.preventDefault();
        setSearchOpenRef.current(true);
      }
    }

    function handleOpenSearchEvent() {
      setSearchOpenRef.current(true);
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    window.addEventListener("nextflix:open-search", handleOpenSearchEvent);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
      window.removeEventListener("nextflix:open-search", handleOpenSearchEvent);
    };
  }, []);

  // Lock background scroll & close mobile theme sheet with Escape
  useBodyScrollLock(mobileThemeOpen);

  useEffect(() => {
    if (!mobileThemeOpen) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileThemeOpen(false);
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [mobileThemeOpen]);

  // Close desktop theme popover on outside click
  useEffect(() => {
    if (!themeMenuOpen) return;
    function handleOutsideClick(e: MouseEvent | TouchEvent) {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(e.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setThemeMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick, {
      passive: true,
    });
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [themeMenuOpen]);

  function handleTypeNav(type: "all" | "movie" | "tv") {
    if (onTypeSelect) {
      onTypeSelect(type);
      return;
    }
    triggerNavigationLoader();
    router.push(type === "all" ? "/" : `/?type=${type}`);
  }

  const isHomeRoute = pathname === "/";

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-nav)] backdrop-blur-xl ${
          hideOnMobile ? "hidden md:block" : ""
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link
            href="/"
            onClick={() => onTypeSelect?.("all")}
            className="nf-focus-ring -mx-2 flex min-h-11 shrink-0 items-center rounded-xl px-2 transition hover:opacity-90"
          >
            <NextFlixLogo />
          </Link>

          {/* Desktop Navigation Pills */}
          <nav className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 md:flex">
            <button
              type="button"
              onClick={() => handleTypeNav("all")}
              className={`flex h-11 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-semibold transition ${
                isHomeRoute && (activeType === "all" || !activeType)
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Discover
            </button>
            <button
              type="button"
              onClick={() => handleTypeNav("movie")}
              className={`flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                activeType === "movie"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Film className="h-3.5 w-3.5 shrink-0" />
              Movies
            </button>
            <button
              type="button"
              onClick={() => handleTypeNav("tv")}
              className={`flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                activeType === "tv"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Tv className="h-3.5 w-3.5 shrink-0" />
              Series
            </button>
            <Link
              href="/history"
              className={`flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                pathname === "/history"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              History
            </Link>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Desktop Theme Picker */}
            <div className="relative hidden md:block" ref={themeMenuRef}>
              <button
                type="button"
                onClick={() => setThemeMenuOpen((prev) => !prev)}
                aria-label="Change theme"
                title="Change theme"
                className="flex h-11 w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] lg:w-auto lg:px-4"
              >
                <Palette className="h-4 w-4 text-[var(--accent)]" />
                <span className="hidden lg:inline">Theme</span>
              </button>

              {themeMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Choose theme"
                  className="absolute right-0 mt-2 max-h-[calc(100dvh-6rem)] w-[22rem] overflow-y-auto overscroll-contain rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-3.5 shadow-2xl"
                >
                  <ThemePicker onSelect={() => setThemeMenuOpen(false)} />
                </div>
              )}
            </div>

            {/* Desktop Header Search Button (mobile already has Search in MobileBottomNav) */}
            {showSearchButton && (
              <button
                type="button"
                onClick={() => setSearchOpenRef.current(true)}
                aria-label="Open search modal"
                className="hidden cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] md:flex md:h-11 md:w-11 md:px-0 lg:w-56 lg:justify-between lg:px-4"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span className="hidden truncate lg:inline">
                    Search titles...
                  </span>
                </span>
                <kbd className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] lg:inline-block">
                  Ctrl K
                </kbd>
              </button>
            )}

            {/* Mobile 2-Tap Header: Direct Theme Trigger + Profile/Sign-In (replaces heavy Side Menu) */}
            <button
              type="button"
              onClick={() => setMobileThemeOpen(true)}
              aria-label="Change theme"
              className="flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 transition active:scale-95 hover:border-[var(--accent)] md:hidden"
            >
              <Palette className="h-4 w-4 text-[var(--accent)]" />
              <span className="flex items-center -space-x-1">
                <span
                  className="h-3 w-3 rounded-full border border-white/25"
                  style={{ backgroundColor: currentTheme.bgPreview }}
                />
                <span
                  className="h-3 w-3 rounded-full border border-white/25"
                  style={{ backgroundColor: currentTheme.swatch }}
                />
              </span>
            </button>

            {/* Auth / Profile Pill (Shared responsive: clean avatar or Sign In) */}
            {authLoading ? (
              // Same size as the Sign In button, so the header doesn't shift when it arrives
              <span
                aria-hidden="true"
                className="flex h-11 animate-pulse items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-3.5 text-xs font-bold md:px-4"
              >
                <span className="h-3.5 w-3.5" />
                <span className="invisible">Sign In</span>
              </span>
            ) : user ? (
                <Link
                  href="/profile"
                  title={user.name}
                  onClick={() => triggerNavigationLoader()}
                  className={`flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border px-2 text-xs font-semibold transition active:scale-95 lg:px-3 ${
                    pathname === "/profile"
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                  }`}
                >
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white md:h-6 md:w-6"
                    style={{ backgroundColor: user.avatarColor }}
                  >
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[72px] truncate md:hidden lg:inline lg:max-w-[90px]">
                    {user.name.split(" ")[0]}
                  </span>
                </Link>
              ) : (
                <Link
                  href={withReturnUrl("/login", pathname)}
                  onClick={() => triggerNavigationLoader()}
                  className="flex h-11 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-xs font-bold text-white shadow-[0_6px_20px_-6px_var(--accent-glow)] transition active:scale-95 hover:bg-[var(--accent-hover)] md:px-4"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </Link>
              )}
          </div>
        </div>
      </header>

      {/* Lazy Mobile Theme Bottom Sheet (only mounted when open — zero off-screen GPU cost) */}
      {mobileThemeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose theme"
          onClick={() => setMobileThemeOpen(false)}
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-xs md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[28px] border-t border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-subtle)]" />

            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Appearance
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileThemeOpen(false)}
                aria-label="Close theme picker"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto overscroll-contain pr-0.5">
              <ThemePicker onSelect={() => setMobileThemeOpen(false)} />
            </div>
          </div>
        </div>
      )}

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setSearchOpenRef.current(false)}
        onApplyToPage={onApplySearchToPage}
      />
    </>
  );
}
