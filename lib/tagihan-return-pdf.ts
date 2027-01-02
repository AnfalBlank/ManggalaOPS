import jsPDF, { GState } from "jspdf";
import autoTable from "jspdf-autotable";

import { tampilkanPdf, type Kop } from "@/lib/dokumen-pdf";
import { kakiSurat, kopSurat, muatLogo, pitaAtas } from "@/lib/pdf-kop";
import { drawSignatureAndStamp, preloadSignatureStamp } from "@/lib/pdf-signature";

// Tagihan return investasi bulanan. Gaya sama dengan PDF tagihan (invoice) biasa, tanpa PPN.

export type TagihanReturnPdf = {
  nomor: string;
  tanggal: string; // YYYY-MM-DD tanggal surat
  jatuhTempo: string;
  klien: string;
  kontak?: string | null;
  alamat?: string | null;
  namaInvestasi: string;
  pokok: number;
  persen: number;
  /** Baris yang ditagih: periode ini + tunggakan periode sebelumnya. */
  baris: { keterangan: string; periode: string; nominal: number }[];
  lunas?: boolean;
  rekening?: { bank: string; atasNama: string; nomor: string };
  catatan?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
};

type JsPdfAutoTable = jsPDF & { lastAutoTable?: { finalY?: number } };

const rupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const tanggalPanjang = (t: string) => {
  const [y, m, d] = t.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};

const BAWAH = 272;

export async function buatTagihanReturnPdf(data: TagihanReturnPdf, kop: Kop) {
  const doc = new jsPDF("p", "mm", "a4");
  const [ttd, logo] = await Promise.all([preloadSignatureStamp({ signatureImageUrl: data.signatureImageUrl, stampImageUrl: data.stampImageUrl }), muatLogo()]);
  const companyName = kop.companyName || "PT. Manggala Utama Indonesia";
  const kopLengkap = { ...kop, companyName };
  const halamanBaru = () => {
    doc.addPage();
    return 22;
  };
  const tulis = (teks: string, x: number, y: number, lebar: number, lh = 4.5) => {
    const lines = doc.splitTextToSize(teks, lebar) as string[];
    doc.text(lines, x, y);
    return y + lines.length * lh;
  };

  const awal = kopSurat(doc, kopLengkap, logo, { judul: "TAGIHAN RETURN INVESTASI", nomor: data.nomor });

  // ===== KEPADA + DETAIL =====
  doc.setTextColor(20, 41, 68);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("DITAGIHKAN KEPADA", 14, awal);
  doc.text("DETAIL TAGIHAN", 126, awal);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  let kiriY = awal + 7;
  for (const teks of [data.klien, data.kontak ? `Up. ${data.kontak}` : null, data.alamat || "Di tempat"]) {
    if (!teks) continue;
    kiriY = tulis(teks, 14, kiriY, 104, 5);
  }
  let kananY = awal + 7;
  for (const [label, nilai] of [
    ["Nomor", data.nomor],
    ["Tanggal", tanggalPanjang(data.tanggal)],
    ["Jatuh Tempo", tanggalPanjang(data.jatuhTempo)],
    ["Return", `${data.persen}% per bulan`],
  ] as [string, string][]) {
    doc.setFont("helvetica", "bold");
    doc.text(label, 126, kananY);
    doc.setFont("helvetica", "normal");
    doc.text(`: ${nilai}`, 150, kananY);
    kananY += 5.5;
  }

  // ===== PEMBUKA =====
  let y = Math.max(kiriY + 5, kananY + 4);
  doc.setFontSize(9.5);
  doc.setTextColor(0);
  y = tulis("Dengan hormat,", 14, y, 182);
  y += 1;
  y = tulis(
    `Sehubungan dengan penempatan dana investasi ${companyName} (${data.namaInvestasi}) dengan nilai pokok ${rupiah(data.pokok)} dan return ${data.persen}% per bulan, bersama ini kami sampaikan tagihan return investasi dengan rincian sebagai berikut:`,
    14,
    y,
    182,
  );
  y += 3;

  // ===== TABEL =====
  const total = data.baris.reduce((s, b) => s + b.nominal, 0);
  autoTable(doc, {
    startY: y,
    head: [["No", "Keterangan", "Periode", "Jumlah"]],
    body: data.baris.map((b, i) => [String(i + 1), b.keterangan, b.periode, rupiah(b.nominal)]),
    foot: [["", "", "Total tagihan", rupiah(total)]],
    showFoot: "lastPage",
    theme: "grid",
    margin: { left: 14, right: 14, top: 22, bottom: 20 },
    styles: { font: "helvetica", fontSize: 9, cellPadding: 2.2, valign: "middle", lineColor: [100, 100, 100], lineWidth: 0.15 },
    headStyles: { fillColor: [19, 70, 122], textColor: [255, 255, 255], halign: "center", fontStyle: "bold" },
    footStyles: { fillColor: [232, 240, 250], textColor: [20, 41, 68], fontStyle: "bold" },
    columnStyles: { 0: { halign: "center", cellWidth: 10 }, 1: { cellWidth: "auto" }, 2: { halign: "center", cellWidth: 52 }, 3: { halign: "right", cellWidth: 34 } },
  });
  y = ((doc as JsPdfAutoTable).lastAutoTable?.finalY ?? y) + 8;

  // ===== PEMBAYARAN + CATATAN =====
  if (y + 40 > BAWAH) y = halamanBaru();
  const rek = data.rekening ?? { bank: "Bank Mandiri", atasNama: companyName, nomor: "1660 0070 95094" };
  doc.setTextColor(20, 41, 68);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Informasi Pembayaran", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Transfer ke:", 14, y);
  y += 4;
  doc.setFont("helvetica", "bold");
  doc.text(rek.bank, 14, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.text(`a.n. ${rek.atasNama}`, 14, y);
  y += 4;
  doc.text(`Rek: ${rek.nomor}`, 14, y);
  y += 7;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Catatan", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const catatan = [
    `Mohon pembayaran paling lambat ${tanggalPanjang(data.jatuhTempo)}.`,
    "Mohon mencantumkan nomor tagihan pada keterangan transfer.",
    "Nilai return dihitung dari sisa pokok investasi yang belum dikembalikan.",
    ...(data.catatan ?? "").split("\n").map((c) => c.trim()).filter(Boolean),
  ];
  for (const c of catatan) {
    const lines = doc.splitTextToSize(`• ${c}`, 110) as string[];
    if (y + lines.length * 4.5 > BAWAH) y = halamanBaru();
    doc.text(lines, 16, y);
    y += lines.length * 4.5;
  }

  // ===== TANDA TANGAN =====
  y += 8;
  if (y + 50 > BAWAH) y = halamanBaru();
  const signX = 135;
  doc.setFontSize(9.5);
  doc.setTextColor(20, 41, 68);
  doc.text(tanggalPanjang(data.tanggal), signX, y);
  y += 6;
  doc.text("Hormat kami,", signX, y);
  drawSignatureAndStamp(doc, signX - 5, y + 10, ttd.signatureB64, ttd.stampB64);
  y += 35;
  doc.setFont("helvetica", "bold");
  doc.text(data.signatoryName || companyName, signX, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  if (data.signatoryTitle) doc.text(data.signatoryTitle, signX, y);

  pitaAtas(doc);
  kakiSurat(doc, kopLengkap);
  if (data.lunas) {
    for (let i = 1; i <= doc.getNumberOfPages(); i++) {
      doc.setPage(i);
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.14 }));
      doc.setTextColor(16, 128, 80);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(96);
      doc.text("LUNAS", 105, 175, { align: "center", angle: 35 });
      doc.restoreGraphicsState();
    }
  }

  tampilkanPdf(doc, `${data.nomor.replace(/[/.]/g, "-")}.pdf`);
}
