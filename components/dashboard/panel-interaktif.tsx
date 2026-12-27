"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { rupiahPenuh, rupiahRingkas } from "@/components/dashboard/angka";
import type { PenawaranNunggu, PoJalan, TagihanTelat, UmurPiutang } from "@/lib/dashboard-data";
import { cn } from "@/lib/utils";

// Urutan terang -> gelap = makin lama telat (satu warna, bertingkat).
const TINGKAT = ["#84b9f3", "#519ced", "#2370cd", "#1757ac", "#0e3d7e"];

export function UmurPiutangPanel({ data, total }: { data: UmurPiutang[]; total: number }) {
  const [sorot, setSorot] = useState<string | null>(null);
  const lewat = data.slice(1).reduce((s, d) => s + d.nilai, 0);
  return (
    <section aria-labelledby="judul-umur" className="flex min-w-0 flex-col rounded-xl border bg-card shadow-[0_1px_2px_rgb(16_26_51/0.04)]">
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0">
          <h2 id="judul-umur" className="text-base font-semibold">Umur piutang</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {total > 0 ? `${rupiahRingkas(lewat)} dari ${rupiahRingkas(total)} sudah lewat jatuh tempo.` : "Semua tagihan sudah lunas."}
          </p>
        </div>
        <Link href="/invoices?type=Overdue" className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-primary outline-none hover:bg-primary/[0.06] focus-visible:ring-2 focus-visible:ring-primary/30">
          Tagih sekarang
        </Link>
      </div>
      {total > 0 ? (
        <div className="px-5 pb-5">
          <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Pembagian piutang menurut umur">
            {data.map((d, i) =>
              d.nilai > 0 ? (
                <span
                  key={d.kunci}
                  onMouseEnter={() => setSorot(d.kunci)}
                  onMouseLeave={() => setSorot(null)}
                  className="h-full transition-opacity first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(d.nilai / total) * 100}%`, background: TINGKAT[i], opacity: sorot && sorot !== d.kunci ? 0.35 : 1, minWidth: 4 }}
                  title={`${d.label}: ${rupiahPenuh(d.nilai)}`}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-4 flex flex-col">
            {data.map((d, i) => (
              <li
                key={d.kunci}
                onMouseEnter={() => setSorot(d.kunci)}
                onMouseLeave={() => setSorot(null)}
                className={cn("flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm transition-colors", sorot === d.kunci && "bg-muted")}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: TINGKAT[i] }} aria-hidden />
                  <span className="truncate">{d.label}</span>
                  <span className="text-xs text-muted-foreground">{d.jumlah}</span>
                </span>
                <span className="font-semibold tabular-nums">{rupiahRingkas(d.nilai)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="flex items-center gap-2 px-5 pb-5 text-sm text-[#006c10]">
          <CheckCircle2 className="size-4" /> Tidak ada piutang.
        </p>
      )}
    </section>
  );
}

type Tab = "telat" | "nunggu" | "po";

export function PusatTindakan({
  telat,
  nunggu,
  poJalan,
  jumlahTelat,
  jumlahNunggu,
  jumlahPo,
  lihatUang,
}: {
  telat: TagihanTelat[];
  nunggu: PenawaranNunggu[];
  poJalan: PoJalan[];
  jumlahTelat: number;
  jumlahNunggu: number;
  jumlahPo: number;
  lihatUang: boolean;
}) {
  const tabs = [
    ...(lihatUang ? [{ kunci: "telat" as Tab, label: "Tagihan telat", jumlah: jumlahTelat }] : []),
    { kunci: "nunggu" as Tab, label: "Nunggu jawaban", jumlah: jumlahNunggu },
    { kunci: "po" as Tab, label: "PO berjalan", jumlah: jumlahPo },
  ];
  const [tab, setTab] = useState<Tab>(tabs[0].kunci);

  return (
    <section aria-labelledby="judul-tindakan" className="flex min-w-0 flex-col rounded-xl border bg-card shadow-[0_1px_2px_rgb(16_26_51/0.04)]">
      <div className="px-5 pt-5">
        <h2 id="judul-tindakan" className="text-base font-semibold">Perlu ditindak</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Urut dari yang paling mendesak.</p>
      </div>
      <div role="tablist" aria-label="Daftar tindakan" className="mt-3 flex flex-wrap gap-x-1 border-b px-4">
        {tabs.map((t) => (
          <button
            key={t.kunci}
            type="button"
            role="tab"
            aria-selected={tab === t.kunci}
            onClick={() => setTab(t.kunci)}
            className={cn(
              "-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/30",
              tab === t.kunci ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            <span className={cn("rounded-full px-1.5 text-xs tabular-nums", tab === t.kunci ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{t.jumlah}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="flex flex-col p-2">
        {tab === "telat" ? (
          telat.length === 0 ? (
            <Kosong teks="Tidak ada tagihan yang telat. Mantap." />
          ) : (
            telat.map((t) => (
              <Baris key={t.id} href={`/invoices?q=${encodeURIComponent(t.code)}`} judul={t.clientName} sub={t.code} kanan={rupiahRingkas(t.sisa)} kananPenuh={rupiahPenuh(t.sisa)}>
                <span className={cn("inline-flex items-center gap-1 text-xs font-medium", t.hariTelat > 60 ? "text-[#b42318]" : "text-[#a15c00]")}>
                  <AlertTriangle className="size-3.5" aria-hidden /> Telat {t.hariTelat} hari
                </span>
              </Baris>
            ))
          )
        ) : null}
        {tab === "nunggu" ? (
          nunggu.length === 0 ? (
            <Kosong teks="Tidak ada penawaran yang nunggu jawaban." />
          ) : (
            nunggu.map((q) => (
              <Baris key={q.id} href={`/quotations?q=${encodeURIComponent(q.code)}`} judul={q.clientName} sub={q.code} kanan={rupiahRingkas(q.total)} kananPenuh={rupiahPenuh(q.total)}>
                {q.sisaHari === null ? (
                  <span className="text-xs text-muted-foreground">Tanpa batas berlaku</span>
                ) : q.sisaHari < 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b42318]"><AlertTriangle className="size-3.5" aria-hidden /> Kedaluwarsa {Math.abs(q.sisaHari)} hari</span>
                ) : (
                  <span className={cn("inline-flex items-center gap-1 text-xs font-medium", q.sisaHari <= 7 ? "text-[#a15c00]" : "text-muted-foreground")}>
                    <Clock className="size-3.5" aria-hidden /> Berlaku {q.sisaHari} hari lagi
                  </span>
                )}
              </Baris>
            ))
          )
        ) : null}
        {tab === "po" ? (
          poJalan.length === 0 ? (
            <Kosong teks="Semua PO sudah selesai." />
          ) : (
            poJalan.map((p) => (
              <Baris key={p.id} href={`/po/${p.id}`} judul={p.clientName} sub={`PO ${p.poNumber} · ${p.jenis === "barang" ? "Pengadaan barang" : "Proyek / jasa"}`} kanan={rupiahRingkas(p.value)} kananPenuh={rupiahPenuh(p.value)}>
                <span className="text-xs font-medium text-primary">{p.posisi}</span>
              </Baris>
            ))
          )
        ) : null}
      </div>
    </section>
  );
}

function Baris({ href, judul, sub, kanan, kananPenuh, children }: { href: string; judul: string; sub: string; kanan: string; kananPenuh: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-primary/30">
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{judul}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
        <span className="mt-0.5 block">{children}</span>
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums" title={kananPenuh}>{kanan}</span>
    </Link>
  );
}

function Kosong({ teks }: { teks: string }) {
  return (
    <p className="flex items-center gap-2 px-3 py-6 text-sm text-muted-foreground">
      <CheckCircle2 className="size-4 text-[#006c10]" aria-hidden /> {teks}
    </p>
  );
}
