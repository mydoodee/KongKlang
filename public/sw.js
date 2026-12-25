// KongKlang Service Worker — Phase 4 PWA
// Strictly obeys KongKlang_SPEC.md Section 8.2 Offline Policy:
// - NEVER caches authenticated /api/* financial responses or private attachments.
// - Caches ONLY static icons and the /offline fallback shell.
// - Never queues or posts financial mutations offline without server confirmation.

const CACHE_NAME = "kongklang-static-v1";
const STATIC_ASSETS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Strictly NEVER cache API routes (financial data, auth, private attachments)
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Static icon assets: cache-first
  if (url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return res;
          })
      )
    );
    return;
  }

  // Page navigations: always network-first (never serve stale financial HTML silently);
  // fall back to /offline page only when network fails.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match("/offline");
        return (
          offlinePage ||
          new Response(
            "<h1>ออฟไลน์</h1><p>กรุณาเชื่อมต่ออินเทอร์เน็ตเพื่อตรวจสอบยอดเงินล่าสุด</p>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }
          )
        );
      })
    );
  }
});
