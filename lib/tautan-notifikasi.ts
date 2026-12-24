// Notifikasi diklik = buka halaman yang dimaksud, kalau bisa langsung dicari nomor dokumennya.
const HALAMAN: [RegExp, string][] = [
  [/surat jalan/i, "/delivery-orders"],
  [/pengeluaran/i, "/finance"],
  [/pembayaran/i, "/payments"],
  [/po klien/i, "/po"],
  [/penawaran|quotation/i, "/quotations"],
  [/tagihan|invoice|pengingat/i, "/invoices"],
];

export function tautanNotifikasi(judul: string, isi?: string | null): string | null {
  const halaman = HALAMAN.find(([pola]) => pola.test(judul))?.[1];
  if (!halaman) return null;
  // Nomor dokumen, mis. 0054/MUI/INV/XII/2026. Cuma halaman yang punya kotak cari (?q=) yang dikasih nomornya.
  if (!["/invoices", "/quotations", "/delivery-orders"].includes(halaman)) return halaman;
  const nomor = isi?.match(/\b\d{2,}\/[A-Z0-9]+\/[A-Z]+\/[IVXLC]+\/\d{4}\b/)?.[0];
  return nomor ? `${halaman}?q=${encodeURIComponent(nomor)}` : halaman;
}