import { eq } from "drizzle-orm";

import { db } from "@/db";
import { accounts, rekonsiliasiBank } from "@/db/schema";
import { getAccountMapping } from "@/lib/account-mapping";
import { ValidationError } from "@/lib/api-helpers";
import { bacaSemuaBarisJurnal, type BarisBuku } from "@/lib/buku-kas";
import { hapusJurnal, simpanJurnal } from "@/lib/jurnal";
import { daftarAkunKasBank } from "@/lib/kas-bank";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";

// Penyesuaian saldo: menyamakan saldo di buku dengan kondisi sebenarnya per tanggal tertentu.
// - Rekening kas/bank dan piutang usaha: diisi saldo aktualnya, selisihnya dijurnal.
// - Modal: boleh diisi nilai yang benar. Kalau diisi, sisa selisih masuk ke Laba ditahan; kalau tidak, semua selisih masuk ke Modal.
// Jurnal penyesuaian selalu seimbang.

export const AWALAN_PENYESUAIAN = "penyesuaian:";
export const AKUN_LABA_DITAHAN = { code: "3003", name: "Laba Ditahan", type: "Equity", normalBalance: "Credit" } as const;

export type JenisBaris = "kas" | "piutang";
export type BarisPenyesuaian = { code: string; name: string; jenis: JenisBaris; saldoBuku: number; aktual: number | null; selisih: number };
export type InfoModal = { code: string; name: string; saldoBuku: number; aktual: number | null };

export function tanggalValid(t: unknown): t is string {
  return typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(new Date(`${t}T12:00:00+07:00`).getTime());
}

const akhirHari = (t: string) => new Date(`${t}T23:59:59.999+07:00`);
const tengahHari = (t: string) => new Date(`${t}T12:00:00+07:00`);
const bulat = (n: number) => Math.round(n * 100) / 100;

/** true kalau tanggal adalah hari terakhir bulannya. */
export function akhirBulan(t: string) {
  const besok = new Date(`${t}T12:00:00Z`);
  besok.setUTCDate(besok.getUTCDate() + 1);
  return besok.getUTCDate() === 1;
}

/**
 * Baris jurnal penyesuaian (murni, bisa diuji).
 * selisihAset: plus → debit akun itu, minus → kredit.
 * selisihModal: null → seluruh penyeimbang ke Modal; angka → Modal dikoreksi sebesar itu (plus = bertambah/kredit), sisanya ke akunPenampung.
 */
export function susunJurnalPenyesuaian(
  selisihAset: { code: string; selisih: number }[],
  akunModal: string,
  selisihModal: number | null = null,
  akunPenampung: string = AKUN_LABA_DITAHAN.code,
) {
  const baris = selisihAset
    .map((s) => ({ code: s.code, nilai: bulat(s.selisih) }))
    .filter((s) => Math.abs(s.nilai) >= 0.5)
    .map((s) => ({ accountCode: s.code, debit: s.nilai > 0 ? s.nilai : 0, credit: s.nilai < 0 ? -s.nilai : 0 }));
  // Ekuitas harus naik (kredit) sebesar kenaikan aset bersih.
  const naik = bulat(baris.reduce((t, b) => t + b.debit - b.credit, 0));
  const ekuitas = (code: string, nilai: number) => {
    if (Math.abs(nilai) >= 0.5) baris.push({ accountCode: code, debit: nilai < 0 ? -nilai : 0, credit: nilai > 0 ? nilai : 0 });
  };
  if (selisihModal === null) ekuitas(akunModal, naik);
  else {
    ekuitas(akunModal, bulat(selisihModal));
    ekuitas(akunPenampung, bulat(naik - selisihModal));
  }
  return baris;
}

function saldoSampai(baris: BarisBuku[], code: string, batas: number, kecuali: string) {
  return baris.reduce((s, b) => (b.accountCode === code && b.referenceId !== kecuali && b.date.getTime() <= batas ? s + b.debit - b.credit : s), 0);
}

/** Saldo buku sampai akhir tanggal (tanpa penyesuaian tanggal itu sendiri) + penyesuaian yang sudah ada. */
export async function hitungPenyesuaian(tanggal: string) {
  const ref = AWALAN_PENYESUAIAN + tanggal;
  const [kasBank, baris, mapping, akunSemua] = await Promise.all([daftarAkunKasBank(), bacaSemuaBarisJurnal(), getAccountMapping(), db.select({ code: accounts.code, name: accounts.name }).from(accounts)]);
  const nama = new Map(akunSemua.map((a) => [a.code, a.name]));
  const batas = akhirHari(tanggal).getTime();
  const lama = baris.filter((b) => b.referenceId === ref);
  const koreksi = (code: string) => lama.filter((b) => b.accountCode === code).reduce((s, b) => s + b.debit - b.credit, 0);

  const daftar: { code: string; name: string; jenis: JenisBaris }[] = [
    ...kasBank.map((a) => ({ code: a.code, name: a.name, jenis: "kas" as const })),
    { code: mapping.receivable, name: nama.get(mapping.receivable) ?? "Piutang Usaha", jenis: "piutang" },
  ];
  const hasil: BarisPenyesuaian[] = daftar.map((a) => {
    const saldoBuku = saldoSampai(baris, a.code, batas, ref);
    const k = koreksi(a.code);
    return { ...a, saldoBuku, aktual: lama.length ? saldoBuku + k : null, selisih: k };
  });

  // Modal ditampilkan sebagai saldo kredit (positif = modal).
  const akunModal = mapping.equity || "3001";
  const modalBuku = -saldoSampai(baris, akunModal, batas, ref);
  const modalDiatur = lama.some((b) => b.accountCode === AKUN_LABA_DITAHAN.code);
  const modal: InfoModal = { code: akunModal, name: nama.get(akunModal) ?? "Modal", saldoBuku: modalBuku, aktual: modalDiatur ? modalBuku - koreksi(akunModal) : null };

  return { tanggal, sudahAda: lama.length > 0, baris: hasil, modal };
}

async function pastikanAkunLabaDitahan() {
  const ada = await db.query.accounts.findFirst({ where: eq(accounts.code, AKUN_LABA_DITAHAN.code) });
  if (!ada) await db.insert(accounts).values({ ...AKUN_LABA_DITAHAN });
}

/**
 * Simpan (atau perbarui) penyesuaian per tanggal.
 * aktual: kode akun → saldo aktual (akun yang tidak diisi dianggap sudah benar).
 * modalAktual: nilai Modal yang benar, atau null kalau Modal dibiarkan menyerap selisih.
 */
export async function simpanPenyesuaian(tanggal: string, aktual: Record<string, number>, modalAktual: number | null = null) {
  if (!tanggalValid(tanggal)) throw new ValidationError("Tanggal tidak valid");
  if (tengahHari(tanggal).getTime() > Date.now()) throw new ValidationError("Tanggal penyesuaian tidak boleh di masa depan");
  await pastikanPeriodeTerbuka(tengahHari(tanggal));

  const { baris, modal } = await hitungPenyesuaian(tanggal);
  const kenal = new Set(baris.map((b) => b.code));
  for (const kode of Object.keys(aktual)) if (!kenal.has(kode)) throw new ValidationError(`Akun ${kode} tidak bisa disesuaikan di sini`);

  const selisih = baris.map((b) => ({ code: b.code, selisih: b.code in aktual ? aktual[b.code] - b.saldoBuku : 0 }));
  const selisihModal = modalAktual === null ? null : modalAktual - modal.saldoBuku;
  const jurnal = susunJurnalPenyesuaian(selisih, modal.code, selisihModal);
  if (jurnal.some((b) => b.accountCode === AKUN_LABA_DITAHAN.code)) await pastikanAkunLabaDitahan();

  const ref = AWALAN_PENYESUAIAN + tanggal;
  if (jurnal.length === 0) await hapusJurnal(ref);
  else await simpanJurnal({ referenceId: ref, date: tengahHari(tanggal), description: "Penyesuaian saldo ke saldo aktual", baris: jurnal });

  // Kalau tanggalnya akhir bulan, saldo aktual rekening = saldo rekening koran bulan itu → rekonsiliasi langsung terisi.
  if (akhirBulan(tanggal)) {
    const periode = tanggal.slice(0, 7);
    const kodeKas = new Set(baris.filter((b) => b.jenis === "kas").map((b) => b.code));
    for (const [accountCode, saldoBank] of Object.entries(aktual)) {
      if (!kodeKas.has(accountCode)) continue;
      const nilai = { accountCode, periode, saldoBank, catatan: "Dari penyesuaian saldo aktual", updatedAt: new Date() };
      await db.insert(rekonsiliasiBank).values(nilai).onConflictDoUpdate({ target: [rekonsiliasiBank.accountCode, rekonsiliasiBank.periode], set: { saldoBank, updatedAt: nilai.updatedAt } });
    }
  }
  return { baris: jurnal };
}
