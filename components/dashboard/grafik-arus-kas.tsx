"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { rupiahPenuh, rupiahRingkas, sumbuRupiah } from "@/components/dashboard/angka";
import type { BulanArus } from "@/lib/dashboard-data";
import { cn } from "@/lib/utils";

const BIRU = "#257de0";
const ORANYE = "#f47230";
const MERAH = "#ec4647";

type Mode = "arus" | "laba" | "tabel";

function Tip({ active, payload, mode }: { active?: boolean; payload?: { payload: BulanArus }[]; mode: Mode }) {
  if (!active || !payload?.length) return null;
  const b = payload[0].payload;
  return (
    <div className="min-w-48 rounded-lg border bg-popover px-3 py-2.5 text-sm shadow-lg">
      <p className="mb-1.5 font-semibold">{b.labelPanjang}</p>
      {mode === "arus" ? (
        <>
          <Baris warna={BIRU} label="Uang masuk" nilai={b.masuk} />
          <Baris warna={ORANYE} label="Uang keluar" nilai={b.keluar} />
          <div className="mt-1.5 flex justify-between gap-4 border-t pt-1.5 text-muted-foreground">
            <span>Selisih</span>
            <span className="font-semibold text-foreground tabular-nums">{rupiahPenuh(b.laba)}</span>
          </div>
        </>
      ) : (
        <Baris warna={b.laba >= 0 ? BIRU : MERAH} label={b.laba >= 0 ? "Untung kas" : "Rugi kas"} nilai={b.laba} />
      )}
    </div>
  );
}

function Baris({ warna, label, nilai }: { warna: string; label: string; nilai: number }) {
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="inline-flex items-center gap-2 text-muted-foreground">
        <span className="size-2.5 rounded-sm" style={{ background: warna }} aria-hidden />
        {label}
      </span>
      <span className="font-semibold tabular-nums">{rupiahPenuh(nilai)}</span>
    </div>
  );
}

export function GrafikArusKas({ data, labelPeriode }: { data: BulanArus[]; labelPeriode: string }) {
  const [mode, setMode] = useState<Mode>("arus");
  const [siap, setSiap] = useState(false);
  useEffect(() => setSiap(true), []);

  const totalMasuk = data.reduce((s, b) => s + b.masuk, 0);
  const totalKeluar = data.reduce((s, b) => s + b.keluar, 0);

  return (
    <section className="flex min-w-0 flex-col rounded-xl border bg-card shadow-[0_1px_2px_rgb(16_26_51/0.04)]" aria-labelledby="judul-arus-kas">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 id="judul-arus-kas" className="text-base font-semibold">Arus kas 12 bulan terakhir</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Masuk {rupiahRingkas(totalMasuk)}, keluar {rupiahRingkas(totalKeluar)}. Bulan di luar &ldquo;{labelPeriode}&rdquo; dibuat pudar.
          </p>
        </div>
        <div role="tablist" aria-label="Tampilan arus kas" className="inline-flex rounded-lg bg-muted p-0.5 text-sm">
          {([
            ["arus", "Masuk vs keluar"],
            ["laba", "Selisih"],
            ["tabel", "Tabel"],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={mode === k}
              onClick={() => setMode(k)}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                mode === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode !== "tabel" ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-5 pt-3 text-xs text-muted-foreground">
          {mode === "arus" ? (
            <>
              <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: BIRU }} />Uang masuk</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: ORANYE }} />Uang keluar</span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: BIRU }} />Untung kas</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: MERAH }} />Rugi kas</span>
            </>
          )}
        </div>
      ) : null}

      <div className="min-w-0 px-2 pt-2 pb-3 sm:px-3">
        {mode === "tabel" ? (
          <div className="max-h-[300px] overflow-auto px-3">
            <table className="w-full text-sm tabular-nums">
              <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 text-left font-semibold">Bulan</th>
                  <th className="py-2 text-right font-semibold">Masuk</th>
                  <th className="py-2 text-right font-semibold">Keluar</th>
                  <th className="py-2 text-right font-semibold">Selisih</th>
                </tr>
              </thead>
              <tbody>
                {data.map((b) => (
                  <tr key={b.kunci} className={cn("border-b border-border/60 last:border-0", !b.dalamPeriode && "text-muted-foreground")}>
                    <td className="py-2">{b.labelPanjang}</td>
                    <td className="py-2 text-right">{rupiahPenuh(b.masuk)}</td>
                    <td className="py-2 text-right">{rupiahPenuh(b.keluar)}</td>
                    <td className={cn("py-2 text-right font-medium", b.laba < 0 && "text-[#b42318]")}>{rupiahPenuh(b.laba)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-[300px] w-full min-w-0">
            {siap ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 4 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke="#e7e7e7" />
                  <XAxis dataKey="label" axisLine={{ stroke: "#c2c2c2" }} tickLine={false} tick={{ fill: "#666666", fontSize: 12 }} dy={6} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "#666666", fontSize: 12 }} tickFormatter={sumbuRupiah} width={52} />
                  <Tooltip cursor={{ fill: "rgb(29 78 216 / 0.06)" }} content={<Tip mode={mode} />} />
                  {mode === "laba" ? <ReferenceLine y={0} stroke="#c2c2c2" /> : null}
                  {mode === "arus" ? (
                    <>
                      <Bar dataKey="masuk" name="Uang masuk" fill={BIRU} radius={[4, 4, 0, 0]} maxBarSize={22}>
                        {data.map((b) => <Cell key={b.kunci} fillOpacity={b.dalamPeriode ? 1 : 0.35} />)}
                      </Bar>
                      <Bar dataKey="keluar" name="Uang keluar" fill={ORANYE} radius={[4, 4, 0, 0]} maxBarSize={22}>
                        {data.map((b) => <Cell key={b.kunci} fillOpacity={b.dalamPeriode ? 1 : 0.35} />)}
                      </Bar>
                    </>
                  ) : (
                    <Bar dataKey="laba" name="Selisih" radius={[4, 4, 4, 4]} maxBarSize={28}>
                      {data.map((b) => <Cell key={b.kunci} fill={b.laba >= 0 ? BIRU : MERAH} fillOpacity={b.dalamPeriode ? 1 : 0.35} />)}
                    </Bar>
                  )}
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-lg bg-muted/60" />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
