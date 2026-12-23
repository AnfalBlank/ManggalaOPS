"use client";

import { useCallback, useRef, useState, type ComponentType } from "react";

/**
 * Bungkus dialog form supaya isinya selalu segar:
 * - Setelah berhasil simpan (atau batal waktu mode ubah), form dipasang ulang dari nol,
 *   jadi pas dibuka lagi gak nyisa isian dokumen sebelumnya.
 * - Kalau data dari server berubah (mis. setelah router.refresh), form ikut dipasang ulang
 *   dengan data terbaru, bukan nilai lama yang nyangkut di state.
 *
 * Komponen dalam menerima prop `onSelesai`; panggil setelah simpan sukses / dialog ditutup.
 */
export function denganFormSegar<Q extends { onSelesai: () => void }>(
  Dalam: ComponentType<Q>,
  versiData?: (props: Omit<Q, "onSelesai">) => unknown,
) {
  function FormSegar(props: Omit<Q, "onSelesai">) {
    const [putaran, setPutaran] = useState(0);
    const versi = versiData ? JSON.stringify(versiData(props) ?? null) : "";
    const lengkap = { ...props, onSelesai: () => setPutaran((n) => n + 1) } as Q;
    return <Dalam key={`${putaran}:${versi}`} {...lengkap} />;
  }
  FormSegar.displayName = `FormSegar(${Dalam.displayName ?? Dalam.name ?? "Form"})`;
  return FormSegar;
}

/**
 * Penjaga klik dobel: selama satu simpanan masih jalan, klik berikutnya diabaikan.
 * Pakai ref (bukan cuma state) karena dua klik cepat bisa lolos sebelum state `loading` sempat ter-render.
 */
export function useKirimSekali() {
  const jalanRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const kirim = useCallback(async (aksi: () => Promise<void>) => {
    if (jalanRef.current) return;
    jalanRef.current = true;
    setLoading(true);
    try {
      await aksi();
    } finally {
      jalanRef.current = false;
      setLoading(false);
    }
  }, []);
  return { loading, kirim };
}
