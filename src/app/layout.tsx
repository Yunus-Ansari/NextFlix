import type { Metadata } from "next";
import { Suspense } from "react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { AppDownloadPrompt } from "@/components/AppDownloadPrompt";
import { AuthProvider } from "@/components/AuthProvider";
import { Footer } from "@/components/Footer";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { NavigationProgress } from "@/components/NavigationProgress";
import { SmoothScroll } from "@/components/SmoothScroll";
import { SpatialNavigation } from "@/components/SpatialNavigation";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TV_LAYOUT_WIDTH } from "@/lib/tvApp";
import "./globals.css";

export const metadata: Metadata = {
  title: "NextFlix — Stream Movies & Series",
  description:
    "Browse, search, filter, and watch movies and TV series powered by TMDB and Vidfast.",
};

// Prevents a flash of the wrong theme before React hydrates
const THEME_INIT_SCRIPT = `
(function() {
  try {
    var darkIds = ['rose','ocean','emerald','violet','amber'];
    var lightIds = ['light','sky-light','sage-light','lavender-light'];
    var t = localStorage.getItem('nextflix_theme');
    if (darkIds.indexOf(t) !== -1 || lightIds.indexOf(t) !== -1) {
      document.documentElement.setAttribute('data-theme', t);
      if (lightIds.indexOf(t) !== -1) document.documentElement.classList.remove('dark');
      else document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

// TVs report a 960px wide screen, which makes everything oversized. Inside the TV app, lay the
// page out wider and let the WebView scale it to fit. React adds the normal viewport tag again
// after hydration and on navigation, so keep watching for it.
const TV_VIEWPORT_SCRIPT = `
(function() {
  try {
    if (!/\\bNextFlixTV\\b/.test(navigator.userAgent)) return;
    document.documentElement.setAttribute('data-tv', 'true');
    var wide = 'width=${TV_LAYOUT_WIDTH}';
    function widen() {
      var tags = document.querySelectorAll('meta[name="viewport"]');
      for (var i = 0; i < tags.length; i++) {
        if (tags[i].getAttribute('content') !== wide) tags[i].setAttribute('content', wide);
      }
    }
    widen();
    new MutationObserver(widen).observe(document.head, { childList: true });
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="dark"
      data-theme="rose"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TV_VIEWPORT_SCRIPT }} />
      </head>
      <body
        className="flex min-h-dvh flex-col bg-[var(--bg-app)] font-sans text-[var(--text-primary)] antialiased"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <AuthProvider>
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            <SmoothScroll />
            <SpatialNavigation />
            <div className="flex flex-1 flex-col">{children}</div>
            <Footer />
            <Suspense fallback={null}>
              <MobileBottomNav />
            </Suspense>
            <AppDownloadPrompt />
          </AuthProvider>
        </ThemeProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
