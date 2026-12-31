// Aturan gambar tanda tangan per user (disimpan sebagai data URL di kolom users.signature_image).

export const TTD_MAKS_BYTE = 400 * 1024; // data URL setelah diperkecil di browser biasanya 20–80 KB
const POLA_TTD = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** null = hapus TTD; undefined = tidak diubah; string = data URL valid. Lempar Error kalau tidak valid. */
export function rapikanTtd(nilai: unknown): string | null | undefined {
  if (nilai === undefined) return undefined;
  if (nilai === null || nilai === "") return null;
  const s = String(nilai);
  if (!POLA_TTD.test(s)) throw new Error("Gambar tanda tangan harus PNG, JPG, atau WEBP");
  if (s.length > TTD_MAKS_BYTE) throw new Error("Gambar tanda tangan terlalu besar, pakai gambar yang lebih kecil");
  return s;
}

/** URL gambar TTD seorang user (dilayani /api/penanda-tangan/[id]/ttd, butuh login). */
export const urlTtdUser = (userId: number) => `/api/penanda-tangan/${userId}/ttd`;
