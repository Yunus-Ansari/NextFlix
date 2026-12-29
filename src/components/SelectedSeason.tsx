"use client";

import { createContext, useContext, useMemo, useState } from "react";

interface SelectedSeasonValue {
  /** Season the viewer picked on the details page, or null if they haven't picked one */
  season: number | null;
  setSeason: (season: number) => void;
}

const SelectedSeasonContext = createContext<SelectedSeasonValue | null>(null);

/** Lets the hero's Watch button follow the season picked further down the details page. */
export function SelectedSeasonProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [season, setSeason] = useState<number | null>(null);
  const value = useMemo(() => ({ season, setSeason }), [season]);
  return (
    <SelectedSeasonContext.Provider value={value}>
      {children}
    </SelectedSeasonContext.Provider>
  );
}

/** Null outside a series details page. */
export function useSelectedSeason(): SelectedSeasonValue | null {
  return useContext(SelectedSeasonContext);
}
