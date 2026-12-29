/** Returns a same-site path to go to after signing in, or "/" if the value isn't safe. */
export function sanitizeReturnUrl(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/")) return "/";
  try {
    // Resolving catches tricks such as "//evil.com" and "/\evil.com"
    const base = "https://nextflix.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base) return "/";
    if (url.pathname === "/login" || url.pathname === "/signup") return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

/** Adds ?returnUrl= to /login or /signup, leaving it off when it would just be the homepage. */
export function withReturnUrl(
  authPath: "/login" | "/signup",
  returnUrl: string | null | undefined
): string {
  const safe = sanitizeReturnUrl(returnUrl);
  return safe === "/"
    ? authPath
    : `${authPath}?returnUrl=${encodeURIComponent(safe)}`;
}

/** Reads the destination from the current address (use in event handlers only). */
export function getReturnUrlFromLocation(): string {
  return sanitizeReturnUrl(
    new URLSearchParams(window.location.search).get("returnUrl")
  );
}
