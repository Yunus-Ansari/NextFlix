"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

export interface FilterSelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  label: string;
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  isActive?: boolean;
  mobileColumns?: 1 | 2 | 3;
}

export function FilterSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
  isActive = false,
  mobileColumns = 1,
}: FilterSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const desktopListRef = useRef<HTMLDivElement>(null);
  const activeDesktopOptRef = useRef<HTMLButtonElement | null>(null);
  const mobileListRef = useRef<HTMLDivElement>(null);
  const activeMobileOptRef = useRef<HTMLButtonElement | null>(null);

  const selectedOption =
    options.find((opt) => opt.value === value) ?? options[0];

  // Lock background page scroll only when mobile bottom-sheet modal is open
  useBodyScrollLock(isOpen && isMobileView);

  useEffect(() => {
    if (!isOpen) return;

    const list = isMobileView ? mobileListRef.current : desktopListRef.current;
    const activeEl = isMobileView
      ? activeMobileOptRef.current
      : activeDesktopOptRef.current;
    if (list && activeEl) {
      list.scrollTop =
        activeEl.offsetTop - list.clientHeight / 2 + activeEl.clientHeight / 2;
    }

    function handleOutside(e: MouseEvent | TouchEvent) {
      if (isMobileView) return;
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isMobileView]);

  function handleToggle() {
    if (disabled) return;
    const mobile =
      typeof window !== "undefined"
        ? window.matchMedia("(max-width: 639px)").matches
        : false;
    setIsMobileView(mobile);
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      // Open towards the roomier side, so the list stays on screen and off the buttons below
      setOpenUpward(rect.top > window.innerHeight - rect.bottom);
    }
    setIsOpen((prev) => !prev);
  }

  function handleSelect(nextValue: string) {
    onChange(nextValue);
    setIsOpen(false);
  }

  const mobileGridClass =
    mobileColumns === 3
      ? "grid-cols-3"
      : mobileColumns === 2
      ? "grid-cols-2"
      : "grid-cols-1";

  return (
    <div ref={containerRef} className="relative w-full">
      <span
        aria-hidden="true"
        className="mb-1.5 block truncate text-xs font-semibold text-[var(--text-muted)]"
      >
        {label}
      </span>
      <button
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        aria-label={`${label}: ${selectedOption?.label ?? "not set"}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[148px] ${
          isOpen || isActive
            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)] hover:border-[var(--accent)]/60"
        }`}
      >
        <span className="truncate">{selectedOption?.label ?? label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
            isOpen ? "rotate-180 text-[var(--accent)]" : ""
          }`}
        />
      </button>

      {/* Desktop Anchored Custom Dropdown (no native OS select) */}
      {isOpen && !isMobileView && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute left-0 z-50 w-full min-w-[210px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] shadow-2xl ${
            openUpward ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          <div className="border-b border-[var(--border-subtle)] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {label}
          </div>
          <div
            ref={desktopListRef}
            className="max-h-72 space-y-1 overflow-y-auto overscroll-contain p-1.5"
          >
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <button
                  key={option.value || "__default"}
                  ref={selected ? activeDesktopOptRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelect(option.value)}
                  className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                    selected
                      ? "bg-[var(--accent)] font-semibold text-white"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Custom Bottom Sheet via Portal (escapes backdrop-filter containing block) */}
      {isOpen &&
        isMobileView &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-[60] flex items-end bg-black/75 backdrop-blur-sm sm:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-[28px] border-t border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-5 pb-7 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {label}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label={`Close ${label}`}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div
                ref={mobileListRef}
                className={`grid max-h-[55vh] gap-2 overflow-y-auto overscroll-contain pr-1 ${mobileGridClass}`}
              >
                {options.map((option) => {
                  const selected = option.value === value;
                  return (
                    <button
                      key={option.value || "__default"}
                      ref={selected ? activeMobileOptRef : undefined}
                      type="button"
                      onClick={() => handleSelect(option.value)}
                      className={`flex min-h-[46px] cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm transition ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate">{option.label}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
