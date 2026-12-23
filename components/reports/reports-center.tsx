"use client";

import { useMemo, useState } from "react";
import { endOfMonth, endOfYear, format, startOfMonth, startOfYear, subMonths, subYears } from "date-fns";
import { Briefcase, BarChart3, Calculator, PiggyBank, RotateCcw } from "lucide-react";

import { ExportReportButtons } from "@/components/reports/export-report-buttons";
import { LabaRugiTabel } from "@/components/reports/laba-rugi-tabel";
import type { DataLaba } from "@/lib/laba-rugi";
import type { Kop } from "@/lib/dokumen-pdf";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type ReportRow = Record<string, string | number | null | undefined>;

export type LaporanData = {
  id: "pengeluaran" | "penjualan" | "proyek" | "pajak";
  rows: ReportRow[];
  kunciTanggal: string;
  kunciTanggalCadangan?: string;
  kunciNilai: string;
  labelNilai: string;
  filterNilai?: { kunci: string; nilai: string };
  // Laporan pajak: pisahkan PPN keluaran dan PPN masukan (kolom "Jenis").
  rincianPpn?: boolean;
  // Kolom yang bisa difilter di kartu laporan (mis. Kategori, Jenis, Status).
  filterKunci?: string;
  filterKunci2?: string;
  kolomUang?: string[];
  kolomAngka?: string[];
};

const INFO: Record<LaporanData["id"], { title: string; description: string; icon: typeof Calculator }> = {
  pengeluaran: { title: "Pengeluaran", description: "Semua biaya yang dicatat di periode terpilih.", icon: Calculator },
  penjualan: { title: "Penjualan & tagihan", description: "Calon klien, tagihan terbit, dan pembayaran masuk di periode terpilih.", icon: BarChart3 },
  proyek: { title: "Proyek", description: "Status dan nilai proyek yang mulai (atau tenggatnya) di periode terpilih.", icon: Briefcase },
  pajak: { title: "Pajak (PPN)", description: "PPN keluaran dari tagihan dan PPN masukan dari faktur belanja di periode terpilih.", icon: PiggyBank },
};

const SEMUA = "all";
const iso = (d: Date) => format(d, "yyyy-MM-dd");

// Pilihan periode cepat. "Semua waktu" = tanpa batas tanggal.
function rentangCepat(kode: string): [string, string] {
  const kini = new Date();
  switch (kode) {
    case "bulan-ini": return [iso(startOfMonth(kini)), iso(kini)];
    case "bulan-lalu": { const b = subMonths(kini, 1); return [iso(startOfMonth(b)), iso(endOfMonth(b))]; }
    case "3-bulan": return [iso(startOfMonth(subMonths(kini, 2))), iso(kini)];
    case "tahun-ini": return [iso(startOfYear(kini)), iso(kini)];
    case "tahun-lalu": { const t = subYears(kini, 1); return [iso(startOfYear(t)), iso(endOfYear(t))]; }
    default: return ["", ""];
  }
}
const PERIODE_CEPAT = [
  { kode: "bulan-ini", label: "Bulan ini" },
  { kode: "bulan-lalu", label: "Bulan lalu" },
  { kode: "3-bulan", label: "3 bulan" },
  { kode: "tahun-ini", label: "Tahun ini" },
  { kode: "tahun-lalu", label: "Tahun lalu" },
  { kode: "semua", label: "Semua waktu" },
];

function dalamRentang(value: string | number | null | undefined, dari: string, sampai: string) {
  if (!value) return false;
  const t = new Date(`${String(value).slice(0, 10)}T12:00:00`).getTime();
  if (Number.isNaN(t)) return false;
  if (dari && t < new Date(`${dari}T00:00:00`).getTime()) return false;
  if (sampai && t > new Date(`${sampai}T23:59:59.999`).getTime()) return false;
  return true;
}

const tampilTanggal = (s: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${s}T00:00:00`));
function labelPeriode(dari: string, sampai: string) {
  if (!dari && !sampai) return "Semua waktu";
  if (!dari) return `s/d ${tampilTanggal(sampai)}`;
  if (!sampai) return `sejak ${tampilTanggal(dari)}`;
  return `${tampilTanggal(dari)} s/d ${tampilTanggal(sampai)}`;
}

const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value).replace(/\s/g, " ");
const nilaiUnik = (rows: ReportRow[], kunci: string) => [...new Set(rows.map((r) => String(r[kunci] ?? "")).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));

function PilihFilter({ label, nilai, onUbah, opsi, semuaLabel }: { label: string; nilai: string; onUbah: (v: string) => void; opsi: string[]; semuaLabel: string }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={nilai} onValueChange={(v) => onUbah(v ?? SEMUA)}>
        <SelectTrigger aria-label={label} className="w-full bg-card">
          <SelectValue>{(v: string) => <span className="truncate">{v === SEMUA ? semuaLabel : v}</span>}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={SEMUA}>{semuaLabel}</SelectItem>
          {opsi.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function KartuLaporan({ item, dari, sampai, klien, kop }: { item: LaporanData; dari: string; sampai: string; klien: string; kop?: Kop }) {
  const info = INFO[item.id];
  const [f1, setF1] = useState(SEMUA);
  const [f2, setF2] = useState(SEMUA);

  const dalamPeriode = useMemo(
    () => item.rows.filter((row) => (!dari && !sampai) || dalamRentang(row[item.kunciTanggal] || (item.kunciTanggalCadangan ? row[item.kunciTanggalCadangan] : null), dari, sampai)),
    [item, dari, sampai],
  );
  const adaKlien = item.rows.some((r) => "Klien" in r);
  const terfilterKlien = useMemo(() => (adaKlien && klien !== SEMUA ? dalamPeriode.filter((r) => r.Klien === klien) : dalamPeriode), [adaKlien, dalamPeriode, klien]);
  const opsi1 = item.filterKunci ? nilaiUnik(terfilterKlien, item.filterKunci) : [];
  const opsi2 = item.filterKunci2 ? nilaiUnik(terfilterKlien, item.filterKunci2) : [];
  const n1 = opsi1.includes(f1) ? f1 : SEMUA;
  const n2 = opsi2.includes(f2) ? f2 : SEMUA;
  const rows = terfilterKlien.filter(
    (r) => (!item.filterKunci || n1 === SEMUA || r[item.filterKunci] === n1) && (!item.filterKunci2 || n2 === SEMUA || r[item.filterKunci2] === n2),
  );

  const total = rows
    .filter((row) => !item.filterNilai || row[item.filterNilai.kunci] === item.filterNilai.nilai)
    .reduce((sum, row) => sum + (Number(row[item.kunciNilai]) || 0), 0);
  const jumlahPpn = (jenis: string) => rows.filter((row) => row.Jenis === jenis).reduce((sum, row) => sum + (Number(row.PPN) || 0), 0);
  const ppn = item.rincianPpn ? { keluaran: jumlahPpn("PPN keluaran"), masukan: jumlahPpn("PPN masukan") } : null;
  const selisihPpn = ppn ? ppn.keluaran - ppn.masukan : 0;

  const filterAktif = [
    adaKlien && klien !== SEMUA ? `Klien: ${klien}` : "",
    item.filterKunci && n1 !== SEMUA ? `${item.filterKunci}: ${n1}` : "",
    item.filterKunci2 && n2 !== SEMUA ? `${item.filterKunci2}: ${n2}` : "",
  ].filter(Boolean);

  // Laporan penjualan berisi 3 jenis data yang gak boleh dijumlah jadi satu: dijumlah per jenis.
  const JENIS_PENJUALAN: [string, string][] = [["Tagihan", "Tagihan terbit"], ["Pembayaran", "Pembayaran masuk"], ["Calon klien", "Nilai calon klien"]];
  const perJenis = item.id === "penjualan"
    ? JENIS_PENJUALAN.map(([jenis, label]) => {
        const daftar = rows.filter((r) => r.Jenis === jenis);
        return { label, jumlah: daftar.length, nilai: daftar.reduce((s, r) => s + (Number(r[item.kunciNilai]) || 0), 0) };
      })
    : null;

  const ringkasan: [string, string][] = ppn
    ? [["PPN keluaran", rupiah(ppn.keluaran)], ["PPN masukan (pengurang)", rupiah(ppn.masukan)], [selisihPpn >= 0 ? "PPN kurang bayar (disetor)" : "PPN lebih bayar", rupiah(Math.abs(selisihPpn))]]
    : perJenis
      ? perJenis.map((j) => [`${j.label} (${j.jumlah})`, rupiah(j.nilai)] as [string, string])
      : [["Jumlah data", String(rows.length)], [item.labelNilai, rupiah(total)]];

  // Baris penutup tabel PDF. Penjualan dijumlah per jenis (calon klien, tagihan, pembayaran).
  // Pajak dipisah: keluaran dan masukan dijumlah sendiri-sendiri, lalu selisihnya (masukan mengurangi keluaran).
  const jumlahKolom = (list: ReportRow[]) => Object.fromEntries((item.kolomUang ?? []).map((k) => [k, list.reduce((s, r) => s + (Number(r[k]) || 0), 0)]));
  const barisAkhir = !rows.length || !item.kolomUang?.length
    ? undefined
    : perJenis
      ? perJenis.filter((j) => j.jumlah > 0).map((j) => ({ label: `Jumlah ${j.label.toLowerCase()} (${j.jumlah} data)`, nilai: { [item.kunciNilai]: j.nilai } }))
    : ppn
      ? [
          { label: "Jumlah PPN keluaran", nilai: jumlahKolom(rows.filter((r) => r.Jenis === "PPN keluaran")) },
          { label: "Jumlah PPN masukan (pengurang)", nilai: jumlahKolom(rows.filter((r) => r.Jenis === "PPN masukan")) },
          { label: selisihPpn >= 0 ? "PPN kurang bayar (keluaran - masukan, perlu disetor)" : "PPN lebih bayar (masukan - keluaran)", nilai: { PPN: Math.abs(selisihPpn) } },
        ]
      : [{ label: "Jumlah", nilai: jumlahKolom(rows) }];

  const slug = [item.id, dari || "awal", sampai || "kini", ...filterAktif.map((f) => f.split(": ")[1])].join("-").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").slice(0, 90);

  return (
    <section className="surface flex h-full flex-col gap-4 p-4 md:p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><info.icon className="size-4.5" /></div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{info.title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{info.description}</p>
        </div>
      </div>

      {item.filterKunci ? (
        <div className={`grid gap-3 ${item.filterKunci2 ? "sm:grid-cols-2" : ""}`}>
          <PilihFilter label={item.filterKunci} nilai={n1} onUbah={setF1} opsi={opsi1} semuaLabel={`Semua ${item.filterKunci.toLowerCase()}`} />
          {item.filterKunci2 ? <PilihFilter label={item.filterKunci2} nilai={n2} onUbah={setF2} opsi={opsi2} semuaLabel={`Semua ${item.filterKunci2.toLowerCase()}`} /> : null}
        </div>
      ) : null}

      <div className={`grid gap-2 ${ppn || perJenis ? "sm:grid-cols-3" : "grid-cols-2"}`}>
        {ringkasan.map(([label, nilai], i) => (
          <div key={label} className={`min-w-0 rounded-lg border p-3 ${ppn && i === 2 ? "border-primary/30 bg-primary/[0.05]" : "bg-muted/30"}`}>
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-1 break-words text-base font-bold tabular-nums">{ppn && i === 1 ? `− ${nilai}` : nilai}</div>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {rows.length} baris · {labelPeriode(dari, sampai)}{filterAktif.length ? ` · ${filterAktif.join(" · ")}` : ""}
      </p>

      <div className="mt-auto">
        <ExportReportButtons
          title={`Laporan ${info.title} (${labelPeriode(dari, sampai)})`}
          filenamePrefix={`laporan-${slug}`}
          rows={rows}
          pdf={{ judul: `Laporan ${info.title}`, periode: labelPeriode(dari, sampai), filter: filterAktif, ringkasan, kolomUang: item.kolomUang, kolomAngka: item.kolomAngka, barisAkhir, sorotBarisTerakhir: !!ppn, kop }}
        />
      </div>
    </section>
  );
}

export function ReportsCenter({ laporan, laba, kop }: { laporan: LaporanData[]; laba?: DataLaba | null; kop?: Kop }) {
  const [cepat, setCepat] = useState("bulan-ini");
  const [[dari, sampai], setRentang] = useState<[string, string]>(() => rentangCepat("bulan-ini"));
  const [klien, setKlien] = useState(SEMUA);

  const daftarKlien = useMemo(() => {
    const semua = new Set<string>();
    laporan.forEach((l) => l.rows.forEach((r) => { if (r.Klien) semua.add(String(r.Klien)); }));
    laba?.po.forEach((p) => { if (p.clientName) semua.add(p.clientName); });
    return [...semua].sort((a, b) => a.localeCompare(b, "id"));
  }, [laporan, laba]);

  const pilihCepat = (kode: string) => {
    setCepat(kode);
    setRentang(rentangCepat(kode));
  };
  const ubahTanggal = (i: 0 | 1, v: string) => {
    setCepat("");
    setRentang(i === 0 ? [v, sampai] : [dari, v]);
  };
  const adaUbahan = cepat !== "bulan-ini" || klien !== SEMUA;

  return (
    <PageWrapper>
      <PageHeader title="Laporan" description={<>Atur periode dan filter, lalu unduh PDF, CSV, atau teks. Isi unduhan selalu sama dengan yang tampil.</>} />

      <section aria-label="Periode dan filter laporan" className="surface grid gap-4 p-4 md:p-5">
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Periode</span>
          <div role="group" aria-label="Periode cepat" className="flex flex-wrap gap-1.5">
            {PERIODE_CEPAT.map((p) => (
              <button
                key={p.kode}
                type="button"
                aria-pressed={cepat === p.kode}
                onClick={() => pilihCepat(p.kode)}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${cepat === p.kode ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_auto] lg:items-end">
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Dari tanggal</Label>
            <Input type="date" value={dari} max={sampai || undefined} onChange={(e) => ubahTanggal(0, e.target.value)} className="bg-card" />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Sampai tanggal</Label>
            <Input type="date" value={sampai} min={dari || undefined} onChange={(e) => ubahTanggal(1, e.target.value)} className="bg-card" />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <PilihFilter label="Klien" nilai={klien} onUbah={setKlien} opsi={daftarKlien} semuaLabel="Semua klien" />
          </div>
          {adaUbahan ? (
            <button type="button" onClick={() => { pilihCepat("bulan-ini"); setKlien(SEMUA); }} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-primary hover:bg-primary/[0.06]">
              <RotateCcw className="size-3.5" /> Reset
            </button>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          Menampilkan <span className="font-medium text-foreground">{labelPeriode(dari, sampai)}</span>
          {klien !== SEMUA ? <> untuk <span className="font-medium text-foreground">{klien}</span></> : null}. Filter klien berlaku ke semua laporan yang punya kolom klien.
        </p>
      </section>

      {laba ? <LabaRugiTabel data={laba} dari={dari} sampai={sampai} periode={labelPeriode(dari, sampai)} klien={klien === SEMUA ? null : klien} kop={kop} /> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {laporan.map((item) => (
          <KartuLaporan key={item.id} item={item} dari={dari} sampai={sampai} klien={klien} kop={kop} />
        ))}
      </div>
    </PageWrapper>
  );
}
