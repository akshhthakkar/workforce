import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // The multi-zone mount point: the service worker lives under /work.
  swUrl: "/work/sw.js",
  // No service worker in development: keeps the browser cache clean while
  // iterating; the worker is built for production and demos.
  disable: process.env.NODE_ENV !== "production",
});

const nextConfig: NextConfig = {
  // Multi-zone: this app is served at /work on the main domain (docs/dev-setup.md).
  basePath: "/work",
  transpilePackages: ["@workforce/ui"],
};

export default withSerwist(nextConfig);
