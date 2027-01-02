import { getAccountMapping } from "@/lib/account-mapping";
import { bacaSemuaBarisJurnal, perJurnal, type BarisBuku } from "@/lib/buku-kas";
import { daftarAkunKasBank, semuaAkun } from "@/lib/kas-bank";
import { geserPeriode, labelPeriode, periodeDari } from "@/lib/periode-kunci";

// Laporan arus kas (metode langsung) per bulan, dari jurnal yang menyentuh akun kas/bank.
// Pindah dana antar rekening sendiri tidak dihitung sebagai masuk/keluar.

export type KategoriArus =
  | "customer"
  | "pendapatan-lain"
  | "modal-masuk"
  | "proyek"
  | "operasional"
  | "pajak"
  | "bank"
  | "prive"
  | "saldo-awal"
  | "koreksi"
  | "investasi"
  | "return-investasi"
  | "lain";

export const LABEL_KATEGORI_ARUS: Record<KategoriArus, string> = {
  customer: "Pembayaran dari customer",
  "pendapatan-lain": "Bunga & pendapatan lain",
  "modal-masuk": "Setoran modal",
  proyek: "Belanja proyek & supplier",
  operasional: "Biaya operasional kantor",
  pajak: "Pajak",
  bank: "Biaya bank",
  prive: "Penarikan pemilik",
  "saldo-awal": "Saldo awal pembukuan",
  koreksi: "Koreksi saldo ke saldo aktual",
  investasi: "Investasi ke klien / pengembalian pokok",
  "return-investasi": "Return investasi",
  lain: "Lain-lain",
};

export type BulanArusKas = {
  periode: string;
  label: string;
  saldoAwal: number;
  masuk: number;
  keluar: number;
  bersih: number;
  saldoAkhir: number;
  rincianMasuk: { kategori: KategoriArus; label: string; nilai: number }[];
  rincianKeluar: { kategori: KategoriArus; label: string; nilai: number }[];
  perAkun: { code: string; name: string; saldoAwal: number; masuk: number; keluar: number; saldoAkhir: number }[];
};

export type KesehatanKas = {
  status: "sehat" | "waspada" | "bahaya";
  judul: string;
  poin: string[];
  rataKeluar3Bulan: number;
  bulanBertahan: number | null;
};

export async function hitungArusKas(periodeAkhir: string, jumlahBulan = 12, baris?: BarisBuku[]) {
  const [semua, kasBank, akun, mapping] = await Promise.all([baris ? Promise.resolve(baris) : bacaSemuaBarisJurnal(), daftarAkunKasBank(), semuaAkun(), getAccountMapping()]);
  const kodeKas = new Set(kasBank.map((a) => a.code));
  const tipe = new Map(akun.map((a) => [a.code, a.type]));
  const jurnal = perJurnal(semua);

  // Kategori satu jurnal dari sisi lawan (akun selain kas/bank).
  function kategori(daftar: BarisBuku[], masuk: boolean): KategoriArus {
    const ref = daftar[0].referenceId ?? "";
    if (ref === "opening_balance") return "saldo-awal";
    if (ref.startsWith("penyesuaian:")) return "koreksi";
    if (ref.startsWith("payment:")) return "customer";
    const lawan = daftar.filter((b) => !kodeKas.has(b.accountCode)).map((b) => b.accountCode);
    if (lawan.includes("4004")) return "return-investasi";
    if (lawan.includes("1401")) return "investasi";
    if (ref.startsWith("expense:")) return lawan.includes(mapping.projectExpense) ? "proyek" : "operasional";
    if (lawan.includes("5003")) return "bank";
    if (lawan.some((c) => c === "2101" || c === "1301")) return "pajak";
    if (lawan.includes("3002")) return "prive";
    if (lawan.some((c) => tipe.get(c) === "Equity")) return masuk ? "modal-masuk" : "prive";
    if (lawan.includes(mapping.receivable)) return masuk ? "customer" : "lain";
    if (lawan.some((c) => tipe.get(c) === "Revenue")) return masuk ? "pendapatan-lain" : "lain";
    if (lawan.includes(mapping.projectExpense) || lawan.includes(mapping.liability)) return "proyek";
    if (lawan.some((c) => tipe.get(c) === "Expense")) return "operasional";
    return "lain";
  }

  // Arus per jurnal: bersih kas (semua akun kas/bank) — transfer antar rekening jadi 0.
  type Arus = { periode: string; nilai: number; kategori: KategoriArus };
  const arus: Arus[] = [];
  for (const daftar of jurnal.values()) {
    const bersih = daftar.filter((b) => kodeKas.has(b.accountCode)).reduce((s, b) => s + b.debit - b.credit, 0);
    if (Math.abs(bersih) < 0.005) continue;
    arus.push({ periode: daftar[0].periode, nilai: bersih, kategori: kategori(daftar, bersih > 0) });
  }

  const mulai = geserPeriode(periodeAkhir, -(jumlahBulan - 1));
  const bulan: BulanArusKas[] = [];
  for (let i = 0; i < jumlahBulan; i++) {
    const p = geserPeriode(mulai, i);
    const sebelum = semua.filter((b) => kodeKas.has(b.accountCode) && b.periode < p).reduce((s, b) => s + b.debit - b.credit, 0);
    const dalam = arus.filter((a) => a.periode === p);
    const kumpul = (positif: boolean) => {
      const peta = new Map<KategoriArus, number>();
      for (const a of dalam) if (a.nilai > 0 === positif) peta.set(a.kategori, (peta.get(a.kategori) ?? 0) + Math.abs(a.nilai));
      return [...peta.entries()].map(([k, v]) => ({ kategori: k, label: LABEL_KATEGORI_ARUS[k], nilai: v })).sort((x, y) => y.nilai - x.nilai);
    };
    const rincianMasuk = kumpul(true);
    const rincianKeluar = kumpul(false);
    const masuk = rincianMasuk.reduce((s, r) => s + r.nilai, 0);
    const keluar = rincianKeluar.reduce((s, r) => s + r.nilai, 0);
    const perAkun = kasBank.map((a) => {
      const milik = semua.filter((b) => b.accountCode === a.code);
      const awal = milik.filter((b) => b.periode < p).reduce((s, b) => s + b.debit - b.credit, 0);
      const d = milik.filter((b) => b.periode === p);
      const m = d.reduce((s, b) => s + Math.max(b.debit - b.credit, 0), 0);
      const k = d.reduce((s, b) => s + Math.max(b.credit - b.debit, 0), 0);
      return { code: a.code, name: a.name, saldoAwal: awal, masuk: m, keluar: k, saldoAkhir: awal + m - k };
    });
    bulan.push({ periode: p, label: labelPeriode(p), saldoAwal: sebelum, masuk, keluar, bersih: masuk - keluar, saldoAkhir: sebelum + masuk - keluar, rincianMasuk, rincianKeluar, perAkun });
  }
  return { bulan, kesehatan: nilaiKesehatan(bulan) };
}

/** Penilaian sederhana kesehatan kas di bulan terakhir laporan. */
export function nilaiKesehatan(bulan: BulanArusKas[]): KesehatanKas {
  const akhir = bulan.at(-1);
  if (!akhir) return { status: "waspada", judul: "Belum ada data", poin: [], rataKeluar3Bulan: 0, bulanBertahan: null };
  const tiga = bulan.slice(-3);
  // Saldo awal pembukuan bukan uang keluar/masuk operasional, jadi tidak dihitung di rata-rata.
  const keluarOperasi = (b: BulanArusKas) => b.rincianKeluar.filter((r) => r.kategori !== "saldo-awal").reduce((s, r) => s + r.nilai, 0);
  const rataKeluar3Bulan = tiga.reduce((s, b) => s + keluarOperasi(b), 0) / Math.max(tiga.length, 1);
  const bulanBertahan = rataKeluar3Bulan > 0 ? akhir.saldoAkhir / rataKeluar3Bulan : null;
  const minusBeruntun = tiga.filter((b) => b.bersih < 0).length;
  const poin: string[] = [];
  let skor = 0;
  if (akhir.saldoAkhir < 0) {
    poin.push("Saldo kas di buku minus. Hampir pasti ada uang masuk yang belum dicatat, atau pengeluaran salah akun. Cek rekonsiliasi bank.");
    skor += 3;
  }
  if (akhir.bersih < 0) {
    poin.push(`Bulan ${akhir.label} uang keluar lebih besar dari uang masuk.`);
    skor += 1;
  } else if (akhir.masuk > 0) poin.push(`Bulan ${akhir.label} uang masuk lebih besar dari uang keluar.`);
  if (minusBeruntun >= 2) {
    poin.push(`${minusBeruntun} dari 3 bulan terakhir arus kasnya minus.`);
    skor += 1;
  }
  if (bulanBertahan != null) {
    const teks = bulanBertahan >= 1 ? `${bulanBertahan.toFixed(1).replace(".", ",")} bulan` : "kurang dari 1 bulan";
    poin.push(`Dengan rata-rata pengeluaran 3 bulan terakhir, saldo kas sekarang cukup untuk ${teks}.`);
    if (bulanBertahan < 1) skor += 2;
    else if (bulanBertahan < 3) skor += 1;
  }
  const status = skor >= 3 ? "bahaya" : skor >= 1 ? "waspada" : "sehat";
  const judul = status === "sehat" ? "Arus kas sehat" : status === "waspada" ? "Arus kas perlu diperhatikan" : "Arus kas mengkhawatirkan";
  return { status, judul, poin, rataKeluar3Bulan, bulanBertahan };
}

export function periodeSekarang() {
  return periodeDari(new Date());
}
