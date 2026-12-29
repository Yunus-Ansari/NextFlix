"use client";

import { Check, Moon, Sun } from "lucide-react";
import {
  DARK_THEMES,
  LIGHT_THEMES,
  useTheme,
  type ThemeOption,
} from "@/components/ThemeProvider";

interface ThemePickerProps {
  onSelect?: () => void;
  columns?: 2 | 4;
}

export function ThemePicker({ onSelect, columns = 2 }: ThemePickerProps) {
  const { theme, setTheme } = useTheme();
  const gridCols =
    columns === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2";

  function renderGroup(
    label: string,
    icon: React.ReactNode,
    options: ThemeOption[]
  ) {
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {icon}
          <span>{label}</span>
        </p>
        <div className={`grid ${gridCols} gap-2`}>
          {options.map((option) => {
            const isSelected = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setTheme(option.id);
                  onSelect?.();
                }}
                className={`flex min-h-[50px] cursor-pointer flex-col justify-between rounded-2xl border p-2.5 text-left transition active:scale-[0.97] ${
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 hover:border-[var(--accent)]/50"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  {/* Dual swatch: theme background + accent */}
                  <span className="flex items-center -space-x-1.5">
                    <span
                      className="h-4 w-4 rounded-full border border-white/25 shadow-sm"
                      style={{ backgroundColor: option.bgPreview }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-white/25 shadow-sm"
                      style={{ backgroundColor: option.swatch }}
                    />
                  </span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                  )}
                </div>
                <span className="mt-1.5 text-xs leading-snug font-semibold text-[var(--text-primary)]">
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {renderGroup(
        "Dark Themes",
        <Moon className="h-3.5 w-3.5 text-[var(--accent)]" />,
        DARK_THEMES
      )}
      {renderGroup(
        "Light Themes",
        <Sun className="h-3.5 w-3.5 text-amber-500" />,
        LIGHT_THEMES
      )}
    </div>
  );
}
