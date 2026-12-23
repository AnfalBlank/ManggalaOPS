// Format angka ringkas buat Beranda (pure, aman dipakai server & browser).

export function rupiahRingkas(n: number) {
  const abs = Math.abs(n);
  const tanda = n < 0 ? "−" : "";
  const satu = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: x < 10 ? 1 : 0 });
  if (abs >= 1e12) return `${tanda}Rp ${satu(abs / 1e12)} T`;
  if (abs >= 1e9) return `${tanda}Rp ${satu(abs / 1e9)} M`;
  if (abs >= 1e6) return `${tanda}Rp ${satu(abs / 1e6)} jt`;
  if (abs >= 1e3) return `${tanda}Rp ${satu(abs / 1e3)} rb`;
  return `${tanda}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
}

export function rupiahPenuh(n: number) {
  return `${n < 0 ? "−" : ""}Rp ${Math.round(Math.abs(n)).toLocaleString("id-ID")}`;
}

export function sumbuRupiah(n: number) {
  const abs = Math.abs(n);
  const tanda = n < 0 ? "−" : "";
  if (abs >= 1e9) return `${tanda}${(abs / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (abs >= 1e6) return `${tanda}${Math.round(abs / 1e6)} jt`;
  if (abs >= 1e3) return `${tanda}${Math.round(abs / 1e3)} rb`;
  return `${tanda}${abs}`;
}

/** Persen perubahan; null kalau pembandingnya nol (gak bisa dibandingkan). */
export function persenUbah(nilai: number, sebelum: number) {
  if (!sebelum) return null;
  return ((nilai - sebelum) / Math.abs(sebelum)) * 100;
}

export function waktuRelatif(iso: string) {
  const t = new Date(iso);
  const hari = Math.floor((Date.now() - t.getTime()) / 86_400_000);
  if (hari <= 0) return "Hari ini";
  if (hari === 1) return "Kemarin";
  if (hari < 7) return `${hari} hari lalu`;
  return t.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: t.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}
