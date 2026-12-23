import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { persenUbah } from "@/components/dashboard/angka";
import { cn } from "@/lib/utils";

// Garis tren 12 bulan. Hiasan pendukung angka utama, jadi gak perlu tooltip (detailnya ada di grafik arus kas).
function GarisTren({ data, warna }: { data: number[]; warna: string }) {
  if (data.length < 2 || data.every((d) => d === 0)) return <div className="h-9" />;
  const min = Math.min(...data, 0);
  const max = Math.max(...data);
  const rentang = max - min || 1;
  const titik = data.map((d, i) => [(i / (data.length - 1)) * 100, 34 - ((d - min) / rentang) * 30] as const);
  const garis = titik.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" className="h-9 w-full overflow-visible" aria-hidden>
      <polygon points={`0,36 ${garis} 100,36`} fill={warna} opacity={0.08} />
      <polyline points={garis} fill="none" stroke={warna} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Perubahan({ nilai, sebelum, naikBagus = true, banding }: { nilai: number; sebelum: number; naikBagus?: boolean; banding: string }) {
  const p = persenUbah(nilai, sebelum);
  if (p === null) return <span className="text-xs text-muted-foreground">Belum ada pembanding</span>;
  const datar = Math.abs(p) < 0.5;
  const naik = p > 0;
  const bagus = datar ? null : naik === naikBagus;
  const Ikon = datar ? Minus : naik ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular-nums",
          bagus === null ? "bg-muted text-muted-foreground" : bagus ? "bg-[#e7f6ea] text-[#006c10]" : "bg-[#fdecec] text-[#b42318]",
        )}
      >
        <Ikon className="size-3.5" aria-hidden />
        {datar ? "Stabil" : `${naik ? "+" : "−"}${Math.abs(p).toLocaleString("id-ID", { maximumFractionDigits: Math.abs(p) < 10 ? 1 : 0 })}%`}
      </span>
      <span className="text-muted-foreground">{banding}</span>
    </span>
  );
}

export function KartuKpi({
  href,
  judul,
  nilai,
  nilaiPenuh,
  ikon,
  bawah,
  tren,
  warnaTren = "#257de0",
  menonjol = false,
}: {
  href: string;
  judul: string;
  nilai: ReactNode;
  nilaiPenuh?: string;
  ikon: ReactNode;
  bawah: ReactNode;
  tren?: number[];
  warnaTren?: string;
  menonjol?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-[0_1px_2px_rgb(16_26_51/0.04)] outline-none transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-[0_4px_16px_-4px_rgb(29_78_216/0.18)] focus-visible:ring-3 focus-visible:ring-primary/25",
        menonjol && "border-transparent bg-[#0b1530] text-white hover:border-transparent",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-sm font-medium", menonjol ? "text-[#b6c1d6]" : "text-muted-foreground")}>{judul}</span>
        <span className={cn("flex size-8 items-center justify-center rounded-lg [&>svg]:size-4", menonjol ? "bg-white/10 text-[#5aa9f5]" : "bg-primary/[0.07] text-primary")}>{ikon}</span>
      </div>
      <div title={nilaiPenuh} className="text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[1.7rem]">
        {nilai}
      </div>
      {tren ? <GarisTren data={tren} warna={menonjol ? "#5aa9f5" : warnaTren} /> : null}
      <div className={cn("mt-auto", menonjol && "[&_.text-muted-foreground]:text-[#8b97b0]")}>{bawah}</div>
    </Link>
  );
}
