// Periode di Beranda. File ini murni (tanpa database) biar bisa dipakai di server maupun browser.

export const PILIHAN_PERIODE = [
  { kode: "bulan-ini", label: "Bulan ini", frasa: "bulan ini", banding: "vs periode sama bulan lalu" },
  { kode: "bulan-lalu", label: "Bulan lalu", frasa: "bulan lalu", banding: "vs bulan sebelumnya" },
  { kode: "tahun-ini", label: "Tahun ini", frasa: "tahun ini", banding: "vs periode sama tahun lalu" },
  { kode: "12-bulan", label: "12 bulan", frasa: "12 bulan terakhir", banding: "vs 12 bulan sebelumnya" },
] as const;

export type KodePeriode = (typeof PILIHAN_PERIODE)[number]["kode"];

export function bacaPeriode(nilai: string | string[] | undefined): KodePeriode {
  const v = Array.isArray(nilai) ? nilai[0] : nilai;
  return PILIHAN_PERIODE.some((p) => p.kode === v) ? (v as KodePeriode) : "tahun-ini";
}

export type Rentang = { mulai: Date; akhir: Date; sebelumMulai: Date; sebelumAkhir: Date };

// akhir = batas eksklusif. Periode "sampai hari ini" dibandingkan dengan panjang yang sama di periode sebelumnya.
export function hitungRentang(kode: KodePeriode, sekarang = new Date()): Rentang {
  const y = sekarang.getFullYear();
  const m = sekarang.getMonth();
  const besok = new Date(y, m, sekarang.getDate() + 1);
  switch (kode) {
    case "bulan-lalu":
      return { mulai: new Date(y, m - 1, 1), akhir: new Date(y, m, 1), sebelumMulai: new Date(y, m - 2, 1), sebelumAkhir: new Date(y, m - 1, 1) };
    case "tahun-ini":
      return { mulai: new Date(y, 0, 1), akhir: besok, sebelumMulai: new Date(y - 1, 0, 1), sebelumAkhir: new Date(y - 1, m, sekarang.getDate() + 1) };
    case "12-bulan":
      return { mulai: new Date(y, m - 11, 1), akhir: besok, sebelumMulai: new Date(y, m - 23, 1), sebelumAkhir: new Date(y, m - 11, 1) };
    default:
      return { mulai: new Date(y, m, 1), akhir: besok, sebelumMulai: new Date(y, m - 1, 1), sebelumAkhir: new Date(y, m - 1, sekarang.getDate() + 1) };
  }
}
