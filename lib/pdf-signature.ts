import type jsPDF from "jspdf";

/**
 * Fetches an image URL and returns a base64 data URL suitable for jsPDF.addImage.
 * Returns null if the fetch fails (so callers can gracefully skip).
 */
export async function fetchImageBase64(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const proxyUrl = url.replace(/^\/uploads\//, "/api/uploads/");
    const absoluteUrl = proxyUrl.startsWith("http") ? proxyUrl : `${window.location.origin}${proxyUrl}`;
    const response = await fetch(absoluteUrl);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) return null;
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export type SignatureStampOptions = {
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
};

/**
 * Rapikan gambar TTD/cap sebelum masuk PDF: latar putih dijadikan transparan dan ruang kosong di sekeliling
 * dipotong, supaya coretan tidak kecil/bergeser dan tidak menutupi teks. Gagal → kembalikan gambar asli.
 */
export async function rapikanGambarTtd(dataUrl: string | null): Promise<string | null> {
  if (!dataUrl || typeof document === "undefined") return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });
    const skala = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * skala));
    const h = Math.max(1, Math.round(img.naturalHeight * skala));
    const kanvas = document.createElement("canvas");
    kanvas.width = w;
    kanvas.height = h;
    const ctx = kanvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (px[i] > 235 && px[i + 1] > 235 && px[i + 2] > 235) px[i + 3] = 0; // latar putih → transparan
        if (px[i + 3] > 24) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return dataUrl;
    ctx.putImageData(data, 0, 0);
    const pad = 2;
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(w - 1, x1 + pad);
    y1 = Math.min(h - 1, y1 + pad);
    const hasil = document.createElement("canvas");
    hasil.width = x1 - x0 + 1;
    hasil.height = y1 - y0 + 1;
    hasil.getContext("2d")?.drawImage(kanvas, x0, y0, hasil.width, hasil.height, 0, 0, hasil.width, hasil.height);
    return hasil.toDataURL("image/png");
  } catch {
    return dataUrl;
  }
}

/** Ambil gambar TTD/cap lalu rapikan (lihat rapikanGambarTtd). */
export async function muatGambarTtd(url: string | null | undefined) {
  return rapikanGambarTtd(await fetchImageBase64(url));
}

/** Tempel gambar di dalam kotak tanpa mengubah perbandingan lebar:tinggi. */
function tempelPas(doc: jsPDF, b64: string, x: number, y: number, lebar: number, tinggi: number, rata: "tengah" | "bawah") {
  let w = lebar;
  let h = tinggi;
  try {
    const p = doc.getImageProperties(b64);
    if (p.width > 0 && p.height > 0) {
      const r = Math.min(lebar / p.width, tinggi / p.height);
      w = p.width * r;
      h = p.height * r;
    }
  } catch {
    // ukuran tidak terbaca: pakai kotak penuh
  }
  const gx = x + (lebar - w) / 2;
  const gy = rata === "bawah" ? y + tinggi - h : y + (tinggi - h) / 2;
  doc.addImage(b64, "AUTO", gx, gy, w, h);
}

/**
 * Tempel TTD dan/atau cap di antara "Hormat kami," dan nama.
 * - TTD: muat di kotak 44×17 mm (perbandingan asli dijaga, rata bawah supaya dekat nama).
 * - Cap: muat di kotak 24×24 mm, sedikit menimpa sisi kiri TTD seperti cap basah.
 *
 * @param x - kiri zona TTD
 * @param y - atas zona (tepat di bawah "Hormat kami,")
 */
export function drawSignatureAndStamp(doc: jsPDF, x: number, y: number, signatureB64: string | null, stampB64: string | null) {
  if (signatureB64) {
    try {
      tempelPas(doc, signatureB64, x + 2, y, 44, 17, "bawah");
    } catch {
      // gambar rusak: lewati
    }
  }
  if (stampB64) {
    try {
      tempelPas(doc, stampB64, x - 4, y - 3, 24, 24, "tengah");
    } catch {
      // lewati
    }
  }
}

/**
 * Pre-load both signature and stamp images in parallel.
 */
export async function preloadSignatureStamp(options: SignatureStampOptions) {
  const [signatureB64, stampB64] = await Promise.all([muatGambarTtd(options.signatureImageUrl), muatGambarTtd(options.stampImageUrl)]);
  return { signatureB64, stampB64 };
}
