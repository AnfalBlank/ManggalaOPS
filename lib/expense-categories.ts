export const expenseCategoryOptions = [
  "Operational",
  "Project",
  "Purchase",
  "Entertainment",
  "Marketing",
  "Office",
  "Transport",
  "Utilities",
  "Maintenance",
  "Other",
] as const;

// Nilai kategori di database tetap bahasa Inggris; ini cuma label tampilannya.
const LABEL_KATEGORI: Record<string, string> = {
  Operational: "Operasional",
  Project: "Proyek",
  Purchase: "Pembelian barang",
  Entertainment: "Entertain / jamuan",
  Marketing: "Marketing",
  Office: "Barang & keperluan kantor",
  Transport: "Transportasi",
  Utilities: "Listrik, air & internet",
  Maintenance: "Perawatan",
  Other: "Lainnya",
};

export function labelKategori(category: string | null | undefined): string {
  if (!category) return "-";
  return LABEL_KATEGORI[category] ?? category;
}

export const LABEL_MODE_PPN: Record<string, string> = {
  none: "Tanpa PPN",
  exclude: "Belum termasuk PPN",
  include: "Sudah termasuk PPN",
};

// Pilihan cepat di form pengeluaran / permintaan pembelian (satu form untuk semua kebutuhan).
export const PILIHAN_CEPAT_KEBUTUHAN: { kategori: string; label: string; contoh: string }[] = [
  { kategori: "Office", label: "Barang kantor", contoh: "Contoh: Kertas A4 5 rim, tinta printer" },
  { kategori: "Entertainment", label: "Entertain", contoh: "Contoh: Makan siang dengan klien PT X" },
  { kategori: "Purchase", label: "Pembelian barang", contoh: "Contoh: Beli 2 unit switch untuk stok" },
  { kategori: "Transport", label: "Transport", contoh: "Contoh: Bensin & tol kirim barang ke klien" },
  { kategori: "Operational", label: "Operasional", contoh: "Contoh: Bayar listrik & internet kantor" },
  { kategori: "Project", label: "Proyek", contoh: "Contoh: Beli kabel 50 m untuk proyek X" },
];
