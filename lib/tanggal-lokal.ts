import { kunciTanggal } from "@/lib/masa-berlaku";

// Tanggal "hari ini" menurut jam WIB (YYYY-MM-DD).
// Jangan pakai new Date().toISOString(): itu jam UTC, jadi sebelum jam 07.00 WIB tanggalnya mundur sehari,
// dan awal bulan jadi tanggal terakhir bulan lalu.
export function hariIniLokal(): string {
  return kunciTanggal(new Date());
}

/** Tanggal 1 bulan ini menurut WIB. */
export function awalBulanLokal(): string {
  return `${hariIniLokal().slice(0, 8)}01`;
}

/** Ubah Date/teks tanggal ke YYYY-MM-DD menurut WIB. */
export function keTanggalLokal(nilai: Date | string | number): string {
  const d = nilai instanceof Date ? nilai : new Date(nilai);
  return Number.isNaN(d.getTime()) ? "" : kunciTanggal(d);
}

/**
 * Tanggal transaksi dari form ("YYYY-MM-DD"). Kosong / hari ini → sekarang (jam tetap tercatat);
 * tanggal lain → jam 12.00 WIB di tanggal itu, supaya tidak geser hari/bulan karena zona waktu.
 * null kalau teksnya bukan tanggal.
 */
export function tanggalTransaksiDariForm(nilai: unknown): Date | null {
  const teks = String(nilai ?? "").trim();
  if (!teks) return new Date();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) {
    const d = new Date(teks);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (teks === hariIniLokal()) return new Date();
  const d = new Date(`${teks}T12:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
