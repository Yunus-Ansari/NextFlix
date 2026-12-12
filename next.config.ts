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

  // Allow loading poster, backdrop, and episode images from TMDB's CDN
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
    ],
  },
};

export default nextConfig;
