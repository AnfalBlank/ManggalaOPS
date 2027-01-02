import { asc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { expenses } from "@/db/schema";
import type { AppRole } from "@/lib/auth";
import { bacaSemuaBarisJurnal } from "@/lib/buku-kas";
import type { DataDashboard } from "@/lib/dashboard-data";
import { getInvoices } from "@/lib/data";
import { daftarAkunKasBank } from "@/lib/kas-bank";
import { kunciTanggal, selisihHari } from "@/lib/masa-berlaku";
import { getDaftarJanjiBayar, getRingkasanPenagihan } from "@/lib/penagihan";
import { batasTutupBuku, geserPeriode, labelPeriode, rentangPeriode } from "@/lib/periode-kunci";
import { daftarInvestasi, migrasiInvestasiSiap } from "@/lib/investasi";
import { getClientPoList } from "@/lib/po";
import { migrasiPembukuanSiap, ringkasanRekonsiliasi } from "@/lib/rekonsiliasi";
import { getUtangSupplier } from "@/lib/utang-supplier";

// To-do per user di Beranda. Diturunkan otomatis dari data (bukan dicatat manual): begitu urusannya beres,
// tugasnya hilang sendiri. Disaring sesuai peran dan diurutkan dari yang paling mendesak.

export type JenisTugas = "tagih" | "bank" | "buku" | "bayar" | "jual" | "proyek";

export type Tugas = {
  kunci: string;
  judul: string;
  keterangan: string;
  href: string;
  jenis: JenisTugas;
  skor: number; // makin besar makin mendesak (0–100)
  mendesak: boolean;
  nilai?: number;
};

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

function aman<T>(janji: Promise<T>, cadangan: T): Promise<T> {
  return janji.catch((error) => {
    console.error("[tugas]", error instanceof Error ? error.message : error);
    return cadangan;
  });
}

async function tugasKeuangan(hariIni: string): Promise<Tugas[]> {
  const tugas: Tugas[] = [];
  const tanggalHari = Number(hariIni.slice(8, 10));
  const bulanIni = hariIni.slice(0, 7);
  const bulanLalu = geserPeriode(bulanIni, -1);

  const [tagihan, janji, utang, po, siap, batas] = await Promise.all([
    aman(getInvoices(), []),
    aman(getDaftarJanjiBayar(50), []),
    aman(getUtangSupplier(), []),
    aman(getClientPoList(), []),
    aman(migrasiPembukuanSiap(), false),
    aman(batasTutupBuku(), null),
  ]);

  // 1. Janji bayar customer yang jatuh hari ini / sudah lewat.
  for (const j of janji) {
    const lewat = selisihHari(j.tanggal, hariIni);
    if (lewat < 0) continue;
    tugas.push({
      kunci: `janji-${j.invoiceId}`,
      judul: lewat === 0 ? `Cek pembayaran janji hari ini: ${j.clientName}` : `Janji bayar ${j.clientName} lewat ${lewat} hari`,
      keterangan: `${j.nomor} · sisa ${rp(j.sisa)}. Cek mutasi rekening; kalau belum masuk, hubungi lagi.`,
      href: `/invoices?q=${encodeURIComponent(j.nomor)}`,
      jenis: "tagih",
      skor: lewat === 0 ? 80 : 86,
      mendesak: true,
      nilai: j.sisa,
    });
  }
  const adaJanji = new Set(janji.map((j) => j.invoiceId));

  // 2. Tagihan lewat jatuh tempo & termin yang segera jatuh tempo.
  const belumLunas = tagihan.filter((t) => t.outstandingAmount > 0.5 && t.status !== "Cancelled" && t.status !== "Paid");
  const termin = await aman(getRingkasanPenagihan(belumLunas.map((t) => t.id), new Map(belumLunas.map((t) => [t.id, t.amountPaid]))), new Map());
  const telat: Tugas[] = [];
  for (const t of belumLunas) {
    if (adaJanji.has(t.id)) continue;
    const r = termin.get(t.id);
    const jatuh = r?.terminBerikut?.dueDate ?? (t.dueDate ? kunciTanggal(new Date(t.dueDate)) : null);
    if (!jatuh) continue;
    const hari = selisihHari(jatuh, hariIni);
    const label = r?.terminBerikut ? `${r.terminBerikut.label} ` : "";
    const sisa = r?.terminBerikut?.sisa ?? t.outstandingAmount;
    if (hari > 0) {
      telat.push({
        kunci: `telat-${t.id}`,
        judul: `Tagih ${t.clientName}: ${label}telat ${hari} hari`,
        keterangan: `${t.code} · sisa ${rp(sisa)}${r?.jumlahCatatan ? "" : " · belum ada catatan penagihan"}`,
        href: `/invoices?q=${encodeURIComponent(t.code)}`,
        jenis: "tagih",
        // Makin lama & makin besar nilainya, makin mendesak.
        skor: Math.min(82, 56 + Math.min(hari, 90) / 6 + Math.min(sisa / 10_000_000, 10)),
        mendesak: hari >= 30,
        nilai: sisa,
      });
    } else if (hari >= -7) {
      tugas.push({
        kunci: `segera-${t.id}`,
        judul: `${label}${t.clientName} jatuh tempo ${hari === 0 ? "hari ini" : `${-hari} hari lagi`}`,
        keterangan: `${t.code} · ${rp(sisa)}. Kirim pengingat sebelum jatuh tempo.`,
        href: `/invoices?q=${encodeURIComponent(t.code)}`,
        jenis: "tagih",
        skor: hari >= -3 ? 58 : 44,
        mendesak: false,
        nilai: sisa,
      });
    }
  }

  // Tagihan telat bisa banyak: 5 yang paling mendesak tampil sendiri, sisanya digabung jadi satu tugas.
  telat.sort((a, b) => b.skor - a.skor || (b.nilai ?? 0) - (a.nilai ?? 0));
  tugas.push(...telat.slice(0, 5));
  const sisaTelat = telat.slice(5);
  if (sisaTelat.length > 0) {
    const total = sisaTelat.reduce((s, t) => s + (t.nilai ?? 0), 0);
    tugas.push({
      kunci: "telat-lainnya",
      judul: `${sisaTelat.length} tagihan lain lewat jatuh tempo`,
      keterangan: `Total ${rp(total)}. Hubungi klien, catat hasilnya, atau cek apakah sebenarnya sudah dibayar tapi belum dicatat.`,
      href: "/invoices?type=Overdue",
      jenis: "tagih",
      skor: 66,
      mendesak: true,
      nilai: total,
    });
  }

  // 3. PO klien yang barangnya sudah terkirim tapi belum ditagih (lupa ditagih).
  for (const p of po) {
    if (p.posisi !== "Terkirim, belum ditagih" && p.posisi !== "Ditagih sebagian") continue;
    tugas.push({
      kunci: `belum-tagih-${p.id}`,
      judul: p.posisi === "Ditagih sebagian" ? `Tagih sisa PO ${p.poNumber} (${p.clientName})` : `Buat tagihan PO ${p.poNumber} (${p.clientName})`,
      keterangan: "Barang/jasa sudah dikirim, tagihannya belum lengkap.",
      href: `/po/${p.id}`,
      jenis: "tagih",
      skor: 74,
      mendesak: true,
      nilai: p.value,
    });
  }

  // 4. Utang ke supplier yang jatuh tempo.
  for (const u of utang) {
    if (u.hariLewat < -7) continue;
    tugas.push({
      kunci: `utang-${u.id}`,
      judul: u.hariLewat > 0 ? `Bayar ${u.supplier}: telat ${u.hariLewat} hari` : `Bayar ${u.supplier} ${u.hariLewat === 0 ? "hari ini" : `dalam ${-u.hariLewat} hari`}`,
      keterangan: `${u.nomor} · sisa ${rp(u.sisa)}`,
      href: "/finance",
      jenis: "bayar",
      skor: u.hariLewat > 0 ? 70 : u.hariLewat >= -3 ? 56 : 42,
      mendesak: u.hariLewat > 0,
      nilai: u.sisa,
    });
  }

  // 5. Permintaan pengeluaran yang menunggu persetujuan.
  const menunggu = await aman(db.select({ id: expenses.id, date: expenses.date, amount: expenses.amount }).from(expenses).where(eq(expenses.status, "Pending")).orderBy(asc(expenses.date)), []);
  if (menunggu.length > 0) {
    const tertua = selisihHari(kunciTanggal(new Date(menunggu[0].date)), hariIni);
    tugas.push({
      kunci: "pengeluaran-menunggu",
      judul: `Putuskan ${menunggu.length} permintaan pengeluaran`,
      keterangan: `Total ${rp(menunggu.reduce((s, m) => s + m.amount, 0))}${tertua > 0 ? ` · yang tertua menunggu ${tertua} hari` : ""}. Setujui & bayar, atau tolak.`,
      href: "/finance?q=Menunggu",
      jenis: "bayar",
      skor: tertua > 3 ? 68 : 50,
      mendesak: tertua > 3,
    });
  }

  // 5b. Return investasi ke klien yang belum masuk.
  const investasi = await aman(migrasiInvestasiSiap().then((ok) => (ok ? daftarInvestasi() : [])), []);
  for (const inv of investasi) {
    if (inv.status !== "aktif" || inv.kurangBulan <= 0) continue;
    tugas.push({
      kunci: `investasi-${inv.id}`,
      judul: `Tagih return investasi ${inv.clientName ?? inv.nama}: kurang ${inv.kurangBulan} bulan`,
      keterangan: `${inv.nama} · ${rp(inv.returnPerBulan)} per bulan${inv.returnTerakhir ? ` · terakhir masuk ${inv.returnTerakhir}` : " · belum pernah masuk"}. Kalau sudah masuk rekening, catat lewat Terima return.`,
      href: "/accounting?tab=investasi",
      jenis: "tagih",
      skor: inv.kurangBulan > 1 ? 80 : 62,
      mendesak: inv.kurangBulan > 1,
      nilai: inv.returnPerBulan * inv.kurangBulan,
    });
  }

  // 6. Pembukuan: saldo minus, mutasi belum tercatat, pembayaran belum dicek, rekonsiliasi, tutup buku.
  const baris = await aman(bacaSemuaBarisJurnal(), []);
  const kasBank = await aman(daftarAkunKasBank(), []);
  for (const a of kasBank) {
    const saldo = baris.filter((b) => b.accountCode === a.code).reduce((s, b) => s + b.debit - b.credit, 0);
    if (saldo < -1) {
      tugas.push({
        kunci: `minus-${a.code}`,
        judul: `Saldo ${a.name} di buku minus ${rp(-saldo)}`,
        keterangan: "Tidak mungkin di rekening asli. Ada uang masuk yang belum dicatat atau pengeluaran salah rekening.",
        href: "/accounting?tab=rekonsiliasi",
        jenis: "bank",
        skor: 95,
        mendesak: true,
      });
    }
  }

  if (siap) {
    const mutasiBaru = await aman(
      db.all<{ account_code: string; n: number; tertua: number }>(sql`select account_code, count(*) as n, min(date) as tertua from mutasi_bank where status = 'baru' group by account_code`),
      [],
    );
    for (const m of mutasiBaru) {
      const umur = selisihHari(kunciTanggal(new Date(Number(m.tertua) * 1000)), hariIni);
      const nama = kasBank.find((a) => a.code === m.account_code)?.name ?? m.account_code;
      tugas.push({
        kunci: `mutasi-${m.account_code}`,
        judul: `Catat ${m.n} mutasi ${nama} yang belum tercatat`,
        keterangan: "Ada uang masuk/keluar di rekening yang belum ada catatannya di aplikasi.",
        href: "/accounting?tab=rekonsiliasi",
        jenis: "bank",
        skor: umur > 7 ? 76 : 52,
        mendesak: umur > 7,
      });
    }

    // Pembayaran customer yang belum dicocokkan ke mutasi rekening (di bulan yang belum ditutup).
    const mulaiCek = batas ? rentangPeriode(geserPeriode(batas, 1)).mulai : new Date(0);
    const belumDicek = await aman(
      db.all<{ n: number; total: number; tertua: number }>(
        sql`select count(*) as n, coalesce(sum(p.amount), 0) as total, min(p.date) as tertua from payments p
            join journals j on j.reference_id = 'payment:' || p.id
            where p.date >= ${Math.floor(mulaiCek.getTime() / 1000)}
              and not exists (select 1 from mutasi_bank m where m.journal_id = j.id and m.status = 'cocok')`,
      ),
      [],
    );
    const bd = belumDicek[0];
    if (bd && Number(bd.n) > 0) {
      const umur = selisihHari(kunciTanggal(new Date(Number(bd.tertua) * 1000)), hariIni);
      tugas.push({
        kunci: "bayar-belum-dicek",
        judul: `Cek ${bd.n} pembayaran customer ke mutasi rekening`,
        keterangan: `Total ${rp(Number(bd.total))} tercatat masuk, tapi belum dicocokkan dengan rekening koran. Tempel mutasi bank supaya tercek otomatis.`,
        href: "/accounting?tab=rekonsiliasi",
        jenis: "bank",
        skor: umur > 14 ? 66 : 48,
        mendesak: umur > 14,
        nilai: Number(bd.total),
      });
    }

    // Rekonsiliasi & tutup buku bulan lalu.
    if (!batas || batas < bulanLalu) {
      const target = batas ? geserPeriode(batas, 1) : bulanLalu;
      const rekon = await aman(ringkasanRekonsiliasi(target, baris), []);
      const belum = rekon.filter((r) => r.status === "belum-diisi" || r.status === "selisih");
      if (belum.length > 0) {
        tugas.push({
          kunci: `rekon-${target}`,
          judul: `Rekonsiliasi bank ${labelPeriode(target)}`,
          keterangan: belum.map((r) => (r.status === "belum-diisi" ? `${r.akun.name}: isi saldo rekening koran` : `${r.akun.name}: selisih ${rp(r.selisih ?? 0)}`)).join(" · "),
          href: "/accounting?tab=rekonsiliasi",
          jenis: "buku",
          skor: target < bulanLalu || tanggalHari > 5 ? 78 : 46,
          mendesak: target < bulanLalu || tanggalHari > 5,
        });
      }
      const telatBulan = target < bulanLalu;
      tugas.push({
        kunci: `tutup-${target}`,
        judul: `Tutup buku ${labelPeriode(target)}`,
        keterangan: telatBulan ? `Sudah tertinggal ${selisihBulan(target, bulanLalu) + 1} bulan. Tutup berurutan mulai dari ${labelPeriode(target)}.` : "Setelah rekonsiliasi cocok, tutup buku supaya angkanya terkunci.",
        href: "/accounting?tab=tutup-buku",
        jenis: "buku",
        skor: telatBulan || tanggalHari > 10 ? 72 : 40,
        mendesak: telatBulan || tanggalHari > 10,
      });
    }
  }
  return tugas;
}

function selisihBulan(a: string, b: string) {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

function tugasPenjualan(d: DataDashboard): Tugas[] {
  const tugas: Tugas[] = [];
  for (const q of d.nunggu) {
    // Yang sudah lama kedaluwarsa bukan lagi tugas mendesak; cukup yang akan/baru saja habis.
    if (q.sisaHari == null || q.sisaHari > 3 || q.sisaHari < -14) continue;
    tugas.push({
      kunci: `penawaran-${q.id}`,
      judul: q.sisaHari < 0 ? `Penawaran ${q.clientName} baru kedaluwarsa: perpanjang atau tutup` : `Follow up ${q.clientName}: penawaran berakhir ${q.sisaHari === 0 ? "hari ini" : `${q.sisaHari} hari lagi`}`,
      keterangan: `${q.code} · ${rp(q.total)}`,
      href: `/quotations?q=${encodeURIComponent(q.code)}`,
      jenis: "jual",
      skor: q.sisaHari < 0 ? 42 : q.sisaHari <= 1 ? 64 : 50,
      mendesak: q.sisaHari >= 0 && q.sisaHari <= 1,
      nilai: q.total,
    });
  }
  return tugas;
}

function tugasOperasional(d: DataDashboard, role: AppRole): Tugas[] {
  const tugas: Tugas[] = [];
  for (const p of d.poJalan) {
    if (p.posisi !== "Barang siap, belum dikirim" && p.posisi !== "Belum pesan ke supplier / belum dikirim") continue;
    tugas.push({
      kunci: `po-${p.id}`,
      judul: p.posisi === "Barang siap, belum dikirim" ? `Kirim barang PO ${p.poNumber} (${p.clientName})` : `Pesan barang / kirim PO ${p.poNumber} (${p.clientName})`,
      keterangan: p.posisi,
      href: `/po/${p.id}`,
      jenis: "proyek",
      skor: 48,
      mendesak: false,
      nilai: p.value,
    });
  }
  if (role === "project_manager" || role === "admin") {
    for (const p of d.proyekBerjalan) {
      if (p.sisaHari == null || p.sisaHari > 7) continue;
      if (p.progress >= 100) {
        tugas.push({ kunci: `proyek-${p.id}`, judul: `Proyek ${p.name} sudah 100%: tandai selesai`, keterangan: p.clientName, href: "/projects", jenis: "proyek", skor: 40, mendesak: false });
        continue;
      }
      tugas.push({
        kunci: `proyek-${p.id}`,
        judul: p.sisaHari < 0 ? `Proyek ${p.name} lewat deadline ${-p.sisaHari} hari` : `Deadline proyek ${p.name} ${p.sisaHari === 0 ? "hari ini" : `${p.sisaHari} hari lagi`}`,
        keterangan: `${p.clientName} · progres ${p.progress}%`,
        href: "/projects",
        jenis: "proyek",
        skor: p.sisaHari < 0 ? 70 : p.sisaHari <= 2 ? 62 : 46,
        mendesak: p.sisaHari <= 2,
      });
    }
  }
  return tugas;
}

/** Daftar tugas untuk satu peran, urut paling mendesak dulu. */
export async function getTugas(role: AppRole, d: DataDashboard, now = new Date()): Promise<Tugas[]> {
  const hariIni = kunciTanggal(now);
  const daftar: Tugas[] = [];
  if (role === "admin" || role === "finance") daftar.push(...(await tugasKeuangan(hariIni)));
  if (role === "admin" || role === "sales") daftar.push(...tugasPenjualan(d));
  if (role === "admin" || role === "sales" || role === "project_manager") daftar.push(...tugasOperasional(d, role));
  const unik = new Map(daftar.map((t) => [t.kunci, t]));
  return [...unik.values()].sort((a, b) => Number(b.mendesak) - Number(a.mendesak) || b.skor - a.skor || (b.nilai ?? 0) - (a.nilai ?? 0));
}

