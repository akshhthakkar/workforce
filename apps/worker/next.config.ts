import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // Next prefixes swUrl with basePath ("/work"), so "/sw.js" serves at "/work/sw.js".
  swUrl: "/sw.js",
  // No service worker in development: keeps the browser cache clean while
  // iterating; the worker is built for production and demos.
  disable: process.env.NODE_ENV !== "production",
});

const nextConfig: NextConfig = {
  // Multi-zone: this app is served at /work on the main domain (docs/dev-setup.md).
  basePath: "/work",
  transpilePackages: ["@workforce/ui"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
