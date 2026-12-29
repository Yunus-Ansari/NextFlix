"use client";

import Image, { type ImageProps } from "next/image";
import { useState, type ReactNode } from "react";

interface ImageWithFallbackProps extends Omit<ImageProps, "src" | "onError"> {
  src: string | null | undefined;
  /** Shown when there is no image, or when it fails to load. */
  fallback?: ReactNode;
}

/** next/image that never leaves the browser's broken-image icon on screen. */
export function ImageWithFallback({
  src,
  alt,
  fallback = null,
  ...imageProps
}: ImageWithFallbackProps) {
  // Remember which URL failed, so a different image still gets its own attempt.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || src === failedSrc) return <>{fallback}</>;

  return (
    <Image
      {...imageProps}
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
    />
  );
}
