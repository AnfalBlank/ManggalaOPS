import { eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { journalEntries } from "@/db/schema";

/** Saldo buku satu akun (debit − kredit) dari semua jurnal. */
export async function saldoAkun(accountCode: string) {
  const rows = await db
    .select({ balance: sql<number>`coalesce(sum(${journalEntries.debit}) - sum(${journalEntries.credit}), 0)` })
    .from(journalEntries)
    .where(eq(journalEntries.accountCode, accountCode));
  return Number(rows[0]?.balance ?? 0);
}

/**
 * Peringatan (bukan penolakan) kalau saldo buku akun lebih kecil dari uang yang mau dikeluarkan.
 * Dulu pengeluaran ditolak di sini, akibatnya pengeluaran nyata tidak tercatat dan saldo aplikasi makin beda dengan rekening.
 * `dikembalikan` = nominal lama transaksi yang sedang diedit dari akun yang sama (tidak dihitung dua kali).
 */
export async function peringatanSaldo(accountCode: string, amount: number, dikembalikan = 0): Promise<string | null> {
  const tersedia = (await saldoAkun(accountCode)) + dikembalikan;
  if (amount <= tersedia) return null;
  return `Saldo akun ${accountCode} di aplikasi tinggal Rp ${Math.round(tersedia).toLocaleString("id-ID")}, lebih kecil dari Rp ${Math.round(amount).toLocaleString("id-ID")}. Biasanya ini tanda ada uang masuk yang belum dicatat, atau akun pembayarnya salah pilih. Cek di Akuntansi → Rekonsiliasi bank. Kalau pengeluaran ini memang benar, pilih "Tetap simpan".`;
}
