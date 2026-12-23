// Service worker ManggalaOPS.
// Sengaja sederhana: yang disimpan di HP cuma file tampilan (JS/CSS/font/ikon) + halaman "offline".
// Halaman & data (klien, tagihan, keuangan, API) TIDAK pernah disimpan: selalu diambil langsung dari server,
// jadi angkanya selalu terbaru dan gak ada data perusahaan yang nyangkut di HP.
const VERSI = "manggala-v1";
const HALAMAN_OFFLINE = "/offline";
const PRECACHE = [HALAMAN_OFFLINE, "/icons/icon-192.png", "/icons/icon-512.png", "/logo-ikon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSI).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== VERSI).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

function fileTampilan(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return;

  // Buka halaman: selalu dari server. Kalau gak ada internet, tampilkan halaman offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(HALAMAN_OFFLINE)) || Response.error()),
    );
    return;
  }

  // File tampilan: ambil dari simpanan biar cepat, sambil diperbarui di belakang.
  if (fileTampilan(url)) {
    event.respondWith(
      caches.open(VERSI).then(async (cache) => {
        const simpanan = await cache.match(request);
        const dariServer = fetch(request)
          .then((res) => {
            if (res.ok && res.type === "basic") cache.put(request, res.clone());
            return res;
          })
          .catch(() => simpanan);
        return simpanan || dariServer;
      }),
    );
  }
});
