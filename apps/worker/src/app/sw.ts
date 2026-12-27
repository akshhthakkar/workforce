import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry } from "serwist";
import { Serwist } from "serwist";

/**
 * Workforce worker-app service worker. Serwist injects the precache manifest
 * (__SW_MANIFEST) at build time; defaultCache provides the standard Next.js
 * asset caching strategy. No custom runtime caching until Stage 3 needs it.
 */
declare const self: {
  __SW_MANIFEST: (string | PrecacheEntry)[] | undefined;
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: defaultCache,
});

serwist.addEventListeners();
