"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Compass,
  Film,
  Heart,
  History,
  LogIn,
  LogOut,
  Menu,
  Palette,
  Search,
  Tv,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { NextFlixLogo } from "@/components/NextFlixLogo";
import { triggerNavigationLoader } from "@/components/NavigationProgress";
import { SearchModal } from "@/components/SearchModal";
import { THEME_OPTIONS, useTheme } from "@/components/ThemeProvider";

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
}

export function Navbar({
  activeType,
  onTypeSelect,
  showSearchButton = true,
  onApplySearchToPage,
  externalSearchOpen,
  onExternalSearchOpenChange,
}: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { user, loading: authLoading, logout } = useAuth();

  const [internalOpen, setInternalOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  // Global keyboard shortcuts (Ctrl+K, Cmd+K, or "/" outside inputs)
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

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Lock body scroll and support Escape key when mobile side modal is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", handleEsc);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [mobileMenuOpen]);

  // Close desktop theme menu when clicking outside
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
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [themeMenuOpen]);

  function handleTypeNav(type: "all" | "movie" | "tv") {
    setMobileMenuOpen(false);
    if (onTypeSelect) {
      onTypeSelect(type);
      return;
    }
    triggerNavigationLoader();
    router.push(type === "all" ? "/" : `/?type=${type}`);
  }

  async function handleLogout() {
    setMobileMenuOpen(false);
    await logout();
    triggerNavigationLoader();
    router.push("/");
    router.refresh();
  }

  const navItems: Array<{
    id: "all" | "movie" | "tv";
    label: string;
    subtitle: string;
    icon: typeof Compass;
  }> = [
    {
      id: "all",
      label: "Discover",
      subtitle: "Trending movies & series",
      icon: Compass,
    },
    {
      id: "movie",
      label: "Movies",
      subtitle: "Explore cinema & films",
      icon: Film,
    },
    {
      id: "tv",
      label: "TV Series",
      subtitle: "Shows, seasons & episodes",
      icon: Tv,
    },
  ];

  const isHomeRoute = pathname === "/";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-nav)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link
            href="/"
            onClick={() => {
              setMobileMenuOpen(false);
              onTypeSelect?.("all");
            }}
            className="shrink-0 transition hover:opacity-90"
          >
            <NextFlixLogo />
          </Link>

          {/* Desktop Navigation Pills */}
          <nav className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 md:flex">
            <button
              type="button"
              onClick={() => handleTypeNav("all")}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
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
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                activeType === "movie"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Movies
            </button>
            <button
              type="button"
              onClick={() => handleTypeNav("tv")}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                activeType === "tv"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              Series
            </button>
            <Link
              href="/history"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                pathname === "/history"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <History className="h-3.5 w-3.5" />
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
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                <Palette className="h-4 w-4 text-[var(--accent)]" />
                <span>Theme</span>
              </button>

              {themeMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-1.5 shadow-2xl">
                  <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    App Theme
                  </p>
                  {THEME_OPTIONS.map((option) => {
                    const isSelected = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setTheme(option.id);
                          setThemeMenuOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                          isSelected
                            ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/20"
                            style={{ backgroundColor: option.swatch }}
                          />
                          {option.label}
                        </span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Header Search Button (only shown when page doesn't have a search bar) */}
            {showSearchButton && (
              <button
                type="button"
                onClick={() => setSearchOpenRef.current(true)}
                aria-label="Open search modal"
                className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] md:min-h-[38px] md:w-52 lg:w-60"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span className="font-medium text-[var(--text-primary)] md:hidden">
                    Search
                  </span>
                  <span className="hidden truncate md:inline">
                    Search titles...
                  </span>
                </span>
                <kbd className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] lg:inline-block">
                  Ctrl K
                </kbd>
              </button>
            )}

            {/* Desktop Auth / Profile Button */}
            {!authLoading && (
              <div className="hidden items-center gap-2 md:flex">
                {user ? (
                  <Link
                    href="/profile"
                    className={`flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                      pathname === "/profile"
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: user.avatarColor }}
                    >
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="max-w-[90px] truncate">{user.name}</span>
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_20px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign In
                  </Link>
                )}
              </div>
            )}

            {/* Mobile Side Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] transition active:scale-95 hover:border-[var(--accent)] md:hidden"
            >
              <Menu className="h-5 w-5 text-[var(--accent)]" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Smooth Animated Mobile Slide-Over Side Modal */}
      <div
        className={`fixed inset-0 z-50 flex justify-end transition-all duration-300 ease-out md:hidden ${
          mobileMenuOpen
            ? "visible bg-black/65 opacity-100 backdrop-blur-sm"
            : "pointer-events-none invisible bg-black/0 opacity-0"
        }`}
        onClick={() => setMobileMenuOpen(false)}
        role="dialog"
        aria-modal="true"
        aria-hidden={!mobileMenuOpen}
        aria-label="Mobile navigation menu"
      >
        <aside
          className={`flex h-full w-[300px] max-w-[85vw] flex-col justify-between border-l border-[var(--border-subtle)] bg-[var(--bg-app)]/95 p-5 shadow-2xl backdrop-blur-xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileMenuOpen ? "translate-x-0" : "translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="overflow-y-auto pr-0.5">
            {/* Side Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <NextFlixLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition active:scale-95 hover:border-[var(--accent)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Clean Navigation Section */}
            <div className="mt-5 space-y-2">
              <p className="px-1 text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Browse
              </p>

              <div className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    isHomeRoute &&
                    (item.id === "all"
                      ? activeType === "all" || !activeType
                      : activeType === item.id);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTypeNav(item.id)}
                      className={`group flex min-h-[54px] w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-200 active:scale-[0.98] ${
                        isActive
                          ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]"
                          : "border-transparent bg-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      <span className="flex items-center gap-3.5">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                            isActive
                              ? "bg-[var(--accent)] text-white shadow-md"
                              : "bg-[var(--bg-surface)] text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span>
                          <span className="block text-sm font-bold text-[var(--text-primary)]">
                            {item.label}
                          </span>
                          <span className="block text-xs text-[var(--text-muted)]">
                            {item.subtitle}
                          </span>
                        </span>
                      </span>

                      <ChevronRight
                        className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                          isActive
                            ? "text-[var(--accent)]"
                            : "text-[var(--text-muted)] group-hover:translate-x-0.5"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Account & History Section */}
            <div className="mt-6 space-y-2 border-t border-[var(--border-subtle)] pt-5">
              <p className="px-1 text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Account
              </p>

              {user ? (
                <div className="space-y-1.5">
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-[54px] items-center justify-between rounded-2xl border px-3.5 py-2.5 transition ${
                      pathname === "/profile"
                        ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]"
                        : "border-transparent hover:bg-[var(--bg-surface)]"
                    }`}
                  >
                    <span className="flex items-center gap-3.5">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                        style={{ backgroundColor: user.avatarColor }}
                      >
                        {user.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-[var(--text-primary)]">
                          {user.name}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)]">
                          View profile & settings
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </Link>

                  <Link
                    href="/history"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-[54px] items-center justify-between rounded-2xl border px-3.5 py-2.5 transition ${
                      pathname === "/history"
                        ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]"
                        : "border-transparent hover:bg-[var(--bg-surface)]"
                    }`}
                  >
                    <span className="flex items-center gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--accent)]">
                        <History className="h-5 w-5" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-[var(--text-primary)]">
                          Watch History
                        </span>
                        <span className="block text-xs text-[var(--text-muted)]">
                          Resume where you left off
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold text-rose-400 transition hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-3 py-2.5 text-sm font-bold text-white transition active:scale-95"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition active:scale-95"
                  >
                    <UserPlus className="h-4 w-4 text-[var(--accent)]" />
                    Sign Up
                  </Link>
                  <Link
                    href="/history"
                    onClick={() => setMobileMenuOpen(false)}
                    className="col-span-2 flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3 py-2 text-xs font-semibold text-[var(--text-muted)]"
                  >
                    <History className="h-4 w-4" />
                    Watch History
                  </Link>
                </div>
              )}
            </div>

            {/* 2x2 Theme Grid */}
            <div className="mt-6 space-y-3 border-t border-[var(--border-subtle)] pt-5">
              <p className="flex items-center gap-2 px-1 text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
                Appearance
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                {THEME_OPTIONS.map((option) => {
                  const isSelected = theme === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setTheme(option.id)}
                      className={`flex min-h-[54px] cursor-pointer flex-col justify-between rounded-2xl border p-3 text-left transition-all duration-200 active:scale-95 ${
                        isSelected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className="h-4 w-4 rounded-full border border-white/25 shadow-sm"
                          style={{ backgroundColor: option.swatch }}
                        />
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                        )}
                      </div>
                      <span className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        {option.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-center text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              Made with{" "}
              <Heart className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />{" "}
              by Yunus
            </span>
          </div>
        </aside>
      </div>

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setSearchOpenRef.current(false)}
        onApplyToPage={onApplySearchToPage}
      />
    </>
  );
}
