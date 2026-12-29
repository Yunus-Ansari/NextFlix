import type { NextConfig } from "next";
import os from "node:os";

/**
 * Automatically collects local LAN IPv4 addresses (e.g. 192.168.1.104)
 * so testing `npm run dev` from an Android/iOS phone on the same Wi-Fi works
 * without Next.js 16 blocking dev JS chunks or HMR requests.
 */
function getLocalDevOrigins(): string[] {
  const origins = new Set<string>(["localhost", "127.0.0.1"]);
  const interfaces = os.networkInterfaces();

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal) {
        origins.add(info.address);
      }
    }
  }

  return Array.from(origins);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getLocalDevOrigins(),

  // The watchlist lives in a tab of the history page
  redirects() {
    return [
      {
        source: "/watchlist",
        destination: "/history?tab=watchlist",
        permanent: false,
      },
    ];
  },

  // Serve images straight from TMDB's CDN, which already hosts every size below.
  // Nothing goes through Vercel's image optimizer, so its limits and timeouts don't apply.
  images: {
    loader: "custom",
    loaderFile: "./src/lib/tmdbImageLoader.ts",
    imageSizes: [92, 154, 185, 300],
    deviceSizes: [342, 500, 780, 1280],
  },
};

export default nextConfig;
