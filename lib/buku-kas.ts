import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { journalEntries, journals } from "@/db/schema";
import { periodeDari } from "@/lib/periode-kunci";

// Semua baris jurnal (data kecil: puluhan–ribuan baris) dibaca sekali lalu diolah di memori
// untuk rekonsiliasi, arus kas bulanan, dan syarat tutup buku.

export type BarisBuku = {
  journalId: number;
  date: Date;
  periode: string;
  description: string;
  referenceId: string | null;
  accountCode: string;
  debit: number;
  credit: number;
};

export async function bacaSemuaBarisJurnal(): Promise<BarisBuku[]> {
  const rows = await db
    .select({
      journalId: journals.id,
      date: journals.date,
      description: journals.description,
      referenceId: journals.referenceId,
      accountCode: journalEntries.accountCode,
      debit: journalEntries.debit,
      credit: journalEntries.credit,
    })
    .from(journalEntries)
    .innerJoin(journals, eq(journals.id, journalEntries.journalId))
    .orderBy(asc(journals.date), asc(journals.id), asc(journalEntries.id));
  return rows.map((r) => ({
    ...r,
    date: new Date(r.date),
    periode: periodeDari(r.date),
    debit: Number(r.debit ?? 0),
    credit: Number(r.credit ?? 0),
  }));
}

/** Kelompokkan baris per jurnal. */
export function perJurnal(baris: BarisBuku[]) {
  const peta = new Map<number, BarisBuku[]>();
  for (const b of baris) {
    const daftar = peta.get(b.journalId);
    if (daftar) daftar.push(b);
    else peta.set(b.journalId, [b]);
  }
  return peta;
}

/** Jurnal yang debit ≠ kredit (selisih > Rp 0,50). */
export function jurnalTidakBalance(baris: BarisBuku[], sampaiPeriode?: string) {
  const hasil: { journalId: number; description: string; date: Date; selisih: number }[] = [];
  for (const [id, daftar] of perJurnal(baris)) {
    if (sampaiPeriode && daftar[0].periode > sampaiPeriode) continue;
    const selisih = daftar.reduce((s, b) => s + b.debit - b.credit, 0);
    if (Math.abs(selisih) > 0.5) hasil.push({ journalId: id, description: daftar[0].description, date: daftar[0].date, selisih });
  }
  return hasil;
}

/** Saldo akun (debit − kredit) di akhir periode (inklusif). */
export function saldoAkhirPeriode(baris: BarisBuku[], accountCode: string, periode: string) {
  return baris.reduce((s, b) => (b.accountCode === accountCode && b.periode <= periode ? s + b.debit - b.credit : s), 0);
}
