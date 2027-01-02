// Tagihan return investasi per bulan. Dihitung dari data investasi (tanpa tabel sendiri):
// periode ke-k berjalan dari (mulai + k-1 bulan) sampai (mulai + k bulan) dan jatuh tempo di akhirnya.
// Periode ke-k dianggap lunas kalau jumlah return yang sudah dicatat >= k (return dibayar berurutan).

export type PeriodeTagihanReturn = {
  ke: number;
  dari: string;
  sampai: string;
  jatuhTempo: string;
  nomor: string;
  nominal: number;
  lunas: boolean;
  sudahJatuhTempo: boolean;
};

type DataInvestasi = { id: number; tanggalMulai: string; returnPerBulan: number; jumlahReturn: number; bulanJatuhTempo: number; status: string };

const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Tambah n bulan ke tanggal YYYY-MM-DD; tanggal 29-31 dipotong ke akhir bulan tujuan. */
export function tambahBulan(tanggal: string, n: number) {
  const [y, m, d] = tanggal.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ty = Math.floor(total / 12);
  const tm = (total % 12) + 1;
  const akhir = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
  return `${ty}-${String(tm).padStart(2, "0")}-${String(Math.min(d, akhir)).padStart(2, "0")}`;
}

export function nomorTagihanReturn(investasiId: number, ke: number, jatuhTempo: string) {
  const [y, m] = jatuhTempo.split("-").map(Number);
  return `${String(investasiId).padStart(3, "0")}.${String(ke).padStart(2, "0")}/MUI/RTN/${ROMAWI[m - 1]}/${y}`;
}

/** Semua periode sampai periode berikutnya yang belum jatuh tempo (supaya bisa ditagih lebih awal). Terbaru di depan. */
export function daftarPeriodeTagihan(inv: DataInvestasi): PeriodeTagihanReturn[] {
  const sampaiKe = inv.status === "aktif" ? inv.bulanJatuhTempo + 1 : Math.max(inv.jumlahReturn, inv.bulanJatuhTempo);
  const hasil: PeriodeTagihanReturn[] = [];
  for (let ke = 1; ke <= sampaiKe; ke++) {
    const dari = tambahBulan(inv.tanggalMulai, ke - 1);
    const jatuhTempo = tambahBulan(inv.tanggalMulai, ke);
    hasil.push({
      ke,
      dari,
      sampai: jatuhTempo,
      jatuhTempo,
      nomor: nomorTagihanReturn(inv.id, ke, jatuhTempo),
      nominal: inv.returnPerBulan,
      lunas: ke <= inv.jumlahReturn,
      sudahJatuhTempo: ke <= inv.bulanJatuhTempo,
    });
  }
  return hasil.reverse();
}
