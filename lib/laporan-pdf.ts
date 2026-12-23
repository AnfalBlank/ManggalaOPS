import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import type { Kop } from "@/lib/dokumen-pdf";

export type BarisLaporan = Record<string, string | number | null | undefined>;

export type OpsiLaporanPdf = {
  judul: string;
  periode: string; // mis. "1 Jan 2026 s/d 23 Des 2026"
  filter?: string[]; // mis. ["Klien: PT X", "Status: Lunas"]
  ringkasan?: [string, string][]; // kotak angka di atas tabel
  rows: BarisLaporan[];
  kolomUang?: string[]; // kolom yang ditulis sebagai Rupiah & rata kanan
  kolomAngka?: string[]; // angka biasa, rata kanan
  // Baris penutup tabel (jumlah, selisih, dll). Label mengisi kolom-kolom kiri sampai kolom nilai pertama.
  barisAkhir?: { label: string; nilai: BarisLaporan }[];
  sorotBarisTerakhir?: boolean; // beri latar biru muda ke baris penutup terakhir (mis. PPN yang disetor)
  kop?: Kop;
  namaFile: string;
};

// Spasi tak-putus dari Intl diganti spasi biasa supaya aman di font bawaan PDF.
const rupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n).replace(/\s/g, " ");
const tanggalIso = /^\d{4}-\d{2}-\d{2}$/;
const tanggal = (s: string) => new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${s}T00:00:00`));

function sel(nilai: unknown, uang: boolean) {
  if (nilai === null || nilai === undefined || nilai === "") return "-";
  if (typeof nilai === "number") return uang ? rupiah(nilai) : nilai.toLocaleString("id-ID");
  const s = String(nilai);
  return (tanggalIso.test(s) ? tanggal(s) : s).replace(/\u00a0/g, " ");
}

// Laporan tabel generik: kop perusahaan, judul, periode & filter yang dipakai, ringkasan, tabel, nomor halaman.
export function unduhLaporanPdf(o: OpsiLaporanPdf) {
  const kolom = o.rows.length ? Object.keys(o.rows[0]) : [];
  const lebar = kolom.length > 5;
  const doc = new jsPDF(lebar ? "l" : "p", "mm", "a4");
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const kanan = W - 14;
  const namaPt = o.kop?.companyName || "PT. Manggala Utama Indonesia";

  // Kop
  doc.setFillColor(14, 77, 146);
  doc.rect(0, 0, W, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(20, 41, 68);
  doc.text(namaPt, 14, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100);
  const alamat = [o.kop?.companyAddress, [o.kop?.companyPhone, o.kop?.companyEmail].filter(Boolean).join(" • ")].filter(Boolean) as string[];
  alamat.forEach((a, i) => doc.text(a, 14, 21 + i * 4.2));
  doc.setFontSize(8);
  doc.text(`Dibuat ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(new Date())}`, kanan, 16, { align: "right" });
  doc.setDrawColor(215, 221, 228);
  doc.line(14, 30, kanan, 30);

  // Judul, periode, filter
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(20, 41, 68);
  doc.text(o.judul, 14, 39);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(60);
  doc.text(`Periode: ${o.periode}`, 14, 45);
  let y = 45;
  const filter = (o.filter ?? []).filter(Boolean);
  const teksFilter = doc.splitTextToSize(`Filter: ${filter.length ? filter.join("  •  ") : "tanpa filter (semua data)"}`, kanan - 14);
  doc.text(teksFilter, 14, y + 5);
  y += 5 + teksFilter.length * 4.5;

  // Ringkasan
  if (o.ringkasan?.length) {
    y += 2;
    const n = o.ringkasan.length;
    const gap = 3;
    const w = (kanan - 14 - gap * (n - 1)) / n;
    o.ringkasan.forEach(([label, nilai], i) => {
      const x = 14 + i * (w + gap);
      doc.setFillColor(243, 246, 250);
      doc.setDrawColor(226, 230, 238);
      doc.roundedRect(x, y, w, 15, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(90);
      doc.text(label, x + 3, y + 5.5);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(20, 41, 68);
      doc.text(doc.splitTextToSize(nilai, w - 6)[0], x + 3, y + 11.5);
    });
    y += 15;
  }

  const uang = new Set(o.kolomUang ?? []);
  const angka = new Set(o.kolomAngka ?? []);
  const kanankan = (k: string) => uang.has(k) || angka.has(k);

  if (o.rows.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.setTextColor(110);
    doc.text("Tidak ada data untuk periode dan filter ini.", 14, y + 10);
  } else {
    const body = o.rows.map((r) => kolom.map((k) => sel(r[k], uang.has(k))));
    const adaNilai = (v: unknown) => v !== undefined && v !== null && v !== "";
    const akhir = (o.barisAkhir ?? []).map(({ label, nilai }) => {
      const mulai = Math.max(1, kolom.findIndex((k) => adaNilai(nilai[k])));
      return { label, mulai, isi: kolom.map((k, i) => (i >= mulai && adaNilai(nilai[k]) ? sel(nilai[k], uang.has(k)) : "")) };
    });
    const foot = akhir.length
      ? akhir.map((r) => [{ content: r.label, colSpan: r.mulai, styles: { halign: "left" as const } }, ...r.isi.slice(r.mulai)])
      : undefined;

    // Lebar minimal kolom supaya isinya gak pecah ke baris kedua:
    // kolom angka selalu; kolom teks cuma kalau isinya pendek (tanggal, jenis, nomor). Teks panjang (nama, keterangan) yang dilipat.
    doc.setFontSize(8.5);
    const PADDING = 2 * 2.2 + 1;
    const lebarIsi = (i: number, tebal: boolean) => {
      doc.setFont("helvetica", tebal ? "bold" : "normal");
      const teks = [...body.map((r) => r[i]), ...akhir.map((r) => r.isi[i])].filter(Boolean) as string[];
      return teks.length ? Math.max(...teks.map((s) => doc.getTextWidth(s))) : 0;
    };
    const gayaKolom = Object.fromEntries(
      kolom.map((k, i) => {
        if (kanankan(k)) return [i, { halign: "right" as const, minCellWidth: lebarIsi(i, true) + PADDING }];
        const w = lebarIsi(i, false);
        return [i, w > 0 && w <= 34 ? { minCellWidth: w + PADDING } : {}];
      }),
    );
    const bernilaiMinus = (row: number, col: number) => {
      const v = o.rows[row]?.[kolom[col]];
      return typeof v === "number" && v < 0;
    };
    autoTable(doc, {
      startY: y + 5,
      margin: { left: 14, right: 14, bottom: 16 },
      theme: "grid",
      rowPageBreak: "avoid",
      head: [kolom],
      body,
      foot,
      showFoot: "lastPage",
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2.2, lineColor: [226, 230, 238], lineWidth: 0.15, textColor: [35, 35, 35], valign: "top" },
      headStyles: { fillColor: [14, 77, 146], textColor: [255, 255, 255], fontStyle: "bold" },
      footStyles: { fillColor: [238, 241, 246], textColor: [20, 41, 68], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [249, 250, 252] },
      columnStyles: gayaKolom,
      didParseCell: (d) => {
        if (d.section === "head" && kanankan(kolom[d.column.index])) d.cell.styles.halign = "right";
        if (d.section === "foot" && d.column.index > 0 && kanankan(kolom[d.column.index])) d.cell.styles.halign = "right";
        // Angka minus (rugi, margin minus) ditulis merah.
        if (d.section === "body" && kanankan(kolom[d.column.index]) && bernilaiMinus(d.row.index, d.column.index)) d.cell.styles.textColor = [180, 35, 24];
        // Baris penutup terakhir (mis. PPN yang disetor) diberi latar biru muda supaya menonjol.
        if (o.sorotBarisTerakhir && d.section === "foot" && d.row.index === akhir.length - 1) d.cell.styles.fillColor = [222, 233, 250];
      },
    });
  }
  // Nomor halaman
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    doc.text(`${namaPt} • ${o.judul}`, 14, H - 8);
    doc.text(`Halaman ${i} dari ${total}`, kanan, H - 8, { align: "right" });
  }

  doc.save(o.namaFile.endsWith(".pdf") ? o.namaFile : `${o.namaFile}.pdf`);
}
