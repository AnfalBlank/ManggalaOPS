"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";

import { Button } from "@/components/ui/button";

type AcaraPasang = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Ajakan pasang ManggalaOPS di layar utama. Gak tampil kalau sudah dibuka sebagai aplikasi.
// Android/Chrome: tombol "Pasang aplikasi". iPhone/iPad (Safari): petunjuk lewat tombol Bagikan.
export function PetunjukPasang() {
  const [jenis, setJenis] = useState<"ios" | "android" | null>(null);
  const [acara, setAcara] = useState<AcaraPasang | null>(null);

  useEffect(() => {
    const sudahTerpasang =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (sudahTerpasang) return;

    // iPadOS 13+ ngaku "Macintosh", jadi dicek juga layar sentuhnya.
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
    const timer = ios ? window.setTimeout(() => setJenis("ios"), 0) : undefined;

    const tangkap = (e: Event) => {
      e.preventDefault();
      setAcara(e as AcaraPasang);
      setJenis("android");
    };
    const selesai = () => { setAcara(null); setJenis(null); };
    window.addEventListener("beforeinstallprompt", tangkap);
    window.addEventListener("appinstalled", selesai);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", tangkap);
      window.removeEventListener("appinstalled", selesai);
    };
  }, []);

  if (!jenis) return null;

  return (
    <div className="mt-6 flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-sm text-slate-700">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-sky-600 shadow-sm">
        {jenis === "ios" ? <Share className="size-4" /> : <Download className="size-4" />}
      </span>
      {jenis === "ios" ? (
        <p className="leading-5">
          Pasang di iPhone/iPad: buka di Safari, ketuk <span className="font-medium">Bagikan</span>, lalu pilih{" "}
          <span className="font-medium">Tambah ke Layar Utama</span>.
        </p>
      ) : (
        <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
          <p className="leading-5">Pasang ManggalaOPS di HP biar bisa dibuka seperti aplikasi.</p>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              if (!acara) return;
              await acara.prompt();
              await acara.userChoice.catch(() => null);
              setAcara(null);
              setJenis(null);
            }}
          >
            Pasang aplikasi
          </Button>
        </div>
      )}
    </div>
  );
}
