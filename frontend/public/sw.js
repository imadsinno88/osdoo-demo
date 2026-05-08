/**
 * Minimal PWA service worker — precaches manifest/icons only.
 * No fetch interception: SPA, APIs, and navigation behave as usual.
 */
const CACHE_NAME = "osdoo-pwa-v2";
const PRECACHE_URLS = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
