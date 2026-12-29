"use client";

import type { ImageLoaderProps } from "next/image";

const TMDB_IMAGE_URL = /^(https:\/\/image\.tmdb\.org\/t\/p\/)w(\d+)(\/.+)$/;

/**
 * Loads posters, backdrops and stills straight from TMDB's CDN instead of the Vercel image
 * optimizer. `width` is always one of the TMDB sizes listed in next.config.ts. Images are
 * capped at the size the component asked for, so phones with dense screens don't download
 * a 1280px poster.
 */
export default function tmdbImageLoader({ src, width }: ImageLoaderProps) {
  const match = TMDB_IMAGE_URL.exec(src);
  if (!match) return src;
  const [, base, requestedSize, path] = match;
  const cap = Math.max(500, Number(requestedSize));
  return `${base}w${Math.min(width, cap)}${path}`;
}
