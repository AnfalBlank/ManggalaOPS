// Masa berlaku penawaran: pilihan 7 atau 14 hari, paling lama 14 hari dari tanggal penawaran.
export const MASA_BERLAKU_MAKS = 14;
export const PILIHAN_MASA_BERLAKU = [7, 14] as const;

const SEHARI = 24 * 60 * 60 * 1000;

/** Hari dibatasi 1–14; angka gak valid jadi 7. */
export function rapikanMasaBerlaku(hari: unknown): number {
  const n = Math.round(Number(hari));
  if (!Number.isFinite(n) || n < 1) return 7;
  return Math.min(n, MASA_BERLAKU_MAKS);
}

/** Tanggal (YYYY-MM-DD) menurut jam Jakarta, biar server UTC gak geser sehari. */
export function kunciTanggal(tanggal: Date): string {
  return tanggal.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** "YYYY-MM-DD" + hari → "YYYY-MM-DD". */
export function tambahHari(kunci: string, hari: number): string {
  return new Date(Date.parse(`${kunci}T00:00:00Z`) + hari * SEHARI).toISOString().slice(0, 10);
}

/** Selisih hari antara dua "YYYY-MM-DD". */
export function selisihHari(dari: string, sampai: string): number {
  return Math.round((Date.parse(`${sampai}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / SEHARI);
}

/**
 * Cek "berlaku sampai" dari form terhadap tanggal penawaran.
 * Balikin pesan salah (string) kalau lewat 14 hari / sebelum tanggal penawaran, atau null kalau aman.
 */
export function salahBerlakuSampai(tanggalPenawaran: Date, berlakuSampai: string): string | null {
  const kunci = berlakuSampai.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(kunci) || Number.isNaN(Date.parse(kunci))) return "Tanggal berlaku penawaran tidak valid";
  const hari = selisihHari(kunciTanggal(tanggalPenawaran), kunci);
  if (hari < 1) return "Masa berlaku penawaran minimal 1 hari setelah tanggal penawaran";
  if (hari > MASA_BERLAKU_MAKS) return `Masa berlaku penawaran maksimal ${MASA_BERLAKU_MAKS} hari`;
  return null;
}

/** Ganti angka di kalimat "Penawaran berlaku selama N hari" di syarat penawaran. */
export function gantiHariDiSyarat(syarat: string, hari: number): string {
  return syarat.replace(/(berlaku selama )\d+( hari)/i, `$1${hari}$2`);
}
