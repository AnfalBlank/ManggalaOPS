import { createHash } from "node:crypto";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";

import { db } from "@/db";
import { mutasiBank, rekonsiliasiBank } from "@/db/schema";
import { bacaSemuaBarisJurnal, type BarisBuku } from "@/lib/buku-kas";
import { daftarAkunKasBank, type AkunSederhana } from "@/lib/kas-bank";
import { kunciTanggal } from "@/lib/masa-berlaku";
import type { BarisMutasi } from "@/lib/mutasi-parser";
import { batasTutupBuku, periodeDari, periodeTerkunci, rentangPeriode, tabelBelumAda } from "@/lib/periode-kunci";

// Rekonsiliasi bank: cocokkan saldo & transaksi buku (jurnal akun kas/bank) dengan rekening koran.

const TOLERANSI_HARI = 3;
const SEHARI = 86_400_000;

export type BarisBukuKas = {
  journalId: number;
  tanggal: string;
  keterangan: string;
  referenceId: string | null;
  nominal: number; // + masuk, − keluar
  mutasiId: number | null;
};

export type BarisMutasiTampil = {
  id: number;
  tanggal: string;
  keterangan: string;
  nominal: number;
  saldo: number | null;
  status: string;
  journalId: number | null;
  /** Calon jurnal yang nominalnya sama (belum dicocokkan), paling dekat tanggalnya dulu. */
  calon: { journalId: number; tanggal: string; keterangan: string }[];
};

export type StatusRekon = "belum-diisi" | "cocok" | "selisih" | "tidak-ada-transaksi";

export type RingkasanRekonAkun = {
  akun: AkunSederhana;
  saldoAwalBuku: number;
  masukBuku: number;
  keluarBuku: number;
  saldoBuku: number;
  saldoBank: number | null;
  selisih: number | null;
  catatan: string | null;
  mutasiBaru: number;
  bukuBelumCocok: number;
  jumlahMutasi: number;
  status: StatusRekon;
};


/** Selisih ≤ Rp 1 dianggap cocok (pembulatan). */
export const cocokNominal = (a: number, b: number) => Math.abs(a - b) < 1;

function nominalKas(baris: BarisBuku) {
  return baris.debit - baris.credit;
}

async function bacaMutasiAkun(accountCode: string, periode?: string) {
  try {
    const syarat = [eq(mutasiBank.accountCode, accountCode)];
    if (periode) {
      const { mulai, akhir } = rentangPeriode(periode);
      syarat.push(gte(mutasiBank.date, mulai), lt(mutasiBank.date, akhir));
    }
    return await db.select().from(mutasiBank).where(and(...syarat)).orderBy(asc(mutasiBank.date), asc(mutasiBank.id));
  } catch (error) {
    if (tabelBelumAda(error)) return [];
    throw error;
  }
}

async function bacaSaldoBank(periode: string) {
  try {
    return await db.select().from(rekonsiliasiBank).where(eq(rekonsiliasiBank.periode, periode));
  } catch (error) {
    if (tabelBelumAda(error)) return [];
    throw error;
  }
}

export async function migrasiPembukuanSiap() {
  try {
    await db.select({ p: rekonsiliasiBank.periode }).from(rekonsiliasiBank).limit(1);
    return true;
  } catch (error) {
    if (tabelBelumAda(error)) return false;
    throw error;
  }
}

/** Ringkasan rekonsiliasi semua akun kas/bank untuk satu periode. */
export async function ringkasanRekonsiliasi(periode: string, baris?: BarisBuku[]): Promise<RingkasanRekonAkun[]> {
  const [akunList, semua, saldoBankRows] = await Promise.all([daftarAkunKasBank(), baris ? Promise.resolve(baris) : bacaSemuaBarisJurnal(), bacaSaldoBank(periode)]);
  const hasil: RingkasanRekonAkun[] = [];
  for (const akun of akunList) {
    const milik = semua.filter((b) => b.accountCode === akun.code);
    const sebelum = milik.filter((b) => b.periode < periode);
    const dalam = milik.filter((b) => b.periode === periode);
    const saldoAwalBuku = sebelum.reduce((s, b) => s + nominalKas(b), 0);
    const masukBuku = dalam.reduce((s, b) => s + Math.max(nominalKas(b), 0), 0);
    const keluarBuku = dalam.reduce((s, b) => s + Math.max(-nominalKas(b), 0), 0);
    const saldoBuku = saldoAwalBuku + masukBuku - keluarBuku;
    const mutasi = await bacaMutasiAkun(akun.code, periode);
    const dicocokkan = new Set(mutasi.filter((m) => m.status === "cocok" && m.journalId).map((m) => m.journalId!));
    const rekon = saldoBankRows.find((r) => r.accountCode === akun.code);
    const saldoBank = rekon ? Number(rekon.saldoBank) : null;
    const selisih = saldoBank == null ? null : Math.round((saldoBank - saldoBuku) * 100) / 100;
    const mutasiBaru = mutasi.filter((m) => m.status === "baru").length;
    const bukuBelumCocok = mutasi.length > 0 ? dalam.filter((b) => !dicocokkan.has(b.journalId)).length : 0;
    let status: StatusRekon;
    if (saldoBank == null) status = dalam.length === 0 && Math.abs(saldoBuku) < 1 ? "tidak-ada-transaksi" : "belum-diisi";
    else status = cocokNominal(saldoBank, saldoBuku) && mutasiBaru === 0 ? "cocok" : "selisih";
    hasil.push({ akun, saldoAwalBuku, masukBuku, keluarBuku, saldoBuku, saldoBank, selisih, catatan: rekon?.catatan ?? null, mutasiBaru, bukuBelumCocok, jumlahMutasi: mutasi.length, status });
  }
  return hasil;
}

/** Detail satu akun: transaksi buku & mutasi bank di periode itu, plus calon pasangan. */
export async function detailRekonsiliasi(accountCode: string, periode: string) {
  const [semua, mutasiSemua] = await Promise.all([bacaSemuaBarisJurnal(), bacaMutasiAkun(accountCode)]);
  const milik = semua.filter((b) => b.accountCode === accountCode);
  const terpakai = new Map(mutasiSemua.filter((m) => m.status === "cocok" && m.journalId).map((m) => [m.journalId!, m.id]));
  const buku: BarisBukuKas[] = milik
    .filter((b) => b.periode === periode)
    .map((b) => ({ journalId: b.journalId, tanggal: kunciTanggal(b.date), keterangan: b.description, referenceId: b.referenceId, nominal: nominalKas(b), mutasiId: terpakai.get(b.journalId) ?? null }));

  // Calon pasangan diambil dari semua buku akun ini (bisa beda bulan ±3 hari), yang belum terpakai.
  const bebas = milik.filter((b) => !terpakai.has(b.journalId));
  const { mulai, akhir } = rentangPeriode(periode);
  const mutasi: BarisMutasiTampil[] = mutasiSemua
    .filter((m) => m.date >= mulai && m.date < akhir)
    .map((m) => ({
      id: m.id,
      tanggal: kunciTanggal(new Date(m.date)),
      keterangan: m.description,
      nominal: Number(m.amount),
      saldo: m.balance == null ? null : Number(m.balance),
      status: m.status,
      journalId: m.journalId,
      calon:
        m.status === "baru"
          ? bebas
              .filter((b) => cocokNominal(nominalKas(b), Number(m.amount)))
              .map((b) => ({ b, jarak: Math.abs(b.date.getTime() - new Date(m.date).getTime()) }))
              .sort((x, y) => x.jarak - y.jarak)
              .slice(0, 5)
              .map(({ b }) => ({ journalId: b.journalId, tanggal: kunciTanggal(b.date), keterangan: b.description }))
          : [],
    }));
  return { buku, mutasi };
}

/**
 * Cocokkan otomatis mutasi "baru" dengan jurnal akun yang sama: nominal sama, tanggal selisih ≤ 3 hari,
 * satu jurnal hanya untuk satu mutasi. Mengembalikan jumlah yang berhasil dicocokkan.
 */
export async function cocokkanOtomatis(accountCode: string) {
  const [semua, mutasiSemua] = await Promise.all([bacaSemuaBarisJurnal(), bacaMutasiAkun(accountCode)]);
  const milik = semua.filter((b) => b.accountCode === accountCode);
  const terpakai = new Set(mutasiSemua.filter((m) => m.status === "cocok" && m.journalId).map((m) => m.journalId!));
  const batas = await batasTutupBuku();
  let jumlah = 0;
  for (const m of mutasiSemua.filter((x) => x.status === "baru" && !periodeTerkunci(periodeDari(x.date), batas))) {
    const waktu = new Date(m.date).getTime();
    const pilihan = milik
      .filter((b) => !terpakai.has(b.journalId) && cocokNominal(nominalKas(b), Number(m.amount)))
      .map((b) => ({ b, jarak: Math.abs(b.date.getTime() - waktu) }))
      .filter((x) => x.jarak <= TOLERANSI_HARI * SEHARI + SEHARI / 2)
      .sort((x, y) => x.jarak - y.jarak)[0];
    if (!pilihan) continue;
    await db.update(mutasiBank).set({ status: "cocok", journalId: pilihan.b.journalId }).where(eq(mutasiBank.id, m.id));
    terpakai.add(pilihan.b.journalId);
    jumlah++;
  }
  return jumlah;
}

/** Simpan mutasi hasil impor. Baris yang sama persis (impor ulang rekening koran yang sama) dilewati. */
export async function simpanMutasi(accountCode: string, baris: BarisMutasi[], userId: number) {
  const hitung = new Map<string, number>();
  const data = baris.map((b) => {
    const dasar = `${accountCode}|${b.date}|${b.amount.toFixed(2)}|${b.description.trim().toLowerCase()}|${b.balance ?? ""}`;
    const ke = (hitung.get(dasar) ?? 0) + 1;
    hitung.set(dasar, ke);
    return {
      accountCode,
      date: new Date(`${b.date}T12:00:00+07:00`),
      description: b.description,
      amount: b.amount,
      balance: b.balance,
      status: "baru",
      importKey: createHash("sha256").update(`${dasar}|${ke}`).digest("hex").slice(0, 40),
      createdBy: userId,
      createdAt: new Date(),
    };
  });
  if (data.length === 0) return { baru: 0, sudahAda: 0 };
  const ada = new Set(
    (await db.select({ k: mutasiBank.importKey }).from(mutasiBank).where(inArray(mutasiBank.importKey, data.map((d) => d.importKey)))).map((r) => r.k),
  );
  const baru = data.filter((d) => !ada.has(d.importKey));
  for (let i = 0; i < baru.length; i += 100) await db.insert(mutasiBank).values(baru.slice(i, i + 100));
  return { baru: baru.length, sudahAda: data.length - baru.length };
}
