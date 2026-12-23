"use client";

// CoreSpin Loader dari 21st.dev (@kumail_ali_r/core-spin-loader), warnanya disesuaikan ke biru Manggala
// dan tulisannya ke bahasa Indonesia.
import { useEffect, useState } from "react";

const TULISAN = ["Memuat...", "Mengambil data..", "Menyiapkan...", "Memproses..", "Hampir selesai..."];

export function CoreSpinLoader({ className = "" }: { className?: string }) {
  const [tulisan, setTulisan] = useState("Memuat");

  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      i = (i + 1) % TULISAN.length;
      setTulisan(TULISAN[i]);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={`flex flex-col items-center justify-center gap-8 ${className}`} role="status" aria-live="polite">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div className="absolute inset-0 animate-pulse rounded-full bg-sky-400/15 blur-xl" />
        <div className="absolute inset-0 animate-[spin_10s_linear_infinite] rounded-full border border-dashed border-sky-500/40" />
        <div className="absolute inset-1 animate-[spin_2s_linear_infinite] rounded-full border-2 border-transparent border-t-sky-500 shadow-[0_0_6px_rgba(14,165,233,0.5)]" />
        <div className="absolute inset-3 animate-[spin_3s_linear_infinite_reverse] rounded-full border-2 border-transparent border-b-blue-600 shadow-[0_0_6px_rgba(37,99,235,0.4)]" />
        <div className="absolute inset-5 animate-[spin_1s_ease-in-out_infinite] rounded-full border border-transparent border-l-blue-700/60" />
        <div className="absolute inset-0 animate-[spin_4s_linear_infinite]">
          <div className="absolute top-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-sky-600 shadow-[0_0_4px_rgba(14,165,233,0.9)]" />
        </div>
        <div className="absolute h-2 w-2 animate-pulse rounded-full bg-blue-700 shadow-[0_0_6px_rgba(37,99,235,0.6)]" />
      </div>
      <div className="flex h-8 flex-col items-center justify-center gap-1">
        <span key={tulisan} className="animate-in fade-in slide-in-from-bottom-2 text-[10px] font-medium tracking-[0.3em] text-blue-700 uppercase duration-500">
          {tulisan}
        </span>
      </div>
    </div>
  );
}
