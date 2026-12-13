"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type ThemeId =
  | "rose"
  | "ocean"
  | "emerald"
  | "violet"
  | "amber"
  | "light"
  | "sky-light"
  | "sage-light"
  | "lavender-light";

export interface ThemeOption {
  id: ThemeId;
  label: string;
  swatch: string;
  bgPreview: string;
  mode: "dark" | "light";
}

export const DARK_THEMES: ThemeOption[] = [
  { id: "rose", label: "Obsidian Crimson", swatch: "#f43f5e", bgPreview: "#07070b", mode: "dark" },
  { id: "ocean", label: "Midnight Sapphire", swatch: "#3b82f6", bgPreview: "#050914", mode: "dark" },
  { id: "emerald", label: "Aurora Emerald", swatch: "#10b981", bgPreview: "#040a08", mode: "dark" },
  { id: "violet", label: "Nebula Velvet", swatch: "#a855f7", bgPreview: "#080612", mode: "dark" },
  { id: "amber", label: "Noir Champagne", swatch: "#f59e0b", bgPreview: "#090806", mode: "dark" },
];

export const LIGHT_THEMES: ThemeOption[] = [
  { id: "light", label: "Alabaster Rose", swatch: "#e11d48", bgPreview: "#f7f7fa", mode: "light" },
  { id: "sky-light", label: "Glacier Blue", swatch: "#2563eb", bgPreview: "#f0f5fb", mode: "light" },
  { id: "sage-light", label: "Botanical Mint", swatch: "#059669", bgPreview: "#f1f7f4", mode: "light" },
  { id: "lavender-light", label: "Porcelain Violet", swatch: "#7c3aed", bgPreview: "#f5f3fb", mode: "light" },
];

export const THEME_OPTIONS: ThemeOption[] = [...DARK_THEMES, ...LIGHT_THEMES];

export const THEME_STORAGE_KEY = "nextflix_theme";

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "rose",
  setTheme: () => {},
});

function applyThemeToDom(themeId: ThemeId) {
  const root = document.documentElement;
  const option = THEME_OPTIONS.find((t) => t.id === themeId);
  root.setAttribute("data-theme", themeId);
  if (option?.mode === "light") {
    root.classList.remove("dark");
  } else {
    root.classList.add("dark");
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>("rose");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        THEME_STORAGE_KEY
      ) as ThemeId | null;
      if (saved && THEME_OPTIONS.some((t) => t.id === saved)) {
        applyThemeToDom(saved);
        queueMicrotask(() => setThemeState(saved));
      } else {
        applyThemeToDom("rose");
      }
    } catch {
      applyThemeToDom("rose");
    }
  }, []);

  function setTheme(next: ThemeId) {
    setThemeState(next);
    applyThemeToDom(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in private browsing
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
