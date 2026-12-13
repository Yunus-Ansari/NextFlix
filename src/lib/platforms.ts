export interface StreamingPlatform {
  id: string;
  label: string;
  subtitle: string;
  providerIds: string;
  watchRegion: string;
  tintClass: string;
}

export const STREAMING_PLATFORMS: StreamingPlatform[] = [
  {
    id: "netflix",
    label: "Netflix",
    subtitle: "Originals & Hits",
    providerIds: "8",
    watchRegion: "US",
    tintClass: "from-red-600/22 via-rose-500/10 to-transparent",
  },
  {
    id: "disney",
    label: "Disney+",
    subtitle: "Disney, Marvel & Star Wars",
    providerIds: "337",
    watchRegion: "US",
    tintClass: "from-sky-500/22 via-blue-600/10 to-transparent",
  },
  {
    id: "hbo",
    label: "HBO Max",
    subtitle: "HBO & Warner Bros.",
    providerIds: "1899",
    watchRegion: "US",
    tintClass: "from-indigo-500/22 via-purple-600/10 to-transparent",
  },
  {
    id: "paramount",
    label: "Paramount+",
    subtitle: "Paramount & Showtime",
    providerIds: "2303|2616",
    watchRegion: "US",
    tintClass: "from-blue-500/22 via-cyan-500/10 to-transparent",
  },
  {
    id: "prime",
    label: "Prime Video",
    subtitle: "Amazon Originals",
    providerIds: "9",
    watchRegion: "US",
    tintClass: "from-cyan-500/22 via-sky-500/10 to-transparent",
  },
  {
    id: "apple",
    label: "Apple TV+",
    subtitle: "Apple Originals",
    providerIds: "350",
    watchRegion: "US",
    tintClass: "from-zinc-400/22 via-slate-500/10 to-transparent",
  },
  {
    id: "hotstar",
    label: "JioHotstar",
    subtitle: "Indian & Global Hits",
    providerIds: "2336",
    watchRegion: "IN",
    tintClass: "from-fuchsia-500/20 via-amber-500/10 to-transparent",
  },
  {
    id: "hulu",
    label: "Hulu",
    subtitle: "FX & Hulu Originals",
    providerIds: "15",
    watchRegion: "US",
    tintClass: "from-emerald-500/22 via-teal-500/10 to-transparent",
  },
];

export function findStreamingPlatform(id: string): StreamingPlatform | undefined {
  return STREAMING_PLATFORMS.find((p) => p.id === id);
}
