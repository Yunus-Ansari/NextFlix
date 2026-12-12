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
        <defs>
          <linearGradient
            id="nfLogoBg"
            x1="0"
            y1="0"
            x2="64"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#181824" />
            <stop offset="100%" stopColor="#09090f" />
          </linearGradient>
          <linearGradient
            id="nfLogoAccent"
            x1="12"
            y1="10"
            x2="54"
            y2="54"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="50%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#e11d48" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill="url(#nfLogoBg)"
          stroke="var(--accent)"
          strokeWidth="3.5"
        />
        <path
          d="M17 48V16H24.5L38.5 37.5V16H46V48H38.5L24.5 26.5V48H17Z"
          fill="var(--accent)"
        />
        <path d="M28 24.5L40 32L28 39.5V24.5Z" fill="#ffffff" />
      </svg>

      <span
        className={`${textSize} font-extrabold tracking-tight text-[var(--text-primary)]`}
      >
        Next<span className="text-[var(--accent)]">Flix</span>
      </span>
    </span>
  );
}
