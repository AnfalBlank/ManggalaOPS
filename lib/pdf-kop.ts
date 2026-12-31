import type jsPDF from "jspdf";
import { fetchImageBase64 } from "@/lib/pdf-signature";

// Kop & kaki surat yang sama untuk semua PDF (invoice, surat jalan, kwitansi, penawaran, PO supplier, laporan).

export type KopPdf = {
  companyName?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyAddress?: string | null;
};

export const WARNA_NAVY: [number, number, number] = [19, 70, 122];
const WARNA_BIRU: [number, number, number] = [47, 128, 237];
const TAGLINE = "IT Solutions • Procurement • Software Development • Infrastructure";
const LOGO_URL = "/logo-lengkap.png";
const RASIO_LOGO = 1145 / 178;

let cacheLogo: Promise<string | null> | null = null;

/** Logo lengkap perusahaan sebagai data URL; null kalau gagal dimuat (kop jatuh ke teks nama PT). */
export function muatLogo(): Promise<string | null> {
  if (!cacheLogo) {
    cacheLogo = fetchImageBase64(LOGO_URL).then((hasil) => {
      if (!hasil) cacheLogo = null; // coba lagi lain kali
      return hasil;
    });
  }
  return cacheLogo;
}

export function isiKop(kop: KopPdf) {
  return {
    nama: kop.companyName || "PT. Manggala Utama Indonesia",
    email: kop.companyEmail || "admin@manggala-utama.id",
    telp: kop.companyPhone || "+62 878-8424-1703",
    alamat: kop.companyAddress || "Jakarta",
  };
}

/**
 * Gambar kop di halaman aktif. Kembalikan y tempat konten mulai.
 * `judul` (opsional) ditulis di tengah di bawah garis kop, dengan nomor dokumen (atau `keterangan`, mis. periode) di bawahnya.
 * `ringkas` untuk halaman kecil (kwitansi A5): logo & huruf sedikit lebih kecil.
 */
export function kopSurat(doc: jsPDF, kop: KopPdf, logo: string | null, opsi: { judul?: string; nomor?: string; keterangan?: string; ringkas?: boolean } = {}): number {
  const W = doc.internal.pageSize.getWidth();
  const kanan = W - 14;
  const { nama, email, telp, alamat } = isiKop(kop);
  const r = opsi.ringkas ? 0.85 : 1;

  doc.setFillColor(...WARNA_NAVY);
  doc.rect(0, 0, W, 8, "F");
  doc.setFillColor(...WARNA_BIRU);
  doc.rect(0, 8, W, 3.5, "F");

  let y = 14.5;
  const tinggiLogo = 14 * r;
  let adaLogo = false;
  if (logo) {
    try {
      doc.addImage(logo, "PNG", 14, y, tinggiLogo * RASIO_LOGO, tinggiLogo, "logo-perusahaan", "FAST");
      adaLogo = true;
    } catch {
      adaLogo = false;
    }
  }
  if (adaLogo) {
    y += tinggiLogo + 4.5;
  } else {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...WARNA_NAVY);
    doc.setFontSize(19 * r);
    doc.text(nama, 14, y + 7);
    y += 12.5;
  }

  doc.setFont("helvetica", "normal");
  doc.setTextColor(90);
  doc.setFontSize(8.3 * r);
  doc.text(TAGLINE, 14, y);
  y += 4.3 * r;
  doc.text(doc.splitTextToSize(`${alamat} • ${telp} • ${email}`, kanan - 14)[0], 14, y);
  y += 3.5;
  doc.setDrawColor(170);
  doc.setLineWidth(0.3);
  doc.line(14, y, kanan, y);
  y += 7;

  if (opsi.judul) {
    const judul = opsi.judul.toUpperCase();
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...WARNA_NAVY);
    doc.setFontSize(15 * r);
    doc.text(judul, W / 2, y, { align: "center" });
    const lebar = doc.getTextWidth(judul);
    doc.setDrawColor(...WARNA_NAVY);
    doc.setLineWidth(0.4);
    doc.line(W / 2 - lebar / 2, y + 1.3, W / 2 + lebar / 2, y + 1.3);
    y += 5.5;
    const bawahJudul = opsi.nomor ? `No. ${opsi.nomor}` : opsi.keterangan;
    if (bawahJudul) {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(60);
      doc.setFontSize(9.5 * r);
      doc.text(bawahJudul, W / 2, y, { align: "center" });
      y += 4;
    }
    y += 5;
  }

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0);
  doc.setLineWidth(0.2);
  return y;
}

/** Pita bawah + nomor halaman di semua halaman. Panggil paling akhir. */
export function kakiSurat(doc: jsPDF, kop: KopPdf) {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const { nama, email, telp } = isiKop(kop);
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFillColor(...WARNA_NAVY);
    doc.rect(0, H - 10, W, 10, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(`${nama}  •  ${email}  •  ${telp}`, 14, H - 4.5);
    doc.text(`Halaman ${i} dari ${n}`, W - 14, H - 4.5, { align: "right" });
  }
  doc.setTextColor(0);
}

/** Pita atas saja (untuk halaman lanjutan yang tidak memakai kop penuh). */
export function pitaAtas(doc: jsPDF) {
  const W = doc.internal.pageSize.getWidth();
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    doc.setFillColor(...WARNA_NAVY);
    doc.rect(0, 0, W, 8, "F");
    doc.setFillColor(...WARNA_BIRU);
    doc.rect(0, 8, W, 3.5, "F");
  }
}
