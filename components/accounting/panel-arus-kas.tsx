"use client";

import { useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Lock } from "lucide-react";

import { rupiahPenuh, rupiahRingkas } from "@/components/dashboard/angka";
import type { BulanArusKas, KesehatanKas } from "@/lib/arus-kas";
import { cn } from "@/lib/utils";

const WARNA_STATUS = {
  sehat: { kelas: "border-emerald-200 bg-emerald-50 text-emerald-900", ikon: CheckCircle2 },
  waspada: { kelas: "border-amber-300 bg-amber-50 text-amber-900", ikon: AlertTriangle },
  bahaya: { kelas: "border-rose-300 bg-rose-50 text-rose-900", ikon: AlertTriangle },
} as const;

export function PanelArusKas({ bulan, kesehatan, tertutup }: { bulan: BulanArusKas[]; kesehatan: KesehatanKas; tertutup: string[] }) {
  const [pilih, setPilih] = useState(bulan.at(-1)?.periode ?? "");
  const aktif = bulan.find((b) => b.periode === pilih) ?? bulan.at(-1);
  const maks = Math.max(1, ...bulan.map((b) => Math.max(b.masuk, b.keluar)));
  const W = WARNA_STATUS[kesehatan.status];
  const kunci = new Set(tertutup);

  return (
    <div className="grid gap-5">
      <section className={cn("flex gap-3 rounded-xl border p-4", W.kelas)}>
        <W.ikon className="mt-0.5 size-5 shrink-0" />
        <div>
          <h2 className="font-semibold">{kesehatan.judul}</h2>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">
            {kesehatan.poin.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
      </section>

      <section className="surface grid gap-4 p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold"><Activity className="size-4" /> Arus kas 12 bulan</h2>
            <p className="text-sm text-muted-foreground">Dari jurnal semua rekening kas & bank. Pindah dana antar rekening sendiri tidak dihitung. Klik bulan untuk rinciannya.</p>
          </div>
          <div className="flex shrink-0 gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-emerald-500" /> Masuk</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-rose-400" /> Keluar</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="flex h-44 min-w-[640px] items-end gap-1.5" role="list" aria-label="Arus kas per bulan">
            {bulan.map((b) => (
              <button
                key={b.periode}
                type="button"
                role="listitem"
                onClick={() => setPilih(b.periode)}
                title={`${b.label}: masuk ${rupiahPenuh(b.masuk)}, keluar ${rupiahPenuh(b.keluar)}`}
                className={cn("group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-md px-0.5 pt-1 outline-none focus-visible:ring-2 focus-visible:ring-primary/30", b.periode === aktif?.periode ? "bg-primary/[0.06]" : "hover:bg-muted")}
              >
                <div className="flex h-full w-full items-end justify-center gap-0.5">
                  <span className="w-2/5 rounded-t-sm bg-emerald-500" style={{ height: `${(b.masuk / maks) * 100}%`, minHeight: b.masuk ? 2 : 0 }} />
                  <span className="w-2/5 rounded-t-sm bg-rose-400" style={{ height: `${(b.keluar / maks) * 100}%`, minHeight: b.keluar ? 2 : 0 }} />
                </div>
                <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                  {kunci.has(b.periode) ? <Lock className="size-2.5" aria-label="sudah tutup buku" /> : null}
                  {b.label.slice(0, 3)} {b.periode.slice(2, 4)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Bulan</th>
                <th className="px-3 py-2 text-right font-medium">Saldo awal</th>
                <th className="px-3 py-2 text-right font-medium">Masuk</th>
                <th className="px-3 py-2 text-right font-medium">Keluar</th>
                <th className="px-3 py-2 text-right font-medium">Bersih</th>
                <th className="px-3 py-2 text-right font-medium">Saldo akhir</th>
              </tr>
            </thead>
            <tbody>
              {[...bulan].reverse().map((b) => (
                <tr key={b.periode} onClick={() => setPilih(b.periode)} className={cn("cursor-pointer border-t hover:bg-muted/40", b.periode === aktif?.periode && "bg-primary/[0.04]")}>
                  <td className="px-3 py-2 font-medium">
                    <span className="inline-flex items-center gap-1.5">{kunci.has(b.periode) ? <Lock className="size-3 text-muted-foreground" aria-label="sudah tutup buku" /> : null}{b.label}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{rupiahRingkas(b.saldoAwal)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{rupiahRingkas(b.masuk)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-rose-700">{rupiahRingkas(b.keluar)}</td>
                  <td className={cn("px-3 py-2 text-right font-medium tabular-nums", b.bersih < 0 && "text-rose-700")}>{rupiahRingkas(b.bersih)}</td>
                  <td className={cn("px-3 py-2 text-right font-semibold tabular-nums", b.saldoAkhir < 0 && "text-rose-700")}>{rupiahRingkas(b.saldoAkhir)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {aktif ? (
        <section className="surface grid gap-4 p-4 md:p-5">
          <h3 className="text-base font-semibold">Rincian {aktif.label}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <Rincian judul="Uang masuk" total={aktif.masuk} baris={aktif.rincianMasuk} warna="text-emerald-700" />
            <Rincian judul="Uang keluar" total={aktif.keluar} baris={aktif.rincianKeluar} warna="text-rose-700" />
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Rekening</th>
                  <th className="px-3 py-2 text-right font-medium">Saldo awal</th>
                  <th className="px-3 py-2 text-right font-medium">Masuk</th>
                  <th className="px-3 py-2 text-right font-medium">Keluar</th>
                  <th className="px-3 py-2 text-right font-medium">Saldo akhir</th>
                </tr>
              </thead>
              <tbody>
                {aktif.perAkun.map((a) => (
                  <tr key={a.code} className="border-t">
                    <td className="px-3 py-2">{a.code} · {a.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{rupiahPenuh(a.saldoAwal)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{rupiahPenuh(a.masuk)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{rupiahPenuh(a.keluar)}</td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">{rupiahPenuh(a.saldoAkhir)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">Masuk/keluar per rekening termasuk pindah dana antar rekening, jadi totalnya bisa lebih besar dari angka arus kas di atas.</p>
        </section>
      ) : null}
    </div>
  );
}

function Rincian({ judul, total, baris, warna }: { judul: string; total: number; baris: { kategori: string; label: string; nilai: number }[]; warna: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-baseline justify-between">
        <h4 className="text-sm font-semibold">{judul}</h4>
        <span className={cn("font-semibold tabular-nums", warna)}>{rupiahPenuh(total)}</span>
      </div>
      {baris.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Tidak ada.</p>
      ) : (
        <ul className="mt-2 grid gap-1.5">
          {baris.map((b) => (
            <li key={b.kategori} className="grid gap-1">
              <div className="flex justify-between gap-3 text-sm">
                <span>{b.label}</span>
                <span className="tabular-nums">{rupiahPenuh(b.nilai)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted">
                <div className={cn("h-full rounded-full", warna === "text-emerald-700" ? "bg-emerald-500" : "bg-rose-400")} style={{ width: `${total ? (b.nilai / total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
