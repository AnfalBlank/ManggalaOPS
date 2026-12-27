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
