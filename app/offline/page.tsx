import type { Metadata } from "next";
import Image from "next/image";

import { TombolCobaLagi } from "./tombol-coba-lagi";

export const metadata: Metadata = { title: "Tidak ada koneksi - ManggalaOPS" };

// Ditampilkan service worker kalau aplikasi dibuka tanpa internet.
export default function OfflinePage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-white px-6 text-center">
      <Image src="/logo-ikon.png" alt="PT. Manggala Utama Indonesia" width={552} height={769} className="h-20 w-auto" priority unoptimized />
      <div className="max-w-sm space-y-2">
        <h1 className="text-xl font-semibold text-slate-900">Tidak ada koneksi internet</h1>
        <p className="text-sm leading-6 text-slate-500">
          ManggalaOPS butuh internet buat ambil data terbaru. Cek Wi-Fi atau data seluler, lalu coba lagi.
        </p>
      </div>
      <TombolCobaLagi />
    </main>
  );
}
