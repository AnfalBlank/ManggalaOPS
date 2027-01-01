import { sql } from "drizzle-orm";

import { db } from "@/db";
import { expenses } from "@/db/schema";
import { getInvoices, getLeads, getPayments, getProjects, getQuotations } from "@/lib/data";
import { hitungRentang, PILIHAN_PERIODE, type KodePeriode } from "@/lib/periode-dashboard";
import { getClientPoList } from "@/lib/po";

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = 86_400_000;

export type Angka = { nilai: number; sebelum: number };
export type BulanArus = { kunci: string; label: string; labelPanjang: string; masuk: number; keluar: number; laba: number; dalamPeriode: boolean };
export type TahapAlur = { kunci: string; label: string; jumlah: number; nilai: number; href: string; uang: boolean };
export type UmurPiutang = { kunci: string; label: string; nilai: number; jumlah: number };
export type BarisKlien = { nama: string; nilai: number; jumlah: number };
export type TagihanTelat = { id: number; code: string; clientName: string; sisa: number; hariTelat: number };
export type PenawaranNunggu = { id: number; code: string; clientName: string; total: number; sisaHari: number | null };
export type PoJalan = { id: number; poNumber: string; clientName: string; posisi: string; value: number; jenis: "barang" | "proyek" };
export type Aktivitas = { jenis: "bayar" | "tagihan" | "penawaran" | "po" | "calon"; judul: string; keterangan: string; nilai: number | null; tanggal: string; href: string; uang: boolean };

function waktu(iso: string | null | undefined) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
}

function dalam(iso: string | null | undefined, mulai: Date, akhir: Date) {
  const t = waktu(iso);
  return t !== null && t >= mulai.getTime() && t < akhir.getTime();
}

function jumlah<T>(rows: T[], ambil: (r: T) => number) {
  return rows.reduce((s, r) => s + (Number(ambil(r)) || 0), 0);
}

export async function getDashboardData(kode: KodePeriode) {
  const sekarang = new Date();
  const r = hitungRentang(kode, sekarang);
  const [bayar, tagihan, penawaran, calon, proyek, po, biayaRows] = await Promise.all([
    getPayments(),
    getInvoices(),
    getQuotations(),
    getLeads(),
    getProjects(),
    getClientPoList(),
    db.select({ date: expenses.date, amount: expenses.amount }).from(expenses).where(sql`coalesce(${expenses.status}, 'Approved') = 'Approved'`),
  ]);
  const biaya = biayaRows.map((b) => ({ date: b.date ? new Date(b.date).toISOString() : null, amount: Number(b.amount) || 0 }));

  const diPeriode = <T,>(rows: T[], tgl: (x: T) => string | null | undefined, sebelum = false) =>
    rows.filter((x) => dalam(tgl(x), sebelum ? r.sebelumMulai : r.mulai, sebelum ? r.sebelumAkhir : r.akhir));

  // 12 bulan terakhir buat grafik & garis tren kartu.
  const bulan: BulanArus[] = [];
  for (let i = 11; i >= 0; i--) {
    const awal = new Date(sekarang.getFullYear(), sekarang.getMonth() - i, 1);
    const akhir = new Date(awal.getFullYear(), awal.getMonth() + 1, 1);
    const masuk = jumlah(bayar.filter((b) => dalam(b.date, awal, akhir)), (b) => b.amount);
    const keluar = jumlah(biaya.filter((b) => dalam(b.date, awal, akhir)), (b) => b.amount);
    bulan.push({
      kunci: `${awal.getFullYear()}-${awal.getMonth() + 1}`,
      label: NAMA_BULAN[awal.getMonth()],
      labelPanjang: `${NAMA_BULAN[awal.getMonth()]} ${awal.getFullYear()}`,
      masuk,
      keluar,
      laba: masuk - keluar,
      dalamPeriode: awal < r.akhir && akhir > r.mulai,
    });
  }

  const masuk: Angka = { nilai: jumlah(diPeriode(bayar, (b) => b.date), (b) => b.amount), sebelum: jumlah(diPeriode(bayar, (b) => b.date, true), (b) => b.amount) };
  const keluar: Angka = { nilai: jumlah(diPeriode(biaya, (b) => b.date), (b) => b.amount), sebelum: jumlah(diPeriode(biaya, (b) => b.date, true), (b) => b.amount) };
  const laba: Angka = { nilai: masuk.nilai - keluar.nilai, sebelum: masuk.sebelum - keluar.sebelum };

  // Piutang per hari ini (bukan per periode): umur dihitung dari jatuh tempo.
  const hariIni = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()).getTime();
  const belumLunas = tagihan.filter((t) => t.outstandingAmount > 0.5 && t.status !== "Cancelled");
  const umur: UmurPiutang[] = [
    { kunci: "belum", label: "Belum jatuh tempo", nilai: 0, jumlah: 0 },
    { kunci: "1-30", label: "Telat 1–30 hari", nilai: 0, jumlah: 0 },
    { kunci: "31-60", label: "Telat 31–60 hari", nilai: 0, jumlah: 0 },
    { kunci: "61-90", label: "Telat 61–90 hari", nilai: 0, jumlah: 0 },
    { kunci: "90+", label: "Telat lebih dari 90 hari", nilai: 0, jumlah: 0 },
  ];
  const telat: TagihanTelat[] = [];
  for (const t of belumLunas) {
    const jt = waktu(t.dueDate);
    const hari = jt === null ? 0 : Math.floor((hariIni - jt) / HARI);
    const idx = hari <= 0 ? 0 : hari <= 30 ? 1 : hari <= 60 ? 2 : hari <= 90 ? 3 : 4;
    umur[idx].nilai += t.outstandingAmount;
    umur[idx].jumlah += 1;
    if (hari > 0) telat.push({ id: t.id, code: t.code, clientName: t.clientName, sisa: t.outstandingAmount, hariTelat: hari });
  }
  telat.sort((a, b) => b.sisa - a.sisa);
  const piutang = {
    nilai: jumlah(belumLunas, (t) => t.outstandingAmount),
    jumlah: belumLunas.length,
    lewat: jumlah(telat, (t) => t.sisa),
    jumlahLewat: telat.length,
  };

  // Alur penjualan di periode terpilih.
  const calonP = diPeriode(calon, (c) => c.createdAt);
  const penawaranP = diPeriode(penawaran, (q) => q.date);
  const diterimaP = penawaranP.filter((q) => q.status === "Accepted");
  const poP = diPeriode(po, (p) => p.poDate);
  const tagihanP = diPeriode(tagihan, (t) => t.date).filter((t) => t.status !== "Cancelled");
  const bayarP = diPeriode(bayar, (b) => b.date);
  const alur: TahapAlur[] = [
    { kunci: "calon", label: "Calon klien baru", jumlah: calonP.length, nilai: jumlah(calonP, (c) => c.estimatedValue), href: "/leads", uang: false },
    { kunci: "penawaran", label: "Penawaran dibuat", jumlah: penawaranP.length, nilai: jumlah(penawaranP, (q) => q.total), href: "/quotations", uang: false },
    { kunci: "diterima", label: "Penawaran diterima", jumlah: diterimaP.length, nilai: jumlah(diterimaP, (q) => q.total), href: "/quotations?type=Accepted", uang: false },
    { kunci: "po", label: "PO klien masuk", jumlah: poP.length, nilai: jumlah(poP, (p) => p.value), href: "/po", uang: false },
    { kunci: "tagihan", label: "Tagihan terbit", jumlah: tagihanP.length, nilai: jumlah(tagihanP, (t) => t.total), href: "/invoices", uang: true },
    { kunci: "bayar", label: "Pembayaran masuk", jumlah: bayarP.length, nilai: masuk.nilai, href: "/payments", uang: true },
  ];
  const penawaranSebelum = diPeriode(penawaran, (q) => q.date, true);

  // Klien terbesar: nilai tagihan terbit di periode.
  const perKlien = new Map<string, BarisKlien>();
  for (const t of tagihanP) {
    const k = perKlien.get(t.clientName) ?? { nama: t.clientName, nilai: 0, jumlah: 0 };
    k.nilai += t.total;
    k.jumlah += 1;
    perKlien.set(t.clientName, k);
  }
  const topKlien = [...perKlien.values()].sort((a, b) => b.nilai - a.nilai).slice(0, 5);

  const sudahPo = new Set(po.map((p) => p.quotationId));
  const nunggu: PenawaranNunggu[] = penawaran
    .filter((q) => q.status === "Sent" && !sudahPo.has(q.id))
    .map((q) => {
      const vu = waktu(q.validUntil);
      return { id: q.id, code: q.code, clientName: q.clientName, total: q.total, sisaHari: vu === null ? null : Math.ceil((vu - hariIni) / HARI) };
    })
    .sort((a, b) => (a.sisaHari ?? 9999) - (b.sisaHari ?? 9999));

  const poJalan: PoJalan[] = po
    .filter((p) => !p.selesai)
    .map((p) => ({ id: p.id, poNumber: p.poNumber, clientName: p.clientName, posisi: p.posisi, value: p.value, jenis: p.jenis }));

  const proyekAktif = proyek.filter((p) => p.status === "In Progress");
  const calonSebelum = diPeriode(calon, (c) => c.createdAt, true).length;

  const aktivitas: Aktivitas[] = [
    ...bayar.slice(0, 8).map((b): Aktivitas => ({ jenis: "bayar", judul: `Pembayaran dari ${b.clientName}`, keterangan: `${b.code} · tagihan ${b.invoiceCode}`, nilai: b.amount, tanggal: b.date ?? "", href: `/payments?q=${encodeURIComponent(b.code)}`, uang: true })),
    ...tagihan.slice(0, 8).map((t): Aktivitas => ({ jenis: "tagihan", judul: `Tagihan ke ${t.clientName}`, keterangan: t.code, nilai: t.total, tanggal: t.date ?? "", href: `/invoices?q=${encodeURIComponent(t.code)}`, uang: true })),
    ...penawaran.slice(0, 8).map((q): Aktivitas => ({ jenis: "penawaran", judul: `Penawaran ke ${q.clientName}`, keterangan: q.code, nilai: q.total, tanggal: q.date ?? "", href: `/quotations?q=${encodeURIComponent(q.code)}`, uang: false })),
    ...po.slice(0, 8).map((p): Aktivitas => ({ jenis: "po", judul: `PO masuk dari ${p.clientName}`, keterangan: `PO ${p.poNumber}`, nilai: p.value, tanggal: p.poDate ?? "", href: `/po/${p.id}`, uang: false })),
    ...calon.slice(0, 8).map((c): Aktivitas => ({ jenis: "calon", judul: `Calon klien: ${c.clientName}`, keterangan: c.serviceName ?? "", nilai: c.estimatedValue || null, tanggal: c.createdAt ?? "", href: "/leads", uang: false })),
  ]
    .filter((a) => waktu(a.tanggal) !== null)
    .sort((a, b) => (waktu(b.tanggal) ?? 0) - (waktu(a.tanggal) ?? 0))
    .slice(0, 8);

  return {
    periode: PILIHAN_PERIODE.find((p) => p.kode === kode)!,
    masuk,
    keluar,
    laba,
    piutang,
    penawaran: { jumlah: penawaranP.length, sebelum: penawaranSebelum.length, nilai: jumlah(penawaranP, (q) => q.total) },
    calon: { jumlah: calonP.length, sebelum: calonSebelum },
    po: { jalan: poJalan.length, total: po.length },
    proyek: { aktif: proyekAktif.length, rataProgres: proyekAktif.length ? Math.round(jumlah(proyekAktif, (p) => p.progress) / proyekAktif.length) : 0 },
    bulan,
    alur,
    umur,
    topKlien,
    telat: telat.slice(0, 5),
    nunggu: nunggu.slice(0, 5),
    jumlahNunggu: nunggu.length,
    nilaiNunggu: jumlah(nunggu, (q) => q.total),
    poJalan: poJalan.slice(0, 5),
    proyekBerjalan: proyekAktif
      .map((p) => {
        const dl = waktu(p.deadline);
        return { id: p.id, code: p.code, name: p.name, clientName: p.clientName, progress: p.progress, sisaHari: dl === null ? null : Math.ceil((dl - hariIni) / HARI) };
      })
      .sort((a, b) => (a.sisaHari ?? 99999) - (b.sisaHari ?? 99999))
      .slice(0, 5),
    aktivitas,
  };
}

export type DataDashboard = Awaited<ReturnType<typeof getDashboardData>>;
