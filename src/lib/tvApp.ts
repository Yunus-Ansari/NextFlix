/** Width the pages are laid out at on a TV, before being scaled to fill the screen */
export const TV_LAYOUT_WIDTH = 1280;

/** True inside the NextFlix Android app on a TV (the app adds this marker to its user agent) */
export function isTvApp(): boolean {
  return (
    typeof navigator !== "undefined" && /\bNextFlixTV\b/.test(navigator.userAgent)
  );
}
