import type { MetadataRoute } from "next";

// Manifest PWA: bikin ManggalaOPS bisa dipasang di layar utama HP (Android) dan iPhone/iPad.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ManggalaOPS - PT. Manggala Utama Indonesia",
    short_name: "ManggalaOPS",
    description: "ERP PT. Manggala Utama Indonesia: klien, penawaran, proyek, tagihan, surat jalan, dan keuangan.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
