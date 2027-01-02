import jsPDF from "jspdf";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { drawSignatureAndStamp, preloadSignatureStamp } from "@/lib/pdf-signature";
import { tampilkanPdf } from "@/lib/dokumen-pdf";
import { kakiSurat, kopSurat, muatLogo } from "@/lib/pdf-kop";

type ReceiptPdfData = {
  id: string;
  client: string;
  amount: number;
  description: string;
  companyName?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyAddress?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
  /** Tanggal kwitansi; kosong = hari ini. */
  tanggal?: Date | null;
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
};

function toWordsId(value: number) {
  const words = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];

  const spell = (n: number): string => {
    if (n < 12) return words[n];
    if (n < 20) return `${spell(n - 10)} Belas`;
    if (n < 100) return `${spell(Math.floor(n / 10))} Puluh ${spell(n % 10)}`.trim();
    if (n < 200) return `Seratus ${spell(n - 100)}`.trim();
    if (n < 1000) return `${spell(Math.floor(n / 100))} Ratus ${spell(n % 100)}`.trim();
    if (n < 2000) return `Seribu ${spell(n - 1000)}`.trim();
    if (n < 1000000) return `${spell(Math.floor(n / 1000))} Ribu ${spell(n % 1000)}`.trim();
    if (n < 1000000000) return `${spell(Math.floor(n / 1000000))} Juta ${spell(n % 1000000)}`.trim();
    return `${spell(Math.floor(n / 1000000000))} Miliar ${spell(n % 1000000000)}`.trim();
  };

  return `${spell(Math.round(value)).replace(/\s+/g, " ").trim()} Rupiah`;
}

export const generateKwitansiPDF = async (paymentData: ReceiptPdfData) => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [148, 210],
  });

  const [sigStamp, logo] = await Promise.all([
    preloadSignatureStamp({ signatureImageUrl: paymentData.signatureImageUrl, stampImageUrl: paymentData.stampImageUrl }),
    muatLogo(),
  ]);

  const amountInWords = toWordsId(paymentData.amount);
  // `id` = nomor kwitansi tersimpan: lama "KWT-PAY-0005", baru "0017/MUI/KW/XI/2026".
  const receiptNumber = paymentData.id.includes("/") || paymentData.id.startsWith("KWT-") ? paymentData.id : `KWT-${paymentData.id}`;
  const nomorPembayaran = paymentData.id.replace(/^KWT-/, "");
  const today = format(paymentData.tanggal ?? new Date(), "dd MMMM yyyy", { locale: localeId });
  const companyName = paymentData.companyName || "PT. Manggala Utama Indonesia";
  const companyEmail = paymentData.companyEmail || "admin@manggala-utama.id";
  const companyPhone = paymentData.companyPhone || "+62 878-8424-1703";
  const companyAddress = paymentData.companyAddress || "Jakarta";
  const signatoryName = paymentData.signatoryName || "Muhammad Hidayat";
  const signatoryTitle = paymentData.signatoryTitle || "Direktur";

  const dottedLine = (x1: number, x2: number, y: number) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.2);
    for (let x = x1; x < x2; x += 2.2) {
      doc.line(x, y, Math.min(x + 1, x2), y);
    }
  };

  // Kop seragam (lib/pdf-kop.ts) dengan judul di tengah + nomor kwitansi.
  const kop = { companyName, companyEmail, companyPhone, companyAddress };
  const s = kopSurat(doc, kop, logo, { judul: "Kwitansi Pembayaran", nomor: receiptNumber, ringkas: true });

  const labelX = 16;
  const colonX = 50;
  const valueX = 54;
  const kananPenuh = 194;
  const kananSempit = 132;
  const signatureX = 146;

  const baris = (label: string, nilai: string, y: number, kanan: number, tebal = false) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(0);
    doc.text(label, labelX, y);
    doc.text(":", colonX, y);
    doc.setFont("helvetica", tebal ? "bold" : "normal");
    const lines = doc.splitTextToSize(nilai, kanan - valueX) as string[];
    doc.text(lines, valueX, y);
    const akhir = y + (lines.length - 1) * 4.2;
    dottedLine(valueX, kanan, akhir + 1.2);
    return akhir;
  };

  let y = s + 1;
  y = baris("Telah terima dari", paymentData.client, y, kananPenuh) + 8;
  y = baris("Uang sejumlah", formatCurrency(paymentData.amount), y, kananPenuh, true) + 8;
  y = baris("Terbilang", amountInWords, y, kananPenuh) + 8;
  const ySign = y - 2;
  y = baris("Untuk pembayaran", paymentData.description, y, kananSempit) + 10;

  // Kotak nominal di kiri bawah.
  doc.setFillColor(236, 244, 255);
  doc.setDrawColor(19, 70, 122);
  doc.setLineWidth(0.4);
  doc.roundedRect(labelX, y - 5.5, 62, 10, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(19, 70, 122);
  doc.text(formatCurrency(paymentData.amount), labelX + 31, y + 1.2, { align: "center" });

  // Tanda tangan di kanan.
  doc.setTextColor(0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(today, signatureX, ySign);
  doc.text("Penerima,", signatureX, ySign + 5);
  drawSignatureAndStamp(doc, signatureX - 2, ySign + 6, sigStamp.signatureB64, sigStamp.stampB64);
  doc.setFont("helvetica", "bold");
  doc.text(signatoryName, signatureX, ySign + 26);
  doc.setLineWidth(0.2);
  doc.setDrawColor(0);
  doc.line(signatureX, ySign + 27.2, 194, ySign + 27.2);
  doc.setFont("helvetica", "normal");
  doc.text(signatoryTitle, signatureX, ySign + 31.5);

  kakiSurat(doc, kop);

  tampilkanPdf(doc, `Kwitansi_${nomorPembayaran.replace(/\//g, "-")}.pdf`);
};
