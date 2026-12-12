"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type ThemeId = "rose" | "ocean" | "emerald" | "light";

export interface ThemeOption {
  id: ThemeId;
  label: string;
  swatch: string;
  mode: "dark" | "light";
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: "rose", label: "Crimson Cinema", swatch: "#f43f5e", mode: "dark" },
  { id: "ocean", label: "Deep Indigo", swatch: "#3b82f6", mode: "dark" },
  { id: "emerald", label: "Emerald Noir", swatch: "#10b981", mode: "dark" },
  { id: "light", label: "Warm Ivory", swatch: "#e11d48", mode: "light" },
];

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
  root.setAttribute("data-theme", themeId);
  if (themeId === "light") {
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
        // Sync React state after reading persisted preference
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
