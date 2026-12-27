"use client";

import { useMemo } from "react";
import Link from "next/link";

import { ExportReportButtons } from "@/components/reports/export-report-buttons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Kop } from "@/lib/dokumen-pdf";
import { hitungLaba, hitungMargin, type BarisLaba, type DataLaba } from "@/lib/laba-rugi";

const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value).replace(/\s/g, " ");
const persen = (m: number | null) => (m === null ? "-" : `${m.toLocaleString("id-ID")}%`);

function keCsv(rows: BarisLaba[], jenis: "po" | "proyek") {
  return rows.map((b) => ({
    ...(jenis === "po" ? { "No. PO": b.nama, Klien: b.klien, "Nilai PO": Math.round(b.nilaiPo ?? 0) } : { Proyek: b.nama, Klien: b.klien }),
    "Tagihan terbit (dengan PPN)": Math.round(b.tagihanTotal),
    "Pendapatan (tanpa PPN)": Math.round(b.pendapatan),
    "Uang masuk": Math.round(b.uangMasuk),
    "Belanja (tanpa PPN)": Math.round(b.belanja),
    "Untung/rugi": Math.round(b.untung),
    "Margin (%)": b.margin ?? "",
  }));
}

function Tabel({ rows, jenis, total }: { rows: BarisLaba[]; jenis: "po" | "proyek"; total: { tagihanTotal: number; pendapatan: number; uangMasuk: number; belanja: number; untung: number; margin: number | null } }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">Belum ada tagihan atau belanja di periode ini.</p>;
  return (
    <div className="w-full overflow-x-auto rounded-xl border max-xl:border-0">
      <Table className="min-w-[860px] xl:min-w-0">
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead>{jenis === "po" ? "PO klien" : "Proyek"}</TableHead>
            {jenis === "po" ? <TableHead className="text-right">Nilai PO</TableHead> : null}
            <TableHead className="text-right">Pendapatan</TableHead>
            <TableHead className="text-right">Uang masuk</TableHead>
            <TableHead className="text-right">Belanja</TableHead>
            <TableHead className="text-right">Untung/rugi</TableHead>
            <TableHead className="text-right">Margin</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((b) => (
            <TableRow key={b.id}>
              <TableCell className="py-3">
                {jenis === "po" ? (
                  <Link href={`/po/${b.id}`} className="font-medium text-primary underline">PO {b.nama}</Link>
                ) : (
                  <span className="font-medium text-foreground">{b.nama}</span>
                )}
                <p className="text-xs text-muted-foreground">{b.klien}</p>
              </TableCell>
              {jenis === "po" ? <TableCell className="text-right tabular-nums">{rupiah(b.nilaiPo ?? 0)}</TableCell> : null}
              <TableCell className="text-right tabular-nums">{rupiah(b.pendapatan)}</TableCell>
              <TableCell className="text-right tabular-nums">{rupiah(b.uangMasuk)}</TableCell>
              <TableCell className="text-right tabular-nums">{rupiah(b.belanja)}</TableCell>
              <TableCell className={`text-right font-semibold tabular-nums ${b.untung < 0 ? "text-[#b42318]" : "text-[#006c10]"}`}>{rupiah(b.untung)}</TableCell>
              <TableCell className="text-right tabular-nums">{persen(b.margin)}</TableCell>
            </TableRow>
          ))}
          <TableRow className="bg-muted/30 font-semibold">
            <TableCell className="py-3">Jumlah</TableCell>
            {jenis === "po" ? <TableCell className="text-right">-</TableCell> : null}
            <TableCell className="text-right tabular-nums">{rupiah(total.pendapatan)}</TableCell>
            <TableCell className="text-right tabular-nums">{rupiah(total.uangMasuk)}</TableCell>
            <TableCell className="text-right tabular-nums">{rupiah(total.belanja)}</TableCell>
            <TableCell className={`text-right tabular-nums ${total.untung < 0 ? "text-[#b42318]" : "text-[#006c10]"}`}>{rupiah(total.untung)}</TableCell>
            <TableCell className="text-right tabular-nums">{persen(total.margin)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}

const jumlahkan = (list: BarisLaba[]) => {
  const pendapatan = list.reduce((s, b) => s + b.pendapatan, 0);
  const belanja = list.reduce((s, b) => s + b.belanja, 0);
  return { tagihanTotal: list.reduce((s, b) => s + b.tagihanTotal, 0), pendapatan, uangMasuk: list.reduce((s, b) => s + b.uangMasuk, 0), belanja, untung: pendapatan - belanja, margin: hitungMargin(pendapatan - belanja, pendapatan) };
};

export function LabaRugiTabel({ data, dari, sampai, periode, klien, kop }: { data: DataLaba; dari: string; sampai: string; periode: string; klien: string | null; kop?: Kop }) {
  const hasil = useMemo(() => hitungLaba(data, dari || null, sampai || null), [data, dari, sampai]);
  const po = klien ? hasil.po.filter((b) => b.klien === klien) : hasil.po;
  const proyek = klien ? hasil.proyek.filter((b) => b.klien === klien) : hasil.proyek;
  const totalPo = jumlahkan(po);
  const totalProyek = jumlahkan(proyek);
  const filter = klien ? [`Klien: ${klien}`] : [];
  const label = klien ? `${periode} · ${klien}` : periode;
  const slug = `${dari || "awal"}-${sampai || "kini"}${klien ? `-${klien}` : ""}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-");

  const pdf = (jenis: "po" | "proyek", total: ReturnType<typeof jumlahkan>) => ({
    judul: jenis === "po" ? "Laporan untung/rugi per PO klien" : "Laporan untung/rugi per proyek",
    periode,
    filter,
    ringkasan: [["Pendapatan (tanpa PPN)", rupiah(total.pendapatan)], ["Belanja (tanpa PPN)", rupiah(total.belanja)], [total.untung < 0 ? "Rugi" : "Untung", rupiah(total.untung)], ["Margin", persen(total.margin)]] as [string, string][],
    kolomUang: ["Nilai PO", "Tagihan terbit (dengan PPN)", "Pendapatan (tanpa PPN)", "Uang masuk", "Belanja (tanpa PPN)", "Untung/rugi"],
    kolomAngka: ["Margin (%)"],
    barisAkhir: [{ label: "Jumlah", nilai: {
      "Tagihan terbit (dengan PPN)": Math.round(total.tagihanTotal),
      "Pendapatan (tanpa PPN)": Math.round(total.pendapatan),
      "Uang masuk": Math.round(total.uangMasuk),
      "Belanja (tanpa PPN)": Math.round(total.belanja),
      "Untung/rugi": Math.round(total.untung),
      "Margin (%)": total.margin ?? "",
    } }],
    kop,
  });

  return (
    <section className="surface grid gap-6 p-4 md:p-5">
      <div>
        <h2 className="text-base font-semibold text-foreground">Untung/rugi per PO & per proyek</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pendapatan = tagihan yang terbit di periode ini, tanpa PPN. Belanja = pengeluaran di periode ini yang terhubung ke PO/proyek,
          tanpa PPN. Untung = pendapatan − belanja. Uang masuk hanya info (pelunasan tagihan yang sama), tidak ditambahkan lagi.
        </p>
      </div>
      <section className="grid gap-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <h3 className="text-sm font-semibold">Per PO klien</h3>
          <p className="text-sm text-muted-foreground">{po.length} PO · {label}</p>
        </div>
        <Tabel rows={po} jenis="po" total={totalPo} />
        <ExportReportButtons title={`Untung/rugi per PO (${label})`} filenamePrefix={`untung-rugi-per-po-${slug}`} rows={keCsv(po, "po")} pdf={pdf("po", totalPo)} />
      </section>
      <section className="grid gap-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <h3 className="text-sm font-semibold">Per proyek</h3>
          <p className="text-sm text-muted-foreground">{proyek.length} proyek · {label}</p>
        </div>
        <Tabel rows={proyek} jenis="proyek" total={totalProyek} />
        {klien ? null : (
          <p className="text-sm text-muted-foreground">
            Pengeluaran tanpa proyek/PO (biaya kantor umum) di periode ini: {rupiah(hasil.belanjaTanpaProyek)} ({hasil.jumlahTanpaProyek} catatan, tanpa PPN). Tidak masuk tabel di atas.
          </p>
        )}
        <ExportReportButtons title={`Untung/rugi per proyek (${label})`} filenamePrefix={`untung-rugi-per-proyek-${slug}`} rows={keCsv(proyek, "proyek")} pdf={pdf("proyek", totalProyek)} />
      </section>
    </section>
  );
}