"use client";

import { AlertTriangle, CheckCircle2, Download, FileCode2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/notifikasi";
import { tanyaSimpan } from "@/components/ui/popup-global";
import type { HasilCoretax } from "@/lib/coretax";
import { awalBulanLokal, hariIniLokal } from "@/lib/tanggal-lokal";
import { cn } from "@/lib/utils";

type Pratinjau = Omit<HasilCoretax, "xml">;

const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const formatNpwp = (d: string | null) => (d ? d.replace(/^(\d{4})(\d{4})(\d{4})(\d{4})$/, "$1 $2 $3 $4") : "-");

export function EksporCoretax() {
  const [mulai, setMulai] = useState(awalBulanLokal);
  const [sampai, setSampai] = useState(hariIniLokal);
  const [data, setData] = useState<{ kunci: string; isi: Pratinjau } | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const [ulang, setUlang] = useState(0);
  const [npwp, setNpwp] = useState("");
  const [nitku, setNitku] = useState("");
  const [ubahNpwp, setUbahNpwp] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);

  const kunci = `${mulai}|${sampai}|${ulang}`;
  const memuat = data?.kunci !== kunci && gagal !== kunci;

  useEffect(() => {
    if (!mulai || !sampai || mulai > sampai) return;
    const ctrl = new AbortController();
    fetch(`/api/accounting/coretax?mulai=${mulai}&sampai=${sampai}`, { signal: ctrl.signal, cache: "no-store" })
      .then(async (res) => {
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error ?? "Gagal memuat");
        setData({ kunci, isi: d as Pratinjau });
        setGagal(null);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setGagal(kunci);
      });
    return () => ctrl.abort();
  }, [kunci, mulai, sampai]);

  const isi = data?.isi;
  const punyaNpwp = Boolean(isi?.identitas.npwp);
  const bermasalah = isi?.faktur.filter((f) => f.masalah.length > 0) ?? [];

  const simpanNpwp = async () => {
    if (!(await tanyaSimpan("Simpan NPWP perusahaan?", "Dipakai sebagai NPWP penjual di file e-Faktur."))) return;
    try {
      setMenyimpan(true);
      const res = await fetch("/api/accounting/coretax", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ npwp, nitku: nitku || null }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Gagal menyimpan");
      toast.success("NPWP perusahaan disimpan");
      setUbahNpwp(false);
      setUlang((u) => u + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan NPWP");
    } finally {
      setMenyimpan(false);
    }
  };

  const formNpwp = (
    <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="grid gap-1.5">
        <Label htmlFor="npwp-perusahaan">NPWP perusahaan (15/16 digit)</Label>
        <Input id="npwp-perusahaan" inputMode="numeric" value={npwp} onChange={(e) => setNpwp(e.target.value)} placeholder="0012 3456 7890 1234" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="nitku-perusahaan">NITKU (opsional, 22 digit)</Label>
        <Input id="nitku-perusahaan" inputMode="numeric" value={nitku} onChange={(e) => setNitku(e.target.value)} placeholder="Kosongkan untuk kantor pusat" />
      </div>
      <div className="flex gap-2">
        {punyaNpwp ? <Button variant="outline" onClick={() => setUbahNpwp(false)}>Batal</Button> : null}
        <Button disabled={menyimpan || npwp.replace(/\D/g, "").length < 15} onClick={() => void simpanNpwp()}>Simpan</Button>
      </div>
    </div>
  );

  return (
    <section className="surface mt-5 p-4 md:p-5" aria-labelledby="judul-coretax">
      <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600"><FileCode2 className="size-5" /></span>
          <div>
            <h2 id="judul-coretax" className="font-semibold">Ekspor e-Faktur (Coretax)</h2>
            <p className="text-sm text-muted-foreground">File XML Faktur Pajak Keluaran untuk diimpor di Coretax DJP. Kode transaksi 04, DPP Nilai Lain 11/12, tarif 12%.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-end">
          <div className="grid gap-1.5">
            <Label htmlFor="coretax-mulai" className="text-xs">Dari</Label>
            <Input id="coretax-mulai" type="date" value={mulai} max={sampai} onChange={(e) => setMulai(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="coretax-sampai" className="text-xs">Sampai</Label>
            <Input id="coretax-sampai" type="date" value={sampai} min={mulai} onChange={(e) => setSampai(e.target.value)} />
          </div>
        </div>
      </div>

      {gagal === kunci ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Data e-Faktur tidak dapat dimuat. <button type="button" className="font-semibold underline" onClick={() => setUlang((u) => u + 1)}>Coba lagi</button>
        </div>
      ) : !isi ? (
        <div className="h-28 animate-pulse rounded-lg bg-muted" aria-busy="true" />
      ) : (
        <div className={cn("space-y-4 transition-opacity", memuat && "opacity-60")} aria-busy={memuat}>
          {!punyaNpwp || ubahNpwp ? (
            <div className="space-y-2">
              {!punyaNpwp ? <p className="text-sm font-medium text-amber-700">Isi NPWP perusahaan dulu. NPWP ini dicantumkan sebagai penjual di setiap faktur.</p> : null}
              {formNpwp}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              NPWP penjual <span className="font-medium text-foreground tabular-nums">{formatNpwp(isi.identitas.npwp)}</span>{" "}
              <button
                type="button"
                className="font-medium text-primary underline-offset-2 hover:underline"
                onClick={() => {
                  setNpwp(isi.identitas.npwp ?? "");
                  setNitku(isi.identitas.nitku ?? "");
                  setUbahNpwp(true);
                }}
              >
                Ubah
              </button>
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Faktur siap", `${isi.siap} dari ${isi.faktur.length}`],
              ["DPP", rupiah(isi.total.dpp)],
              ["DPP Nilai Lain (11/12)", rupiah(isi.total.dppNilaiLain)],
              ["PPN 12%", rupiah(isi.total.ppn)],
            ].map(([label, nilai]) => (
              <div key={label} className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-1 font-semibold tabular-nums">{nilai}</div>
              </div>
            ))}
          </div>

          {bermasalah.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <AlertTriangle className="size-4" /> {bermasalah.length} tagihan belum bisa diekspor
              </p>
              <ul className="mt-2 space-y-1 text-sm text-amber-900">
                {bermasalah.slice(0, 8).map((f) => (
                  <li key={f.invoiceId}>
                    <span className="font-medium">{f.nomor}</span> · {f.klien}: {f.masalah.join(", ")}
                  </li>
                ))}
                {bermasalah.length > 8 ? <li className="text-amber-700">dan {bermasalah.length - 8} lainnya</li> : null}
              </ul>
              <p className="mt-2 text-xs text-amber-800">Lengkapi NPWP & alamat klien di halaman Klien, lalu buka panel ini lagi.</p>
            </div>
          ) : isi.faktur.length > 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> Semua tagihan kena PPN di periode ini siap diekspor.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada tagihan kena PPN di periode ini.</p>
          )}

          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Setelah impor di Coretax (Faktur Keluaran → Impor Data), cek status upload dan nilai PPN-nya sebelum faktur diterbitkan. Selisih Rp 1 per baris bisa terjadi karena pembulatan per barang.
            </p>
            {isi.siap > 0 && punyaNpwp ? (
              <a
                href={`/api/accounting/coretax?mulai=${mulai}&sampai=${sampai}&unduh=1`}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Download className="size-4" /> Unduh XML ({isi.siap} faktur)
              </a>
            ) : (
              <Button disabled className="shrink-0"><Download className="size-4" /> Unduh XML</Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
