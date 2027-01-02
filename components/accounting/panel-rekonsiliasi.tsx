"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardPaste, Link2, Loader2, RefreshCw, Unlink, Wand2 } from "lucide-react";

import { DialogPenyesuaianSaldo } from "@/components/accounting/dialog-penyesuaian-saldo";
import { DialogTransaksiKas, type Akun } from "@/components/accounting/dialog-transaksi-kas";
import { rupiahPenuh } from "@/components/dashboard/angka";
import { CreateExpenseDialog, type PoPilihan, type PoSupplierPilihan, type SupplierNama } from "@/components/forms/expense-dialogs";
import { RecordPaymentDialog } from "@/components/forms/crud-dialogs";
import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/notifikasi";
import { Textarea } from "@/components/ui/textarea";
import { bacaMutasi } from "@/lib/mutasi-parser";
import type { BarisBukuKas, BarisMutasiTampil, RingkasanRekonAkun, StatusRekon } from "@/lib/rekonsiliasi";
import { cn } from "@/lib/utils";

type OpsiPembayaran = Parameters<typeof RecordPaymentDialog>[0];
type OpsiPengeluaran = {
  paymentAccounts: { code: string; name: string; balance: number }[];
  projects: { id: number; name: string; clientName?: string }[];
  poKlien: PoPilihan[];
  poSupplier: PoSupplierPilihan[];
  suppliers: SupplierNama[];
};

type Data = { ringkasan: RingkasanRekonAkun[]; detail: { buku: BarisBukuKas[]; mutasi: BarisMutasiTampil[] } | null };

const LABEL_STATUS: Record<StatusRekon, { teks: string; kelas: string }> = {
  cocok: { teks: "Cocok", kelas: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  selisih: { teks: "Ada selisih", kelas: "bg-rose-50 text-rose-700 border-rose-200" },
  "belum-diisi": { teks: "Saldo bank belum diisi", kelas: "bg-amber-50 text-amber-800 border-amber-200" },
  "tidak-ada-transaksi": { teks: "Tidak ada transaksi", kelas: "bg-muted text-muted-foreground" },
};

async function kirim(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal memproses");
  return data;
}

export function PanelRekonsiliasi({
  periodeAwal,
  kasBank,
  semuaAkun,
  pembayaran,
  pengeluaran,
  terkunciSampai,
}: {
  periodeAwal: string;
  kasBank: Akun[];
  semuaAkun: Akun[];
  pembayaran: Pick<OpsiPembayaran, "clients" | "invoices" | "paymentAccounts">;
  pengeluaran: OpsiPengeluaran;
  terkunciSampai: string | null;
}) {
  const [periode, setPeriode] = useState(periodeAwal);
  const [akun, setAkun] = useState(kasBank.find((a) => a.code === "1002")?.code ?? kasBank[0]?.code ?? "");
  const [data, setData] = useState<Data | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [versi, setVersi] = useState(0);
  const muatUlang = useCallback(() => setVersi((v) => v + 1), []);
  const terkunci = terkunciSampai != null && periode <= terkunciSampai;

  useEffect(() => {
    let batal = false;
    fetch(`/api/pembukuan/rekonsiliasi?periode=${periode}&akun=${akun}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? "Gagal memuat rekonsiliasi");
        return d as Data;
      })
      .then((d) => {
        if (!batal) {
          setData(d);
          setGalat(null);
        }
      })
      .catch((e: Error) => !batal && setGalat(e.message))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [periode, akun, versi]);

  const gantiPeriode = (p: string) => {
    if (!/^\d{4}-\d{2}$/.test(p)) return;
    setMemuat(true);
    setPeriode(p);
  };
  const gantiAkun = (a: string) => {
    setMemuat(true);
    setAkun(a);
  };

  const cocokkanOtomatis = async () => {
    try {
      const h = await kirim("/api/pembukuan/mutasi", { accountCode: akun, cocokkanSaja: true });
      toast.success(h.dicocokkan > 0 ? `${h.dicocokkan} mutasi berhasil dicocokkan` : "Tidak ada pasangan baru yang ditemukan");
      muatUlang();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal");
    }
  };

  const ringkasAkun = data?.ringkasan.find((r) => r.akun.code === akun);
  const mutasiBaru = data?.detail?.mutasi.filter((m) => m.status === "baru") ?? [];
  const mutasiLain = data?.detail?.mutasi.filter((m) => m.status !== "baru") ?? [];
  const bukuBelum = ringkasAkun && ringkasAkun.jumlahMutasi > 0 ? (data?.detail?.buku.filter((b) => !b.mutasiId) ?? []) : [];
  const setelahCatat = () => {
    // Transaksi baru dicatat dari mutasi: langsung coba cocokkan.
    setTimeout(() => void cocokkanOtomatis(), 300);
  };

  return (
    <div className="grid gap-5">
      <section className="surface grid gap-4 p-4 md:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-base font-semibold">Rekonsiliasi bank</h2>
            <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
              Samakan saldo tiap rekening di aplikasi dengan rekening koran. Isi saldo akhir bulan dari rekening koran, lalu tempel mutasinya supaya transaksi yang belum tercatat kelihatan.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="periode-rekon" className="text-xs">Bulan</Label>
              <Input id="periode-rekon" type="month" value={periode} onChange={(e) => gantiPeriode(e.target.value)} className="w-40" />
            </div>
            <DialogTransaksiKas kasBank={kasBank} semuaAkun={semuaAkun} onTersimpan={muatUlang} />
            {!terkunci ? (
              <DialogPenyesuaianSaldo
                periodeKoran={periode}
                saldoKoran={Object.fromEntries((data?.ringkasan ?? []).map((r) => [r.akun.code, r.saldoBank]))}
                onTersimpan={muatUlang}
              />
            ) : null}
          </div>
        </div>
        {terkunci ? <p className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-700">Buku bulan ini sudah ditutup, jadi hanya bisa dilihat.</p> : null}
        {galat ? <p className="text-sm text-rose-700">{galat}</p> : null}

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Rekening</th>
                <th className="px-3 py-2 text-right font-medium">Saldo buku</th>
                <th className="px-3 py-2 font-medium">Saldo rekening koran (akhir bulan)</th>
                <th className="px-3 py-2 text-right font-medium">Selisih</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {(data?.ringkasan ?? []).map((r) => (
                <BarisRingkas key={`${r.akun.code}-${periode}`} r={r} periode={periode} dipilih={r.akun.code === akun} onPilih={() => gantiAkun(r.akun.code)} onTersimpan={muatUlang} terkunci={terkunci} />
              ))}
              {memuat && !data ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground"><Loader2 className="mx-auto size-4 animate-spin" /></td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {ringkasAkun ? (
        <section className="surface grid gap-4 p-4 md:p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h3 className="text-base font-semibold">{ringkasAkun.akun.name}</h3>
              <p className="text-sm text-muted-foreground">
                Saldo awal {rupiahPenuh(ringkasAkun.saldoAwalBuku)} · masuk {rupiahPenuh(ringkasAkun.masukBuku)} · keluar {rupiahPenuh(ringkasAkun.keluarBuku)} · saldo buku {rupiahPenuh(ringkasAkun.saldoBuku)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!terkunci ? <ImporMutasi akun={ringkasAkun.akun} periode={periode} onSelesai={muatUlang} /> : null}
              {!terkunci && ringkasAkun.jumlahMutasi > 0 ? (
                <Button variant="outline" className="gap-2" onClick={cocokkanOtomatis}><Wand2 className="size-4" /> Cocokkan otomatis</Button>
              ) : null}
              <Button variant="ghost" size="icon" aria-label="Muat ulang" onClick={muatUlang}><RefreshCw className={cn("size-4", memuat && "animate-spin")} /></Button>
            </div>
          </div>

          {ringkasAkun.selisih != null && Math.abs(ringkasAkun.selisih) >= 1 ? (
            <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div>
                Rekening koran {ringkasAkun.selisih > 0 ? "lebih besar" : "lebih kecil"} {rupiahPenuh(Math.abs(ringkasAkun.selisih))} dari buku.{" "}
                {ringkasAkun.selisih > 0
                  ? "Biasanya ada uang masuk (pembayaran customer, bunga) yang belum dicatat, atau pengeluaran yang tercatat dobel."
                  : "Biasanya ada pengeluaran / biaya bank yang belum dicatat, atau pembayaran customer tercatat di rekening yang salah."}{" "}
                {ringkasAkun.jumlahMutasi === 0 ? "Tempel mutasi rekening bulan ini supaya aplikasi bisa menunjukkan transaksi mana yang belum tercatat." : null}
              </div>
            </div>
          ) : null}

          {ringkasAkun.jumlahMutasi === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Belum ada mutasi rekening untuk bulan ini. Salin mutasi dari internet banking (Mandiri/BCA: menu mutasi rekening → unduh CSV atau blok tabelnya), lalu klik <span className="font-medium text-foreground">Tempel mutasi</span>.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="grid content-start gap-2">
                <h4 className="text-sm font-semibold">Mutasi rekening belum tercatat ({mutasiBaru.length})</h4>
                {mutasiBaru.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> Semua mutasi sudah cocok dengan catatan.</p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {mutasiBaru.map((m) => (
                      <BarisMutasiBaru key={m.id} m={m} akun={ringkasAkun.akun} kasBank={kasBank} semuaAkun={semuaAkun} pembayaran={pembayaran} pengeluaran={pengeluaran} onBerubah={muatUlang} onTercatat={setelahCatat} terkunci={terkunci} />
                    ))}
                  </ul>
                )}
              </div>
              <div className="grid content-start gap-2">
                <h4 className="text-sm font-semibold">Ada di buku, tidak ada di mutasi ({bukuBelum.length})</h4>
                {bukuBelum.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> Semua catatan buku ada di mutasi.</p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {bukuBelum.map((b) => (
                      <li key={b.journalId} className="flex items-start justify-between gap-3 p-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate">{b.keterangan}</p>
                          <p className="text-xs text-muted-foreground">{b.tanggal} · cek tanggal / rekening / nominalnya, mungkin salah catat</p>
                        </div>
                        <span className={cn("shrink-0 font-medium tabular-nums", b.nominal < 0 ? "text-rose-700" : "text-emerald-700")}>{rupiahPenuh(b.nominal)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {mutasiLain.length > 0 ? (
                <details className="lg:col-span-2">
                  <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Mutasi yang sudah cocok / diabaikan ({mutasiLain.length})</summary>
                  <ul className="mt-2 divide-y rounded-lg border">
                    {mutasiLain.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 p-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate">{m.keterangan}</p>
                          <p className="text-xs text-muted-foreground">{m.tanggal} · {m.status === "cocok" ? "cocok dengan catatan" : "diabaikan"}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className={cn("font-medium tabular-nums", m.nominal < 0 ? "text-rose-700" : "text-emerald-700")}>{rupiahPenuh(m.nominal)}</span>
                          {!terkunci ? (
                            <Button variant="ghost" size="sm" className="gap-1" onClick={async () => { try { await kirim(`/api/pembukuan/mutasi/${m.id}`, { aksi: "lepas" }); muatUlang(); } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal"); } }}>
                              <Unlink className="size-3.5" /> Lepas
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

function BarisRingkas({ r, periode, dipilih, onPilih, onTersimpan, terkunci }: { r: RingkasanRekonAkun; periode: string; dipilih: boolean; onPilih: () => void; onTersimpan: () => void; terkunci: boolean }) {
  const [saldo, setSaldo] = useState(r.saldoBank == null ? "" : String(Math.round(r.saldoBank)));
  const [menyimpan, setMenyimpan] = useState(false);
  const status = LABEL_STATUS[r.status];
  const berubah = saldo !== (r.saldoBank == null ? "" : String(Math.round(r.saldoBank)));
  const simpan = async () => {
    setMenyimpan(true);
    try {
      await kirim("/api/pembukuan/rekonsiliasi", { periode, accountCode: r.akun.code, saldoBank: saldo });
      toast.success("Saldo rekening disimpan");
      onTersimpan();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setMenyimpan(false);
    }
  };
  return (
    <tr className={cn("border-t align-middle", dipilih && "bg-primary/[0.04]")}>
      <td className="px-3 py-2">
        <button type="button" onClick={onPilih} className="text-left font-medium text-primary hover:underline">
          {r.akun.code} · {r.akun.name}
        </button>
        {r.mutasiBaru > 0 ? <p className="text-xs text-amber-700">{r.mutasiBaru} mutasi belum tercatat</p> : null}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{rupiahPenuh(r.saldoBuku)}</td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-2">
          <RupiahInput value={saldo} onChange={setSaldo} placeholder="Saldo di rekening koran" disabled={terkunci} />
          {berubah && !terkunci ? (
            <Button size="sm" disabled={menyimpan} onClick={simpan}>{menyimpan ? <Loader2 className="size-3.5 animate-spin" /> : "Simpan"}</Button>
          ) : null}
        </div>
      </td>
      <td className={cn("px-3 py-2 text-right font-medium tabular-nums", r.selisih != null && Math.abs(r.selisih) >= 1 && "text-rose-700")}>{r.selisih == null ? "-" : rupiahPenuh(r.selisih)}</td>
      <td className="px-3 py-2">
        <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-xs font-medium", status.kelas)}>{status.teks}</span>
      </td>
    </tr>
  );
}

function BarisMutasiBaru({
  m,
  akun,
  kasBank,
  semuaAkun,
  pembayaran,
  pengeluaran,
  onBerubah,
  onTercatat,
  terkunci,
}: {
  m: BarisMutasiTampil;
  akun: Akun;
  kasBank: Akun[];
  semuaAkun: Akun[];
  pembayaran: Pick<OpsiPembayaran, "clients" | "invoices" | "paymentAccounts">;
  pengeluaran: OpsiPengeluaran;
  onBerubah: () => void;
  onTercatat: () => void;
  terkunci: boolean;
}) {
  const masuk = m.nominal > 0;
  const aksi = async (body: Record<string, unknown>, pesan: string) => {
    try {
      await kirim(`/api/pembukuan/mutasi/${m.id}`, body);
      toast.success(pesan);
      onBerubah();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal");
    }
  };
  const kecil = (label: string) => <Button variant="outline" size="sm">{label}</Button>;
  return (
    <li className="grid gap-2 p-2.5 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="line-clamp-2">{m.keterangan}</p>
          <p className="text-xs text-muted-foreground">{m.tanggal}</p>
        </div>
        <span className={cn("shrink-0 font-semibold tabular-nums", masuk ? "text-emerald-700" : "text-rose-700")}>{rupiahPenuh(m.nominal)}</span>
      </div>
      {terkunci ? null : (
        <div className="flex flex-wrap gap-1.5">
          {m.calon.map((c) => (
            <Button key={c.journalId} variant="secondary" size="sm" className="gap-1" onClick={() => aksi({ aksi: "cocokkan", journalId: c.journalId }, "Dicocokkan")}>
              <Link2 className="size-3.5" /> Pasangkan: {c.keterangan} ({c.tanggal})
            </Button>
          ))}
          {masuk ? (
            <RecordPaymentDialog {...pembayaran} bawaan={{ amount: m.nominal, date: m.tanggal, paymentAccountCode: akun.code }} tombol={kecil("Pembayaran customer")} onTersimpan={onTercatat} />
          ) : (
            <CreateExpenseDialog
              {...pengeluaran}
              bawaan={{ amount: Math.abs(m.nominal), date: m.tanggal, paymentAccountCode: akun.code, description: m.keterangan.slice(0, 120) }}
              tombol={kecil("Pengeluaran")}
              onTersimpan={onTercatat}
            />
          )}
          <DialogTransaksiKas
            kasBank={kasBank}
            semuaAkun={semuaAkun}
            bawaan={{ jenis: masuk ? "masuk" : "keluar", accountCode: akun.code, amount: m.nominal, date: m.tanggal, description: m.keterangan.slice(0, 120) }}
            tombol={kecil(masuk ? "Bunga / lainnya" : "Biaya bank / lainnya")}
            onTersimpan={onTercatat}
          />
          <Button variant="ghost" size="sm" onClick={() => aksi({ aksi: "abaikan" }, "Mutasi diabaikan")}>Abaikan</Button>
        </div>
      )}
    </li>
  );
}

function ImporMutasi({ akun, periode, onSelesai }: { akun: Akun; periode: string; onSelesai: () => void }) {
  const [open, setOpen] = useState(false);
  const [teks, setTeks] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const hasil = useMemo(() => (teks.trim() ? bacaMutasi(teks, Number(periode.slice(0, 4))) : null), [teks, periode]);
  const masuk = hasil?.baris.filter((b) => b.amount > 0).reduce((s, b) => s + b.amount, 0) ?? 0;
  const keluar = hasil?.baris.filter((b) => b.amount < 0).reduce((s, b) => s - b.amount, 0) ?? 0;
  const luarBulan = hasil?.baris.filter((b) => b.date.slice(0, 7) !== periode).length ?? 0;

  const bacaFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) return toast.error("File terlalu besar (maks 2 MB)");
    setTeks(await file.text());
  };

  const simpan = async () => {
    if (!hasil?.baris.length) return;
    setMenyimpan(true);
    try {
      const h = await kirim("/api/pembukuan/mutasi", { accountCode: akun.code, baris: hasil.baris });
      toast.success(`${h.baru} mutasi baru disimpan${h.sudahAda ? `, ${h.sudahAda} sudah ada sebelumnya` : ""}. ${h.dicocokkan} langsung cocok dengan catatan.`);
      setOpen(false);
      setTeks("");
      onSelesai();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-2"><ClipboardPaste className="size-4" /> Tempel mutasi</Button>} />
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tempel mutasi {akun.name}</DialogTitle>
          <DialogDescription>
            Salin tabel mutasi dari internet banking (termasuk baris judul kolomnya), atau pilih file CSV. Kolom yang dikenali: Tanggal, Keterangan, Debit/Kredit (atau Jumlah dengan DB/CR), Saldo. Mutasi yang sama tidak akan tersimpan dua kali.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => void bacaFile(e.target.files?.[0])} />
          <Textarea value={teks} onChange={(e) => setTeks(e.target.value)} rows={8} placeholder={"Tanggal\tKeterangan\tDebit\tKredit\tSaldo\n05/12/2026\tTRSF DARI PT ABC\t\t15.000.000,00\t96.198.820,00"} className="font-mono text-xs" />
          {hasil ? (
            <div className="grid gap-2 rounded-lg border bg-muted/20 p-3 text-sm">
              <p>
                Terbaca <span className="font-semibold">{hasil.baris.length}</span> transaksi · masuk <span className="font-semibold text-emerald-700">{rupiahPenuh(masuk)}</span> · keluar <span className="font-semibold text-rose-700">{rupiahPenuh(keluar)}</span>
              </p>
              {hasil.catatan.map((c) => <p key={c} className="text-xs text-muted-foreground">{c}</p>)}
              {luarBulan > 0 ? <p className="text-xs text-amber-800">{luarBulan} baris bertanggal di luar bulan yang dipilih. Tetap disimpan dan muncul di bulannya masing-masing.</p> : null}
              {hasil.baris.length > 0 ? (
                <div className="max-h-56 overflow-auto rounded border bg-card">
                  <table className="w-full text-xs">
                    <tbody>
                      {hasil.baris.slice(0, 50).map((b, i) => (
                        <tr key={i} className="border-t first:border-t-0">
                          <td className="px-2 py-1 whitespace-nowrap">{b.date}</td>
                          <td className="px-2 py-1">{b.description}</td>
                          <td className={cn("px-2 py-1 text-right tabular-nums whitespace-nowrap", b.amount < 0 ? "text-rose-700" : "text-emerald-700")}>{rupiahPenuh(b.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button disabled={!hasil?.baris.length || menyimpan} onClick={simpan}>{menyimpan ? <Loader2 className="size-4 animate-spin" /> : `Simpan ${hasil?.baris.length ?? 0} mutasi`}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
