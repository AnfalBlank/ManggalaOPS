import { db } from "@/db";
import { tutupBuku } from "@/db/schema";
import { ValidationError } from "@/lib/api-helpers";
import { kunciTanggal } from "@/lib/masa-berlaku";

// Kunci periode tutup buku. Periode = "YYYY-MM" menurut jam WIB.

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function periodeDari(tanggal: Date | string | number): string {
  const d = tanggal instanceof Date ? tanggal : new Date(tanggal);
  return kunciTanggal(d).slice(0, 7);
}

export function labelPeriode(periode: string): string {
  const [y, m] = periode.split("-").map(Number);
  return `${NAMA_BULAN[(m ?? 1) - 1] ?? periode} ${y}`;
}

/** "2026-12" → "2027-01" (geser n bulan). */
export function geserPeriode(periode: string, n: number): string {
  const [y, m] = periode.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Batas periode dalam Date (awal inklusif, akhir eksklusif), dihitung di WIB (UTC+7). */
export function rentangPeriode(periode: string): { mulai: Date; akhir: Date } {
  const [y, m] = periode.split("-").map(Number);
  return {
    mulai: new Date(Date.UTC(y, m - 1, 1) - 7 * 3600_000),
    akhir: new Date(Date.UTC(y, m, 1) - 7 * 3600_000),
  };
}

export function periodeValid(periode: unknown): periode is string {
  return typeof periode === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(periode);
}

/** true kalau error berasal dari tabel yang belum dibuat (migrasi belum dijalankan). Drizzle membungkus error asli di `cause`. */
export function tabelBelumAda(error: unknown): boolean {
  let e: unknown = error;
  for (let i = 0; i < 5 && e; i++) {
    if (/no such table/i.test(e instanceof Error ? e.message : String(e))) return true;
    e = e instanceof Error ? (e as Error & { cause?: unknown }).cause : undefined;
  }
  return false;
}

export async function daftarPeriodeTertutup(): Promise<Set<string>> {
  try {
    const rows = await db.select({ periode: tutupBuku.periode }).from(tutupBuku);
    return new Set(rows.map((r) => r.periode));
  } catch (error) {
    // Migrasi 0031 belum dijalankan: anggap belum ada bulan yang ditutup.
    if (tabelBelumAda(error)) return new Set();
    throw error;
  }
}

/** Periode terakhir yang sudah ditutup ("YYYY-MM"), atau null. Semua bulan sampai periode ini terkunci. */
export async function batasTutupBuku(): Promise<string | null> {
  const daftar = [...(await daftarPeriodeTertutup())].sort();
  return daftar.at(-1) ?? null;
}

export function periodeTerkunci(periode: string, batas: string | null) {
  return batas != null && periode <= batas;
}

/**
 * Tolak perubahan kalau salah satu tanggal jatuh di bulan yang sudah ditutup (atau sebelumnya).
 * Dipanggil sebelum menambah, mengubah (tanggal lama & baru), atau menghapus transaksi yang terjurnal.
 */
export async function pastikanPeriodeTerbuka(...tanggal: (Date | string | number | null | undefined)[]) {
  const daftar = tanggal.filter((t): t is Date | string | number => t != null && !Number.isNaN(new Date(t).getTime()));
  if (daftar.length === 0) return;
  const batas = await batasTutupBuku();
  if (!batas) return;
  for (const t of daftar) {
    const p = periodeDari(t);
    if (periodeTerkunci(p, batas)) {
      throw new ValidationError(`Buku sudah ditutup sampai ${labelPeriode(batas)}. Transaksi bertanggal ${labelPeriode(p)} tidak bisa ditambah, diubah, atau dihapus. Minta admin membuka kembali bulan tersebut kalau memang perlu koreksi.`);
    }
  }
}
