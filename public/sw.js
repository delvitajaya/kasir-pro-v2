const CACHE_NAME = "kasirku-pro-offline-v2";
const CORE_ASSETS = ["/", "/index.html", "/manifest.json", "/icon-kasir.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Jangan pernah cache API Google Apps Script & QR generator
  if (
    url.hostname.includes("https://google.com") ||
    url.hostname.includes("googleusercontent.com") ||
    url.hostname.includes("qrserver.com") ||
    url.hostname.includes("quickchart.io")
  ) {
    return;
  }

  // Untuk navigasi halaman (saat aplikasi dibuka): ambil dari jaringan, kalau mati ambil index.html dari cache
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  // Untuk file JS/CSS hasil build (/static/...): Cache-First agar langsung terbuka secepat kilat walau offline
  if (url.origin === self.location.origin && url.pathname.startsWith("/static/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Untuk aset lokal lainnya (ikon, manifest, font): Network-First dengan fallback Cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});
