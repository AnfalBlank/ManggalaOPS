import { Banknote, ClipboardCheck, FileSignature, FileText, UserPlus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { rupiahPenuh, rupiahRingkas, waktuRelatif } from "@/components/dashboard/angka";
import type { Aktivitas, BarisKlien, DataDashboard, TahapAlur } from "@/lib/dashboard-data";
import { namaProyek } from "@/lib/label-status";

export function Panel({ judul, keterangan, aksi, children, className = "" }: { judul: string; keterangan?: ReactNode; aksi?: ReactNode; children: ReactNode; className?: string }) {
  const id = `panel-${judul.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col rounded-xl border bg-card shadow-[0_1px_2px_rgb(16_26_51/0.04)] ${className}`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold">{judul}</h2>
          {keterangan ? <p className="mt-0.5 text-sm text-muted-foreground">{keterangan}</p> : null}
        </div>
        {aksi}
      </div>
      {children}
    </section>
  );
}

export function TautanSemua({ href, children = "Lihat semua" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-primary/[0.06] focus-visible:ring-2 focus-visible:ring-primary/30 outline-none">
      {children}
    </Link>
  );
}

// Alur penjualan: tiap tahap satu baris, batang = nilai rupiah relatif ke tahap terbesar.
export function AlurPenjualan({ alur }: { alur: TahapAlur[] }) {
  const maks = Math.max(...alur.map((a) => a.nilai), 1);
  const dibuat = alur.find((a) => a.kunci === "penawaran");
  const diterima = alur.find((a) => a.kunci === "diterima");
  const rasio = dibuat && dibuat.jumlah ? Math.round(((diterima?.jumlah ?? 0) / dibuat.jumlah) * 100) : null;
  return (
    <Panel
      judul="Alur penjualan"
      keterangan={rasio === null ? "Belum ada penawaran di periode ini." : `${rasio}% penawaran di periode ini sudah diterima klien.`}
    >
      <ol className="flex flex-col gap-1 px-3 pb-4">
        {alur.map((a) => (
          <li key={a.kunci}>
            <Link href={a.href} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-2 outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-primary/30">
              <span className="truncate text-sm font-medium">
                {a.label} <span className="font-normal text-muted-foreground">· {a.jumlah}</span>
              </span>
              <span className="text-sm font-semibold tabular-nums" title={rupiahPenuh(a.nilai)}>{rupiahRingkas(a.nilai)}</span>
              <span className="col-span-2 h-2 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-[#257de0] transition-[width] duration-500 group-hover:bg-[#1b64be]"
                  style={{ width: `${a.nilai > 0 ? Math.max((a.nilai / maks) * 100, 2) : 0}%` }}
                />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function KlienTerbesar({ data, labelPeriode }: { data: BarisKlien[]; labelPeriode: string }) {
  const maks = Math.max(...data.map((d) => d.nilai), 1);
  return (
    <Panel judul="Klien terbesar" keterangan={`Nilai tagihan terbit, ${labelPeriode.toLowerCase()}.`} aksi={<TautanSemua href="/clients" />}>
      {data.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">Belum ada tagihan terbit di periode ini.</p>
      ) : (
        <ul className="flex flex-col gap-1 px-3 pb-4">
          {data.map((k) => (
            <li key={k.nama}>
              <Link
                href={`/invoices?q=${encodeURIComponent(k.nama)}`}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-2 outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <span className="truncate text-sm font-medium">{k.nama}</span>
                <span className="text-sm font-semibold tabular-nums" title={rupiahPenuh(k.nilai)}>{rupiahRingkas(k.nilai)}</span>
                <span className="col-span-2 flex items-center gap-2">
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-[#257de0] group-hover:bg-[#1b64be]" style={{ width: `${Math.max((k.nilai / maks) * 100, 2)}%` }} />
                  </span>
                  <span className="w-16 text-right text-xs text-muted-foreground">{k.jumlah} tagihan</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const IKON_AKTIVITAS: Record<Aktivitas["jenis"], { ikon: typeof Banknote; kelas: string }> = {
  bayar: { ikon: Banknote, kelas: "bg-[#e7f6ea] text-[#006c10]" },
  tagihan: { ikon: FileText, kelas: "bg-primary/[0.08] text-primary" },
  penawaran: { ikon: FileSignature, kelas: "bg-[#f3effe] text-[#5b3fd0]" },
  po: { ikon: ClipboardCheck, kelas: "bg-[#fff4e5] text-[#a15c00]" },
  calon: { ikon: UserPlus, kelas: "bg-muted text-muted-foreground" },
};

export function AktivitasTerbaru({ data }: { data: Aktivitas[] }) {
  return (
    <Panel judul="Aktivitas terbaru" keterangan="Yang terakhir masuk ke sistem.">
      {data.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">Belum ada aktivitas. Mulai dari tambah calon klien atau buat penawaran.</p>
      ) : (
        <ol className="relative flex flex-col px-3 pb-3">
          {data.map((a, i) => {
            const { ikon: Ikon, kelas } = IKON_AKTIVITAS[a.jenis];
            return (
              <li key={`${a.jenis}-${i}`} className="relative">
                {i < data.length - 1 ? <span aria-hidden className="absolute top-11 bottom-0 left-[1.6rem] w-px bg-border" /> : null}
                <Link href={a.href} className="flex items-start gap-3 rounded-lg px-2 py-2.5 outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-primary/30">
                  <span className={`relative flex size-8 shrink-0 items-center justify-center rounded-full ${kelas}`}>
                    <Ikon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{a.judul}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.keterangan}
                      {a.nilai ? ` · ${rupiahRingkas(a.nilai)}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">{waktuRelatif(a.tanggal)}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

export function ProyekBerjalan({ data, jumlah, rata }: { data: DataDashboard["proyekBerjalan"]; jumlah: number; rata: number }) {
  return (
    <Panel judul="Proyek berjalan" keterangan={jumlah ? `${jumlah} proyek aktif, rata-rata progres ${rata}%.` : "Belum ada proyek aktif."} aksi={<TautanSemua href="/projects?type=In%20Progress" />}>
      <ul className="flex flex-col gap-1 px-3 pb-4">
        {data.map((p) => (
          <li key={p.id}>
            <Link href={`/projects?q=${encodeURIComponent(p.code)}`} className="block rounded-lg px-2 py-2 outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-primary/30">
              <span className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{namaProyek(p.name)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.clientName}</span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  <span className="block font-semibold tabular-nums">{p.progress}%</span>
                  {p.sisaHari === null ? null : p.sisaHari < 0 ? (
                    <span className="block font-medium text-[#b42318]">Lewat {Math.abs(p.sisaHari)} hari</span>
                  ) : (
                    <span className={`block ${p.sisaHari <= 7 ? "font-medium text-[#a15c00]" : "text-muted-foreground"}`}>{p.sisaHari} hari lagi</span>
                  )}
                </span>
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={p.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progres ${namaProyek(p.name)}`}>
                <span className="block h-full rounded-full bg-[#257de0]" style={{ width: `${Math.min(Math.max(p.progress, 0), 100)}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}