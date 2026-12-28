"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { HandCoins, Truck } from "lucide-react";

import { CreateExpenseDialog } from "@/components/forms/expense-dialogs";
import { Button } from "@/components/ui/button";
import type { UtangSupplier } from "@/lib/utang-supplier";
import { cn } from "@/lib/utils";

type DialogData = Omit<React.ComponentProps<typeof CreateExpenseDialog>, "bawaan" | "tombol">;

const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (k: string) => `${Number(k.slice(8, 10))} ${BULAN[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;

const KELOMPOK = [
  { kode: "semua", label: "Semua" },
  { kode: "lewat", label: "Lewat jatuh tempo" },
  { kode: "minggu", label: "7 hari ke depan" },
] as const;

function labelJatuhTempo(u: UtangSupplier) {
  if (u.hariLewat > 0) return { teks: `Lewat ${u.hariLewat} hari`, kelas: "bg-rose-50 text-rose-700 ring-rose-200" };
  if (u.hariLewat === 0) return { teks: "Hari ini", kelas: "bg-amber-50 text-amber-700 ring-amber-200" };
  if (u.hariLewat >= -7) return { teks: `${-u.hariLewat} hari lagi`, kelas: "bg-amber-50 text-amber-700 ring-amber-200" };
  return { teks: tgl(u.jatuhTempo), kelas: "bg-slate-50 text-slate-600 ring-slate-200" };
}

export function PanelUtangSupplier({ data, dialog }: { data: UtangSupplier[]; dialog: DialogData }) {
  const [kelompok, setKelompok] = useState<(typeof KELOMPOK)[number]["kode"]>("semua");
  const total = data.reduce((s, u) => s + u.sisa, 0);
  const lewat = data.filter((u) => u.hariLewat > 0);
  const totalLewat = lewat.reduce((s, u) => s + u.sisa, 0);
  const mingguIni = data.filter((u) => u.hariLewat <= 0 && u.hariLewat >= -7);

  const tampil = kelompok === "lewat" ? lewat : kelompok === "minggu" ? mingguIni : data;

  // Ringkasan per supplier (5 terbesar)
  const perSupplier = useMemo(() => {
    const m = new Map<string, number>();
    for (const u of data) m.set(u.supplier, (m.get(u.supplier) ?? 0) + u.sisa);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [data]);

  return (
    <section className="surface mt-5 p-4 md:p-5" aria-labelledby="judul-utang">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600"><Truck className="size-5" /></span>
          <div>
            <h2 id="judul-utang" className="font-semibold">Utang ke supplier</h2>
            <p className="text-sm text-muted-foreground">PO supplier yang belum lunas dibayar. Pembayaran dicatat sebagai pengeluaran yang dihubungkan ke PO supplier.</p>
          </div>
        </div>
        <div className="flex gap-6 md:text-right">
          <div>
            <div className="text-xs text-muted-foreground">Total utang</div>
            <div className="text-lg font-semibold tabular-nums">{rupiah(total)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Lewat jatuh tempo</div>
            <div className={cn("text-lg font-semibold tabular-nums", totalLewat > 0 ? "text-rose-600" : "text-foreground")}>{rupiah(totalLewat)}</div>
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Tidak ada utang ke supplier. Semua PO supplier yang sudah dikirim sudah lunas dibayar.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Saring utang">
              {KELOMPOK.map((k) => {
                const jumlah = k.kode === "lewat" ? lewat.length : k.kode === "minggu" ? mingguIni.length : data.length;
                return (
                  <button
                    key={k.kode}
                    type="button"
                    role="tab"
                    aria-selected={kelompok === k.kode}
                    onClick={() => setKelompok(k.kode)}
                    className={cn("rounded-full border px-3 py-1 text-xs font-medium", kelompok === k.kode ? "border-primary bg-primary/8 text-primary" : "text-muted-foreground hover:text-foreground")}
                  >
                    {k.label} ({jumlah})
                  </button>
                );
              })}
            </div>

            {tampil.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada utang di kelompok ini.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {tampil.map((u) => {
                  const jt = labelJatuhTempo(u);
                  return (
                    <li key={u.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium">{u.supplier}</span>
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", jt.kelas)} title={u.sumberJatuhTempo === "termin" ? "Dari syarat bayar PO" : u.sumberJatuhTempo === "perkiraan" ? "Perkiraan barang datang (syarat bayar tidak menyebut tempo)" : "Tanggal PO (syarat bayar tidak menyebut tempo)"}>
                            {jt.teks}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          <Link href={`/po-supplier?q=${encodeURIComponent(u.nomor)}`} className="hover:text-foreground hover:underline">{u.nomor}</Link>
                          {u.klien ? ` · untuk ${u.klien}` : ""}
                          {u.poKlien ? ` (PO ${u.poKlien})` : ""} · jatuh tempo {tgl(u.jatuhTempo)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <div className="font-semibold tabular-nums">{rupiah(u.sisa)}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {u.dibayar > 0 ? `dibayar ${rupiah(u.dibayar)} dari ${rupiah(u.total)}` : `dari ${rupiah(u.total)}`}
                            {u.menunggu > 0 ? ` · ${rupiah(u.menunggu)} menunggu persetujuan` : ""}
                          </div>
                        </div>
                        <CreateExpenseDialog
                          {...dialog}
                          bawaan={{ supplierPoId: u.id, clientPoId: u.clientPoId ?? undefined, amount: Math.max(0, u.sisa - u.menunggu), description: `Bayar ${u.nomor} - ${u.supplier}`, supplierName: u.supplier, category: "Project" }}
                          tombol={<Button variant="outline" size="sm" className="shrink-0"><HandCoins className="size-4" /> Bayar</Button>}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <aside className="rounded-lg border p-3">
            <h3 className="mb-2 text-sm font-semibold">Utang terbesar per supplier</h3>
            <ul className="space-y-2">
              {perSupplier.map(([nama, nilai]) => (
                <li key={nama}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="truncate">{nama}</span>
                    <span className="shrink-0 font-medium tabular-nums">{rupiah(nilai)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.max(4, (nilai / (perSupplier[0]?.[1] || 1)) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </section>
  );
}
