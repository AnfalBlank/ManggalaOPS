"use client";

import { useEffect } from "react";

// Daftarkan service worker PWA. Cuma di versi online (production): pas development,
// simpanan file bisa bikin tampilan lama nyangkut, jadi yang sempat terdaftar dicabut.
export function DaftarServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((daftar) => daftar.forEach((r) => r.unregister())).catch(() => null);
      return;
    }
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => null);
  }, []);
  return null;
}
