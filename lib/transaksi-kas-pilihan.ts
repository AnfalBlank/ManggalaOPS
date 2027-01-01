// Pilihan transaksi kas (tanpa akses database, aman dipakai di browser).

export type JenisTransaksiKas = "masuk" | "keluar" | "transfer";

/** Pilihan cepat di form. `lawan` = akun lawan bawaan. */
export const PILIHAN_TRANSAKSI_KAS: { kode: string; label: string; jenis: JenisTransaksiKas; lawan: string | null }[] = [
  { kode: "biaya-bank", label: "Biaya admin / transfer bank", jenis: "keluar", lawan: "5003" },
  { kode: "pajak-bunga", label: "Pajak bunga bank", jenis: "keluar", lawan: "5003" },
  { kode: "bunga", label: "Bunga / jasa giro", jenis: "masuk", lawan: "4003" },
  { kode: "transfer", label: "Pindah dana antar rekening", jenis: "transfer", lawan: null },
  { kode: "setor-modal", label: "Setoran modal pemilik", jenis: "masuk", lawan: "3001" },
  { kode: "tarik-pemilik", label: "Penarikan oleh pemilik (prive)", jenis: "keluar", lawan: "3002" },
  { kode: "masuk-lain", label: "Uang masuk lain-lain", jenis: "masuk", lawan: "4003" },
  { kode: "keluar-lain", label: "Uang keluar lain-lain", jenis: "keluar", lawan: "5001" },
];

export const LABEL_JENIS_KAS: Record<JenisTransaksiKas, string> = { masuk: "Uang masuk", keluar: "Uang keluar", transfer: "Pindah dana" };

