"use client";

import Link from "next/link";
import { useState } from "react";
import { Banknote, BookCheck, Briefcase, CheckCircle2, ChevronRight, FileWarning, Landmark, ShoppingBag } from "lucide-react";

import type { JenisTugas, Tugas } from "@/lib/tugas";
import { cn } from "@/lib/utils";

const IKON: Record<JenisTugas, typeof Banknote> = {
  tagih: FileWarning,
  bank: Landmark,
  buku: BookCheck,
  bayar: Banknote,
  jual: ShoppingBag,
  proyek: Briefcase,
};

const AWAL = 6;

export function PanelTugas({ tugas, namaPeran }: { tugas: Tugas[]; namaPeran: string }) {
  const [semua, setSemua] = useState(false);
  const mendesak = tugas.filter((t) => t.mendesak).length;
  const tampil = semua ? tugas : tugas.slice(0, AWAL);

  return (
    <section aria-labelledby="judul-tugas" className="flex min-w-0 flex-col rounded-xl border bg-card shadow-[0_1px_2px_rgb(16_26_51/0.04)]">
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0">
          <h2 id="judul-tugas" className="text-base font-semibold">Yang perlu dikerjakan</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {tugas.length === 0
              ? `Tidak ada tugas untuk ${namaPeran} saat ini.`
              : `${tugas.length} tugas untuk ${namaPeran}${mendesak ? `, ${mendesak} mendesak` : ""}. Urut dari yang paling mendesak.`}
          </p>
        </div>
      </div>
      {tugas.length === 0 ? (
        <div className="flex items-center gap-2 px-5 pb-5 text-sm text-emerald-700">
          <CheckCircle2 className="size-4" /> Semua beres.
        </div>
      ) : (
        <ul className="flex flex-col px-2 pb-2">
          {tampil.map((t) => {
            const Ikon = IKON[t.jenis];
            return (
              <li key={t.kunci}>
                <Link
                  href={t.href}
                  className="group flex items-start gap-3 rounded-lg px-3 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", t.mendesak ? "bg-rose-50 text-rose-600" : "bg-muted text-muted-foreground")}>
                    <Ikon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium">{t.judul}</span>
                      {t.mendesak ? <span className="rounded-full bg-rose-600 px-1.5 py-px text-[10px] font-semibold tracking-wide text-white uppercase">Mendesak</span> : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{t.keterangan}</span>
                  </span>
                  <ChevronRight className="mt-1.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {tugas.length > AWAL ? (
        <button type="button" onClick={() => setSemua((s) => !s)} className="mx-5 mb-4 self-start text-sm font-medium text-primary hover:underline">
          {semua ? "Tampilkan lebih sedikit" : `Lihat semua (${tugas.length})`}
        </button>
      ) : null}
    </section>
  );
}
