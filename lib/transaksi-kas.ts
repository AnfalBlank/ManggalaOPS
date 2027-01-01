import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { transaksiKas, users } from "@/db/schema";
import { ensure } from "@/lib/api-helpers";
import { hapusJurnal, simpanJurnal } from "@/lib/jurnal";
import { daftarAkunKasBank, semuaAkun } from "@/lib/kas-bank";

// Transaksi kas di luar tagihan/pengeluaran biasa. Dijurnal dengan referenceId "cash:ID".

import { LABEL_JENIS_KAS, type JenisTransaksiKas } from "@/lib/transaksi-kas-pilihan";

export { LABEL_JENIS_KAS, PILIHAN_TRANSAKSI_KAS, type JenisTransaksiKas } from "@/lib/transaksi-kas-pilihan";

export type InputTransaksiKas = {
  date: Date;
  jenis: JenisTransaksiKas;
  accountCode: string;
  lawanAccountCode: string;
  amount: number;
  description: string;
  referenceCode: string | null;
};

export async function cekInputTransaksiKas(input: InputTransaksiKas) {
  ensure(["masuk", "keluar", "transfer"].includes(input.jenis), "Jenis transaksi tidak valid");
  ensure(input.amount > 0, "Nominal harus lebih dari 0");
  ensure(input.description.length > 0, "Keterangan wajib diisi");
  ensure(input.accountCode !== input.lawanAccountCode, "Akun asal dan akun lawan tidak boleh sama");
  const [kasBank, akun] = await Promise.all([daftarAkunKasBank(), semuaAkun()]);
  ensure(kasBank.some((a) => a.code === input.accountCode), "Rekening kas/bank tidak dikenal");
  if (input.jenis === "transfer") ensure(kasBank.some((a) => a.code === input.lawanAccountCode), "Rekening tujuan harus akun kas/bank");
  else ensure(akun.some((a) => a.code === input.lawanAccountCode), "Akun lawan tidak dikenal");
}

export async function jurnalTransaksiKas(id: number) {
  const t = await db.query.transaksiKas.findFirst({ where: eq(transaksiKas.id, id) });
  if (!t) throw new Error("Transaksi kas tidak ditemukan");
  const masuk = t.jenis === "masuk";
  return simpanJurnal({
    referenceId: `cash:${id}`,
    date: t.date,
    description: `${LABEL_JENIS_KAS[t.jenis as JenisTransaksiKas] ?? "Transaksi kas"}: ${t.description}`,
    baris: masuk
      ? [{ accountCode: t.accountCode, debit: t.amount, credit: 0 }, { accountCode: t.lawanAccountCode, debit: 0, credit: t.amount }]
      : [{ accountCode: t.lawanAccountCode, debit: t.amount, credit: 0 }, { accountCode: t.accountCode, debit: 0, credit: t.amount }],
  });
}

export async function hapusJurnalTransaksiKas(id: number) {
  await hapusJurnal(`cash:${id}`);
}

export async function daftarTransaksiKas(limit = 200) {
  return db
    .select({
      id: transaksiKas.id,
      date: transaksiKas.date,
      jenis: transaksiKas.jenis,
      accountCode: transaksiKas.accountCode,
      lawanAccountCode: transaksiKas.lawanAccountCode,
      amount: transaksiKas.amount,
      description: transaksiKas.description,
      referenceCode: transaksiKas.referenceCode,
      oleh: users.name,
    })
    .from(transaksiKas)
    .leftJoin(users, eq(users.id, transaksiKas.createdBy))
    .orderBy(desc(transaksiKas.date), desc(transaksiKas.id))
    .limit(limit);
}
export type BarisTransaksiKas = Awaited<ReturnType<typeof daftarTransaksiKas>>[number];
