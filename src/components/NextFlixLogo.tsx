interface NextFlixLogoProps {
  size?: "sm" | "md";
}

export function NextFlixLogo({ size = "md" }: NextFlixLogoProps) {
  const iconDimensions = size === "sm" ? "h-7 w-7" : "h-8 w-8 sm:h-9 sm:w-9";
  const textSize = size === "sm" ? "text-base" : "text-base sm:text-lg";

  return (
    <span className="flex items-center gap-2.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconDimensions} shrink-0 drop-shadow-md`}
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill="#101018"
          stroke="var(--border-subtle)"
          strokeWidth="2.5"
        />
        <path d="M15 16H24L32 30V49H28V35L15 16Z" fill="#ffffff" />
        <path d="M49 16H40L32 30V49H36V35L49 16Z" fill="var(--accent)" />
      </svg>

      <span
        className={`${textSize} font-extrabold tracking-tight text-[var(--text-primary)]`}
      >
        Next<span className="text-[var(--accent)]">Flix</span>
      </span>
    </span>
  );
}
