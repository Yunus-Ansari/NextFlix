"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { ShareModal } from "@/components/ShareModal";

interface ShareButtonProps {
  label?: string;
  mediaTitle?: string;
  mediaSubtitle?: string;
  sharePath?: string;
  compact?: boolean;
}

export function ShareButton({
  label = "Share",
  mediaTitle,
  mediaSubtitle,
  sharePath,
  compact = false,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={mediaTitle ? `Share ${mediaTitle}` : "Share"}
        className={
          compact
            ? "flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] sm:h-auto sm:w-auto sm:min-h-[34px] sm:px-2.5 sm:py-1.5"
            : "flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] active:scale-95 sm:text-sm"
        }
      >
        <Share2 className="h-4 w-4 text-[var(--accent)] sm:h-3.5 sm:w-3.5" />
        <span className={compact ? "hidden sm:inline" : ""}>{label}</span>
      </button>

      <ShareModal
        isOpen={open}
        onClose={() => setOpen(false)}
        mediaTitle={mediaTitle}
        mediaSubtitle={mediaSubtitle}
        sharePath={sharePath}
      />
    </>
  );
}
