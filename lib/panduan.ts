import { PANDUAN_AKUNTANSI, PANDUAN_KAS } from "@/lib/panduan-keuangan";
import { PANDUAN_LAIN } from "@/lib/panduan-modul";

// Panduan pemakaian per modul (dibuka lewat tombol "Panduan" di atas tiap halaman).
// Tulis dengan bahasa sehari-hari dan nama tombol persis seperti di layar.

export type Panduan = {
  kunci: string;
  /** Alamat halaman yang memakai panduan ini (cocok juga untuk sub-halamannya). "/" hanya Beranda. */
  awalan: string[];
  judul: string;
  ringkas: string;
  fungsi: string;
  peran?: string;
  bagian: { judul: string; langkah: string[] }[];
  tanyaJawab: { tanya: string; jawab: string }[];
};

export const DAFTAR_PANDUAN: Panduan[] = [...PANDUAN_LAIN.slice(0, 1), ...sisipkanKeuangan(PANDUAN_LAIN.slice(1))];

function sisipkanKeuangan(lain: Panduan[]) {
  // Urutan mengikuti menu: modul keuangan ditaruh setelah Pembayaran masuk.
  const i = lain.findIndex((p) => p.kunci === "pembayaran");
  if (i < 0) return [...lain, PANDUAN_KAS, PANDUAN_AKUNTANSI];
  return [...lain.slice(0, i + 1), PANDUAN_KAS, PANDUAN_AKUNTANSI, ...lain.slice(i + 1)];
}

export function cariPanduan(pathname: string | null): Panduan | null {
  if (!pathname) return null;
  if (pathname === "/") return DAFTAR_PANDUAN.find((p) => p.awalan.includes("/")) ?? null;
  let terbaik: Panduan | null = null;
  let panjang = 0;
  for (const p of DAFTAR_PANDUAN) {
    for (const a of p.awalan) {
      if (a === "/") continue;
      if ((pathname === a || pathname.startsWith(a + "/")) && a.length > panjang) {
        terbaik = p;
        panjang = a.length;
      }
    }
  }
  return terbaik;
}
