"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Bookmark } from "lucide-react";

function Notice() {
  if (useSearchParams().get("reason") !== "watchlist") return null;
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--text-primary)]"
    >
      <Bookmark className="h-4 w-4 shrink-0 text-[var(--accent)]" />
      Sign in to save titles to your watchlist. We&apos;ll bring you right back.
    </div>
  );
}

/** Explains why the visitor was sent to sign in, when an action sent them here. */
export function AuthReasonNotice() {
  return (
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}
