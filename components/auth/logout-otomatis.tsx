"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Logout otomatis kalau 30 menit gak ada aktivitas (gerak mouse, ketik, sentuh, scroll).
// Semenit sebelum keluar muncul peringatan + hitung mundur. Waktu aktivitas disimpan di localStorage
// supaya semua tab ikut: aktif di satu tab = tab lain gak ikut logout.
export const KUNCI_AKTIVITAS = "manggala-aktivitas-terakhir";
const BATAS_DIAM_MS = 30 * 60 * 1000;
const PERINGATAN_MS = 60 * 1000;
const CEK_TIAP_MS = 5 * 1000;

/** Catat "barusan aktif" (dipanggil juga dari form login biar mulai dari nol). */
export function catatAktivitas() {
  try { localStorage.setItem(KUNCI_AKTIVITAS, String(Date.now())); } catch {}
}

function aktivitasTerakhir(): number {
  try {
    const nilai = Number(localStorage.getItem(KUNCI_AKTIVITAS));
    return Number.isFinite(nilai) && nilai > 0 ? nilai : 0;
  } catch {
    return 0;
  }
}

export function LogoutOtomatis() {
  const [sisaDetik, setSisaDetik] = useState<number | null>(null);
  const keluar = useRef(false);
  const tercatat = useRef(0);

  const logout = useCallback(async () => {
    if (keluar.current) return;
    keluar.current = true;
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    try { localStorage.removeItem(KUNCI_AKTIVITAS); } catch {}
    window.location.assign("/login?keluar=diam");
  }, []);

  useEffect(() => {
    // Baru buka aplikasi (atau balik dari HP yang lama dikunci): kalau terakhir aktif sudah > 30 menit, langsung keluar.
    const awal = aktivitasTerakhir();
    if (awal && Date.now() - awal >= BATAS_DIAM_MS) {
      void logout();
      return;
    }
    if (!awal) catatAktivitas();

    // Gerakan dicatat paling sering tiap 5 detik biar gak berat.
    const aktif = () => {
      const sekarang = Date.now();
      if (sekarang - tercatat.current < 5000) return;
      tercatat.current = sekarang;
      catatAktivitas();
    };
    const acara = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"] as const;
    acara.forEach((a) => window.addEventListener(a, aktif, { passive: true, capture: true }));

    const cek = () => {
      const diam = Date.now() - aktivitasTerakhir();
      if (diam >= BATAS_DIAM_MS) {
        void logout();
      } else if (diam >= BATAS_DIAM_MS - PERINGATAN_MS) {
        setSisaDetik(Math.ceil((BATAS_DIAM_MS - diam) / 1000));
      } else {
        setSisaDetik(null);
      }
    };
    const timer = window.setInterval(cek, CEK_TIAP_MS);
    // Balik ke tab / HP dibuka lagi: langsung dicek, gak nunggu timer.
    const saatTerlihat = () => { if (document.visibilityState === "visible") cek(); };
    document.addEventListener("visibilitychange", saatTerlihat);
    // Logout di tab lain = tab ini ikut keluar.
    const dariTabLain = (e: StorageEvent) => {
      if (e.key === KUNCI_AKTIVITAS) {
        if (e.newValue === null) window.location.assign("/login");
        else cek();
      }
    };
    window.addEventListener("storage", dariTabLain);

    return () => {
      acara.forEach((a) => window.removeEventListener(a, aktif, { capture: true }));
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", saatTerlihat);
      window.removeEventListener("storage", dariTabLain);
    };
  }, [logout]);

  // Hitung mundur per detik selama peringatan tampil.
  useEffect(() => {
    if (sisaDetik === null) return;
    const t = window.setTimeout(() => {
      const sisa = Math.ceil((BATAS_DIAM_MS - (Date.now() - aktivitasTerakhir())) / 1000);
      if (sisa <= 0) void logout();
      else setSisaDetik(sisa > PERINGATAN_MS / 1000 ? null : sisa);
    }, 1000);
    return () => window.clearTimeout(t);
  }, [sisaDetik, logout]);

  const tetapMasuk = () => {
    catatAktivitas();
    setSisaDetik(null);
  };

  return (
    <Dialog open={sisaDetik !== null} onOpenChange={(buka) => { if (!buka) tetapMasuk(); }}>
      <DialogContent className="sm:max-w-sm" showCloseButton={false}>
        <DialogHeader>
          <span className="mx-auto mb-1 grid size-12 place-items-center rounded-full bg-amber-50 text-amber-600">
            <Clock className="size-6" />
          </span>
          <DialogTitle className="text-center">Masih di sana?</DialogTitle>
          <DialogDescription className="text-center">
            Sudah hampir 30 menit tidak ada aktivitas. Demi keamanan, Anda akan keluar otomatis dalam{" "}
            <span className="font-semibold text-foreground tabular-nums">{sisaDetik ?? 0} detik</span>.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => void logout()}>Keluar sekarang</Button>
          <Button className="w-full sm:w-auto" onClick={tetapMasuk}>Tetap masuk</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
