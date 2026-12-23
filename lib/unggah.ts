"use client";

import { useCallback, useRef, useState } from "react";

export type StatusUnggah = "mengunggah" | "selesai" | "gagal";

export type KeadaanUnggah = {
  namaFile: string;
  ukuran: number;
  progres: number;
  status: StatusUnggah;
  pesan?: string;
};

// Unggah satu file ke /api/upload pakai XHR, biar progres unggahnya kebaca (fetch belum bisa).
function kirimFile(file: File, onProgres: (persen: number) => void, xhrRef: { current: XMLHttpRequest | null }) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/upload");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgres(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      const data = (xhr.response ?? {}) as { url?: string; error?: string };
      if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
      else reject(new Error(data.error ?? "Unggah gagal"));
    };
    xhr.onerror = () => reject(new Error("Koneksi putus waktu mengunggah"));
    xhr.onabort = () => reject(new Error("Unggahan dibatalkan"));
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

// Hook unggah dengan progres. `mulai(file)` balikin URL, atau null kalau gagal/dibatalkan.
export function useUnggah() {
  const [keadaan, setKeadaan] = useState<KeadaanUnggah | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const mulai = useCallback(async (file: File) => {
    setKeadaan({ namaFile: file.name, ukuran: file.size, progres: 0, status: "mengunggah" });
    try {
      const url = await kirimFile(file, (progres) => setKeadaan((k) => (k ? { ...k, progres } : k)), xhrRef);
      setKeadaan((k) => (k ? { ...k, progres: 100, status: "selesai" } : k));
      return url;
    } catch (err) {
      const pesan = err instanceof Error ? err.message : "Unggah gagal";
      setKeadaan((k) => (k ? { ...k, status: "gagal", pesan } : k));
      return null;
    } finally {
      xhrRef.current = null;
    }
  }, []);

  const batal = useCallback(() => xhrRef.current?.abort(), []);
  const tutup = useCallback(() => setKeadaan(null), []);

  return { keadaan, mulai, batal, tutup, sibuk: keadaan?.status === "mengunggah" };
}
