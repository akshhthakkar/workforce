import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @workforce/ui ships TypeScript source; Next transpiles it at build time.
  transpilePackages: ["@workforce/ui"],
};

export default nextConfig;
