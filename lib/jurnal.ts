import { eq } from "drizzle-orm";

import { db } from "@/db";
import { journalEntries, journals, mutasiBank } from "@/db/schema";
import { tabelBelumAda } from "@/lib/periode-kunci";

type BarisJurnal = { accountCode: string; debit: number; credit: number };


/** Lepas mutasi rekening yang sudah dicocokkan ke jurnal ini (jadi "belum cocok" lagi). */
async function lepasMutasi(journalId: number) {
  try {
    await db.update(mutasiBank).set({ status: "baru", journalId: null }).where(eq(mutasiBank.journalId, journalId));
  } catch (error) {
    if (!tabelBelumAda(error)) throw error;
  }
}

/**
 * Buat / perbarui satu jurnal berdasarkan referenceId (mis. "cash:12"). Baris lama diganti.
 * Jurnal harus balance: total debit = total kredit.
 */
export async function simpanJurnal(input: { referenceId: string; date: Date; description: string; baris: BarisJurnal[] }) {
  const baris = input.baris.filter((b) => (b.debit ?? 0) > 0 || (b.credit ?? 0) > 0);
  const debit = baris.reduce((s, b) => s + b.debit, 0);
  const kredit = baris.reduce((s, b) => s + b.credit, 0);
  if (Math.abs(debit - kredit) > 0.5) throw new Error(`Jurnal ${input.referenceId} tidak balance (debit ${debit}, kredit ${kredit}).`);

  const lama = await db.query.journals.findFirst({ where: eq(journals.referenceId, input.referenceId) });
  let journalId = lama?.id;
  if (journalId) {
    await db.update(journals).set({ date: input.date, description: input.description }).where(eq(journals.id, journalId));
  } else {
    const rows = await db.insert(journals).values({ date: input.date, description: input.description, referenceId: input.referenceId }).returning({ id: journals.id });
    journalId = rows[0]?.id;
  }
  if (!journalId) throw new Error("Gagal membuat jurnal");
  await db.delete(journalEntries).where(eq(journalEntries.journalId, journalId));
  if (baris.length > 0) await db.insert(journalEntries).values(baris.map((b) => ({ journalId: journalId!, ...b })));
  return journalId;
}

/** Hapus jurnal berdasarkan referenceId, termasuk melepas mutasi rekening yang tercocok ke jurnal itu. */
export async function hapusJurnal(referenceId: string) {
  const journal = await db.query.journals.findFirst({ where: eq(journals.referenceId, referenceId) });
  if (!journal) return;
  await lepasMutasi(journal.id);
  await db.delete(journalEntries).where(eq(journalEntries.journalId, journal.id));
  await db.delete(journals).where(eq(journals.id, journal.id));
}
