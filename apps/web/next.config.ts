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
function normalizeOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.replace(/\/+$/, "") : undefined;
}

function zoneRewrites(): Array<{ source: string; destination: string }> {
  const rewrites: Array<{ source: string; destination: string }> = [];
  const apiUrl = normalizeOrigin(process.env.API_URL);
  const workerUrl = normalizeOrigin(process.env.WORKER_URL);

  if (apiUrl) {
    rewrites.push({ source: "/api/:path*", destination: `${apiUrl}/api/:path*` });
  } else if (process.env.VERCEL === "1") {
    process.stderr.write("[web] API_URL is not set — /api/* rewrites are disabled.\n");
  }

  if (workerUrl) {
    rewrites.push(
      { source: "/work", destination: `${workerUrl}/work` },
      { source: "/work/:path*", destination: `${workerUrl}/work/:path*` },
    );
  } else if (process.env.VERCEL === "1") {
    process.stderr.write("[web] WORKER_URL is not set — /work rewrites are disabled.\n");
  }

  return rewrites;
}

const nextConfig: NextConfig = {
  // @workforce/ui ships TypeScript source; Next transpiles it at build time.
  transpilePackages: ["@workforce/ui"],
  async rewrites() {
    return zoneRewrites();
  },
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

export default nextConfig;
