import jsPDF, { GState } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { drawSignatureAndStamp, preloadSignatureStamp } from "@/lib/pdf-signature";

// PDF ditampilkan di panel kanan halaman yang sama (components/layout/panel-pdf.tsx), bukan tab baru.
// Panel dipasang di AppShell; di luar AppShell (mis. halaman login) jatuh ke tab baru / unduh.
export const EVENT_PANEL_PDF = "manggala:panel-pdf";
export type PesanPanelPdf = { status: "memuat" } | { status: "siap"; url: string; filename: string } | { status: "batal" };

let panelTerpasang = false;
export function daftarPanelPdf(terpasang: boolean) {
  panelTerpasang = terpasang;
}

function kirimKePanel(pesan: PesanPanelPdf) {
  window.dispatchEvent(new CustomEvent<PesanPanelPdf>(EVENT_PANEL_PDF, { detail: pesan }));
}

// Dipanggil di klik tombol sebelum PDF selesai dibikin: panel langsung kebuka dengan tanda "menyiapkan".
export function siapkanTab() {
  if (panelTerpasang) kirimKePanel({ status: "memuat" });
}

export function batalkanTab() {
  if (panelTerpasang) kirimKePanel({ status: "batal" });
}

export function tampilkanPdf(doc: jsPDF, filename: string) {
  const blob = doc.output("blob");
  const url = URL.createObjectURL(new File([blob], filename, { type: "application/pdf" }));
  if (panelTerpasang) {
    kirimKePanel({ status: "siap", url, filename });
    return; // panel yang membuang URL saat ditutup/diganti
  }
  const tab = window.open(url, "_blank");
  if (!tab) doc.save(filename);
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
}

// Buka file upload (nota/PO klien) di panel yang sama. URL server, bukan blob.
export function tampilkanBerkas(url: string, filename: string) {
  const alamat = url.replace(/^\/uploads\//, "/api/uploads/");
  if (panelTerpasang) {
    kirimKePanel({ status: "siap", url: alamat, filename });
    return;
  }
  window.open(alamat, "_blank");
}

export type Kop = {
  companyName?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyAddress?: string | null;
};

type JsPdfWithLastAutoTable = jsPDF & { lastAutoTable?: { finalY?: number } };

const rupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const romawi = (m: number) => ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][m - 1] || "I";
export const nomorSurat = (id: number, jenis: string, tanggal: Date) => `${String(id).padStart(4, "0")}/MUI/${jenis}/${romawi(tanggal.getMonth() + 1)}/${tanggal.getFullYear()}`;
export type PoSupplierPdf = {
  id: number;
  code?: string; // nomor surat tersimpan (0001/MUI/PO/…)
  date: Date;
  supplierName: string;
  supplierContact?: string | null;
  supplierPhone?: string | null;
  supplierAddress?: string | null;
  expectedDate?: Date | null;
  paymentTerms?: string | null;
  notes?: string | null;
  subtotal: number;
  tax: number;
  total: number;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
  items: { description: string; qty: number; unit: string; unitPrice: number; amount: number }[];
};

/** mode "lihat" = buka di panel/tab, "unduh" = simpan file, "berkas" = kembalikan File (untuk dibagikan). */
export async function buatPoSupplierPdf(data: PoSupplierPdf, kop: Kop, opsi: { mode?: "lihat" | "unduh"; draf?: boolean } = {}) {
  const mode = opsi.mode ?? "lihat";
  if (mode === "lihat") siapkanTab();
  try {
    await susunPoSupplierPdf(data, kop, opsi.draf, mode);
  } catch (e) {
    if (mode === "lihat") batalkanTab();
    throw e;
  }
}

export async function berkasPoSupplierPdf(data: PoSupplierPdf, kop: Kop, draf?: boolean): Promise<File> {
  return (await susunPoSupplierPdf(data, kop, draf, "berkas")) as File;
}

// Format surat, sama dengan surat penawaran: kop, nomor/perihal, kepada, pembuka, tabel, catatan, penutup, TTD kita.
async function susunPoSupplierPdf(data: PoSupplierPdf, kop: Kop, draf: boolean | undefined, mode: "lihat" | "unduh" | "berkas"): Promise<File | void> {
  const doc = new jsPDF("p", "mm", "a4");
  const nomor = data.code?.includes("/") ? data.code : nomorSurat(data.id, "PO", data.date);
  const companyName = kop.companyName || "PT. Manggala Utama Indonesia";
  const companyEmail = kop.companyEmail || "admin@manggala-utama.id";
  const companyPhone = kop.companyPhone || "+62 878-8424-1703";
  const companyAddress = kop.companyAddress || "Jakarta";
  const tanggal = (d: Date) => format(d, "dd MMMM yyyy", { locale: localeId });
  const BAWAH = 280;
  const halamanBaru = () => {
    doc.addPage();
    return 22;
  };
  const tulis = (teks: string, x: number, y: number, lebar: number, lh = 4.5) => {
    const lines = doc.splitTextToSize(teks, lebar);
    doc.text(lines, x, y);
    return y + lines.length * lh;
  };

  const ttd = await preloadSignatureStamp({ signatureImageUrl: data.signatureImageUrl, stampImageUrl: data.stampImageUrl });

  // ===== KOP =====
  doc.setFont("helvetica", "bold");
  doc.setTextColor(19, 70, 122);
  doc.setFontSize(20);
  doc.text(companyName, 14, 22);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(90);
  doc.setFontSize(8.3);
  doc.text("IT Solutions • Procurement • Software Development • Infrastructure", 14, 28);
  doc.text(`${companyAddress} • ${companyPhone} • ${companyEmail}`, 14, 33);
  doc.setDrawColor(160);
  doc.setLineWidth(0.3);
  doc.line(14, 38, 196, 38);

  // ===== NOMOR SURAT =====
  doc.setTextColor(0);
  doc.setFontSize(10);
  const infoY = 46;
  const info: [string, string][] = [
    ["Nomor", nomor],
    ["Tanggal", tanggal(data.date)],
    ["Lampiran", "-"],
    ["Perihal", "Purchase Order (Pemesanan Barang)"],
  ];
  info.forEach(([label, nilai], i) => {
    const fy = infoY + i * 6;
    doc.text(label, 14, fy);
    doc.text(":", 36, fy);
    doc.text(nilai, 40, fy);
  });

  // ===== KEPADA =====
  let y = infoY + info.length * 6 + 8;
  doc.text("Kepada Yth.", 14, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  y = tulis(data.supplierName, 14, y, 120, 5);
  doc.setFont("helvetica", "normal");
  if (data.supplierContact) y = tulis(`Up. ${data.supplierContact}`, 14, y, 120, 5);
  if (data.supplierAddress) y = tulis(data.supplierAddress, 14, y, 120, 5);
  if (data.supplierPhone) y = tulis(`Telp. ${data.supplierPhone}`, 14, y, 120, 5);
  if (!data.supplierAddress) {
    doc.text("Di tempat", 14, y);
    y += 5;
  }
  y += 5;
  doc.text("Dengan hormat,", 14, y);
  y += 7;

  // ===== PEMBUKA =====
  doc.setFontSize(9.5);
  y = tulis(`Bersama surat ini, kami ${companyName} bermaksud melakukan pemesanan barang kepada ${data.supplierName} dengan rincian sebagai berikut:`, 14, y, 182);
  y += 4;

  // ===== TABEL =====
  autoTable(doc, {
    startY: y,
    head: [["No", "Nama Barang", "Jml", "Satuan", "Harga Satuan", "Jumlah Harga"]],
    body: data.items.map((i, n) => [String(n + 1), i.description, String(i.qty), i.unit || "Unit", rupiah(i.unitPrice), rupiah(i.amount)]),
    foot: [
      ["", "", "", "", "Subtotal", rupiah(data.subtotal)],
      ["", "", "", "", "PPN", rupiah(data.tax)],
      ["", "", "", "", "Total", rupiah(data.total)],
    ],
    showFoot: "lastPage",
    theme: "grid",
    margin: { left: 14, right: 14, top: 22, bottom: 18 },
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2, valign: "middle", lineColor: [100, 100, 100], lineWidth: 0.15, overflow: "linebreak" },
    headStyles: { fillColor: [255, 235, 59], textColor: [0, 0, 0], halign: "center", fontStyle: "bold", fontSize: 8.5 },
    bodyStyles: { fillColor: [255, 253, 240], textColor: [0, 0, 0] },
    footStyles: { fillColor: [198, 239, 206], textColor: [0, 0, 0], fontStyle: "bold" },
    columnStyles: { 0: { halign: "center", cellWidth: 10 }, 1: { cellWidth: "auto" }, 2: { halign: "center", cellWidth: 12 }, 3: { halign: "center", cellWidth: 14 }, 4: { halign: "right", cellWidth: 28 }, 5: { halign: "right", cellWidth: 28 } },
  });
  y = ((doc as JsPdfWithLastAutoTable).lastAutoTable?.finalY ?? y) + 8;

  // ===== CATATAN / KETERANGAN =====
  const catatan = [
    data.expectedDate ? `Barang dikirim paling lambat tanggal ${tanggal(data.expectedDate)}.` : "",
    data.paymentTerms ? `Pembayaran: ${data.paymentTerms}.` : "",
    ...(data.notes ?? "").split("\n").map((b) => b.replace(/^[-•*]\s*/, "").trim()),
    "Mohon cantumkan nomor PO ini pada surat jalan dan invoice.",
    "Barang yang tidak sesuai spesifikasi pesanan akan kami kembalikan.",
  ].filter(Boolean);
  if (y + 18 > BAWAH) y = halamanBaru();
  doc.setFont("helvetica", "bolditalic");
  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.text("Catatan / Keterangan", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  for (const c of catatan) {
    const lines = doc.splitTextToSize(c, 174);
    if (y + lines.length * 4.5 > BAWAH) y = halamanBaru();
    doc.text("•", 18, y);
    doc.text(lines, 22, y);
    y += lines.length * 4.5 + 0.8;
  }

  // ===== PENUTUP =====
  y += 3;
  if (y + 12 > BAWAH) y = halamanBaru();
  y = tulis("Demikian Purchase Order ini kami sampaikan. Mohon konfirmasi penerimaan PO ini kepada kami. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.", 14, y, 182);

  // ===== TANDA TANGAN (pihak kita saja) =====
  y += 8;
  if (y + 40 > BAWAH) y = halamanBaru();
  const signX = 140;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Best Regards,", signX, y);
  drawSignatureAndStamp(doc, signX - 5, y + 2, ttd.signatureB64, ttd.stampB64);
  y += 22;
  doc.setFont("helvetica", "bold");
  doc.text(data.signatoryName || companyName, signX, y);
  y += 4.5;
  doc.setFont("helvetica", "normal");
  doc.text("Procurement", signX, y);
  y += 4.5;
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(companyName, signX, y);

  // ===== PITA ATAS/BAWAH + TANDA AIR DRAF di semua halaman =====
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFillColor(19, 70, 122);
    doc.rect(0, 0, 210, 8, "F");
    doc.setFillColor(47, 128, 237);
    doc.rect(0, 8, 210, 3.5, "F");
    doc.setFillColor(19, 70, 122);
    doc.rect(0, 287, 210, 10, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(`${companyName}  •  ${companyEmail}  •  ${companyAddress}`, 14, 292.5);
    doc.text(`Halaman ${i} dari ${n}`, 196, 292.5, { align: "right" });
    if (draf) {
      // PO belum terbit: jangan dikirim ke supplier sebagai PO resmi.
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.12 }));
      doc.setTextColor(120, 130, 145);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(96);
      doc.text("DRAF", 105, 175, { align: "center", angle: 35 });
      doc.restoreGraphicsState();
    }
  }

  const namaFile = `${nomor.replace(/\//g, "-")}${draf ? "-DRAF" : ""}.pdf`;
  if (mode === "berkas") return new File([doc.output("blob")], namaFile, { type: "application/pdf" });
  if (mode === "unduh") return void doc.save(namaFile);
  tampilkanPdf(doc, namaFile);
}
