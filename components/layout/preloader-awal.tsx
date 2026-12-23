"use client";

import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

import Preloader from "@/components/ui/preloader";

// Preloader cuma tampil sekali tiap aplikasi baru dibuka (per tab / per buka aplikasi PWA).
// Reload atau pindah halaman sesudahnya gak muncul lagi.
export const KUNCI_PRELOADER = "manggala-preloader-selesai";

/** Skrip kecil di <head>: kalau sudah pernah tampil, sembunyikan sebelum layar sempat kedip. */
export const SKRIP_PRELOADER = `try{if(sessionStorage.getItem("${KUNCI_PRELOADER}"))document.documentElement.dataset.preloader="lewati"}catch(e){}`;

export function PreloaderAwal() {
  const [tampil, setTampil] = useState(true);
  const kurangiGerak = useReducedMotion();

  const selesai = useCallback(() => {
    try { sessionStorage.setItem(KUNCI_PRELOADER, "1"); } catch {}
    setTampil(false);
  }, []);

  useEffect(() => {
    let sudah = false;
    try { sudah = Boolean(sessionStorage.getItem(KUNCI_PRELOADER)); } catch {}
    // Pengguna yang mematikan animasi di HP/laptopnya langsung dilewati.
    if (sudah || kurangiGerak) {
      const t = setTimeout(selesai, 0);
      return () => clearTimeout(t);
    }
  }, [kurangiGerak, selesai]);

  if (!tampil) return null;
  return (
    <div data-preloader-awal>
      <Preloader onComplete={selesai} />
    </div>
  );
}
