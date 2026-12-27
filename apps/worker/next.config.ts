import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // No service worker in development: keeps the browser cache clean while
  // iterating; the worker is built for production and demos.
  disable: process.env.NODE_ENV !== "production",
});

const nextConfig: NextConfig = {
  transpilePackages: ["@workforce/ui"],
};

export default withSerwist(nextConfig);
