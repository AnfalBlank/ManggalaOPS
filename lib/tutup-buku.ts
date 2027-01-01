import { and, desc, eq, gte, lt } from "drizzle-orm";

import { db } from "@/db";
import { expenses, tutupBuku, users } from "@/db/schema";
import { ValidationError } from "@/lib/api-helpers";
import { hitungArusKas } from "@/lib/arus-kas";
import { bacaSemuaBarisJurnal, jurnalTidakBalance } from "@/lib/buku-kas";
import { batasTutupBuku, geserPeriode, labelPeriode, periodeDari, rentangPeriode, tabelBelumAda } from "@/lib/periode-kunci";
import { ringkasanRekonsiliasi, type RingkasanRekonAkun } from "@/lib/rekonsiliasi";

export type SyaratTutup = { kode: string; label: string; ok: boolean; wajib: boolean; keterangan: string };

export type StatusTutupBuku = {
  periode: string;
  label: string;
  sudahDitutup: boolean;
  batas: string | null;
  bolehTutup: boolean;
  syarat: SyaratTutup[];
  rekon: RingkasanRekonAkun[];
  jumlahTidakBalance: number;
};

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

export async function riwayatTutupBuku() {
  try {
    return await db
      .select({ periode: tutupBuku.periode, ditutupAt: tutupBuku.ditutupAt, oleh: users.name })
      .from(tutupBuku)
      .leftJoin(users, eq(users.id, tutupBuku.ditutupOleh))
      .orderBy(desc(tutupBuku.periode));
  } catch (error) {
    if (tabelBelumAda(error)) return [];
    throw error;
  }
}

export async function statusTutupBuku(periode: string): Promise<StatusTutupBuku> {
  const [baris, batas] = await Promise.all([bacaSemuaBarisJurnal(), batasTutupBuku()]);
  const rekon = await ringkasanRekonsiliasi(periode, baris);
  const sekarang = periodeDari(new Date());
  const sudahDitutup = batas != null && periode <= batas;
  const tidakBalance = jurnalTidakBalance(baris, periode);
  const totalDebit = baris.filter((b) => b.periode <= periode).reduce((s, b) => s + b.debit, 0);
  const totalKredit = baris.filter((b) => b.periode <= periode).reduce((s, b) => s + b.credit, 0);

  const { mulai, akhir } = rentangPeriode(periode);
  const menunggu = await db.select({ id: expenses.id }).from(expenses).where(and(eq(expenses.status, "Pending"), gte(expenses.date, mulai), lt(expenses.date, akhir)));

  const rekonBelum = rekon.filter((r) => r.status === "belum-diisi" || r.status === "selisih");
  const urutOk = batas == null || geserPeriode(batas, 1) === periode;

  const syarat: SyaratTutup[] = [
    {
      kode: "bulan-lewat",
      label: "Bulannya sudah berakhir",
      ok: periode < sekarang,
      wajib: true,
      keterangan: periode < sekarang ? "Sudah lewat." : "Bulan ini belum selesai. Tutup buku dilakukan setelah tanggal terakhir bulan.",
    },
    {
      kode: "urutan",
      label: "Bulan sebelumnya sudah ditutup",
      ok: urutOk,
      wajib: true,
      keterangan: batas == null ? "Ini akan jadi tutup buku pertama. Semua bulan sebelumnya ikut terkunci." : urutOk ? `Terakhir ditutup: ${labelPeriode(batas)}.` : `Terakhir ditutup ${labelPeriode(batas)}. Tutup buku harus berurutan: berikutnya ${labelPeriode(geserPeriode(batas, 1))}.`,
    },
    {
      kode: "balance",
      label: "Jurnal seimbang (debit = kredit)",
      ok: tidakBalance.length === 0 && Math.abs(totalDebit - totalKredit) < 1,
      wajib: true,
      keterangan:
        tidakBalance.length === 0 && Math.abs(totalDebit - totalKredit) < 1
          ? `Total debit = total kredit = ${rp(totalDebit)}.`
          : `${tidakBalance.length} jurnal tidak seimbang; selisih total ${rp(totalDebit - totalKredit)}.`,
    },
    {
      kode: "rekonsiliasi",
      label: "Saldo semua rekening cocok dengan rekening koran",
      ok: rekonBelum.length === 0,
      wajib: true,
      keterangan:
        rekonBelum.length === 0
          ? "Semua akun kas/bank sudah cocok."
          : rekonBelum.map((r) => (r.status === "belum-diisi" ? `${r.akun.name}: saldo rekening koran belum diisi` : `${r.akun.name}: selisih ${rp(r.selisih ?? 0)}${r.mutasiBaru ? `, ${r.mutasiBaru} mutasi belum tercatat` : ""}`)).join("; "),
    },
    {
      kode: "menunggu",
      label: "Tidak ada permintaan pengeluaran yang menggantung",
      ok: menunggu.length === 0,
      wajib: false,
      keterangan: menunggu.length === 0 ? "Tidak ada." : `${menunggu.length} permintaan pengeluaran bertanggal bulan ini masih menunggu persetujuan. Tidak menghalangi tutup buku, tapi sebaiknya diputuskan dulu.`,
    },
  ];

  return {
    periode,
    label: labelPeriode(periode),
    sudahDitutup,
    batas,
    bolehTutup: !sudahDitutup && syarat.every((s) => s.ok || !s.wajib),
    syarat,
    rekon,
    jumlahTidakBalance: tidakBalance.length,
  };
}

export async function tutupPeriode(periode: string, userId: number) {
  const status = await statusTutupBuku(periode);
  if (status.sudahDitutup) throw new ValidationError(`${status.label} sudah ditutup.`);
  if (!status.bolehTutup) {
    const gagal = status.syarat.filter((s) => s.wajib && !s.ok).map((s) => `${s.label}: ${s.keterangan}`);
    throw new ValidationError(`Belum bisa tutup buku ${status.label}. ${gagal.join(" ")}`);
  }
  const { bulan } = await hitungArusKas(periode, 1);
  const b = bulan[0];
  const ringkasan = {
    saldoAwal: b?.saldoAwal ?? 0,
    masuk: b?.masuk ?? 0,
    keluar: b?.keluar ?? 0,
    saldoAkhir: b?.saldoAkhir ?? 0,
    akun: status.rekon.map((r) => ({ code: r.akun.code, saldoBuku: r.saldoBuku, saldoBank: r.saldoBank })),
  };
  await db.insert(tutupBuku).values({ periode, ditutupAt: new Date(), ditutupOleh: userId, ringkasan: JSON.stringify(ringkasan) });
  return ringkasan;
}

/** Buka kembali hanya bulan terakhir yang ditutup, supaya urutan tetap rapi. */
export async function bukaPeriode(periode: string) {
  const batas = await batasTutupBuku();
  if (batas !== periode) {
    throw new ValidationError(batas ? `Yang bisa dibuka kembali hanya bulan terakhir yang ditutup (${labelPeriode(batas)}).` : "Belum ada bulan yang ditutup.");
  }
  await db.delete(tutupBuku).where(eq(tutupBuku.periode, periode));
}
