import type { NextConfig } from "next";

/**
 * Multi-zone routing (docs/dev-setup.md): this app owns the domain and
 * forwards two prefixes to their own Vercel projects:
 *
 * - /api/:path*  -> the NestJS API project (API_URL)
 * - /work/:path* -> the worker PWA project (WORKER_URL)
 *
 * Targets come from this project's environment so previews work too; with no
 * env vars (plain local dev) no rewrites are added and the apps run apart.
 */
function zoneRewrites(): Array<{ source: string; destination: string }> {
  const rewrites: Array<{ source: string; destination: string }> = [];

  if (process.env.API_URL) {
    rewrites.push({ source: "/api/:path*", destination: `${process.env.API_URL}/api/:path*` });
  }

  if (process.env.WORKER_URL) {
    rewrites.push(
      { source: "/work", destination: `${process.env.WORKER_URL}/work` },
      { source: "/work/:path*", destination: `${process.env.WORKER_URL}/work/:path*` },
    );
  }

  return rewrites;
}

const nextConfig: NextConfig = {
  // @workforce/ui ships TypeScript source; Next transpiles it at build time.
  transpilePackages: ["@workforce/ui"],
  async rewrites() {
    return zoneRewrites();
  },
};

export default nextConfig;
