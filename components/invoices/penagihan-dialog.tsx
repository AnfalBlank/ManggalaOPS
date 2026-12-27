"use client";

import { CalendarClock, HandCoins, ListChecks, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/notifikasi";
import { konfirmasi, tanyaSimpan } from "@/components/ui/popup-global";
import type { DataPenagihan, StatusTermin } from "@/lib/penagihan";
import { hariIniLokal } from "@/lib/tanggal-lokal";
import { cn } from "@/lib/utils";

const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const tglPanjang = (kunci: string) => format(new Date(`${kunci}T00:00:00`), "d MMM yyyy", { locale: localeId });

const GAYA_STATUS: Record<StatusTermin, { label: string; kelas: string }> = {
  lunas: { label: "Lunas", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  sebagian: { label: "Dibayar sebagian", kelas: "bg-amber-50 text-amber-700 ring-amber-200" },
  telat: { label: "Telat", kelas: "bg-rose-50 text-rose-700 ring-rose-200" },
  belum: { label: "Belum jatuh tempo", kelas: "bg-slate-50 text-slate-600 ring-slate-200" },
};

const CATATAN_CEPAT = ["Telepon tidak diangkat", "Klien minta tagihan dikirim ulang", "Sedang diproses bagian keuangan klien", "Klien minta revisi faktur"];

type BarisTermin = { label: string; amount: string; dueDate: string };

function tambahHariKunci(kunci: string, hari: number) {
  const d = new Date(`${kunci}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

async function kirim(invoiceId: number, body: Record<string, unknown>): Promise<DataPenagihan> {
  const res = await fetch(`/api/invoices/${invoiceId}/penagihan`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
  return data as DataPenagihan;
}

export function PenagihanDialog({ invoiceId, nomor }: { invoiceId: number; nomor: string }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [tab, setTab] = useState<"catatan" | "termin">("catatan");
  const [data, setData] = useState<DataPenagihan | null>(null);
  const [gagalMuat, setGagalMuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);

  // Form catatan
  const [catatan, setCatatan] = useState("");
  const [janji, setJanji] = useState("");
  // Form termin
  const [termin, setTermin] = useState<BarisTermin[]>([]);

  const muat = useCallback(async () => {
    setGagalMuat(false);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/penagihan`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const d = (await res.json()) as DataPenagihan;
      setData(d);
      setTermin(d.termin.map((t) => ({ label: t.label, amount: String(t.amount), dueDate: t.dueDate })));
    } catch {
      setGagalMuat(true);
    }
  }, [invoiceId]);

  useEffect(() => {
    if (!buka) return;
    const t = window.setTimeout(() => void muat(), 0);
    return () => window.clearTimeout(t);
  }, [buka, muat]);

  const jumlahTermin = useMemo(() => termin.reduce((s, t) => s + (Number(t.amount) || 0), 0), [termin]);
  const selisih = data ? data.total - jumlahTermin : 0;

  const pakaiPola = (persen: number[]) => {
    if (!data) return;
    const awal = data.tanggalTerbit;
    let sisa = data.total;
    setTermin(
      persen.map((p, i) => {
        const nominal = i === persen.length - 1 ? sisa : Math.round((data.total * p) / 100);
        sisa -= nominal;
        return { label: `Termin ${i + 1} (${p}%)`, amount: String(nominal), dueDate: tambahHariKunci(awal, 14 + i * 30) };
      }),
    );
  };

  const simpanCatatan = async () => {
    if (!data) return;
    if (!(await tanyaSimpan("Simpan catatan penagihan?", janji ? `Janji bayar ${tglPanjang(janji)} akan muncul di Beranda sampai tagihan lunas.` : undefined))) return;
    try {
      setMenyimpan(true);
      const d = await kirim(invoiceId, { action: "catatan", note: catatan, promiseDate: janji || null });
      setData(d);
      setCatatan("");
      setJanji("");
      toast.success(janji ? `Catatan & janji bayar ${tglPanjang(janji)} disimpan` : "Catatan penagihan disimpan");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan catatan");
    } finally {
      setMenyimpan(false);
    }
  };

  const hapusCatatan = async (noteId: number) => {
    if (!(await konfirmasi({ judul: "Hapus catatan ini?", pesan: "Catatan penagihan dan janji bayarnya dihapus.", teksYa: "Ya, hapus", bahaya: true }))) return;
    try {
      const d = await kirim(invoiceId, { action: "hapus-catatan", noteId });
      setData(d);
      toast.success("Catatan dihapus");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus catatan");
    }
  };

  const simpanTermin = async (kosongkan = false) => {
    const ya = kosongkan
      ? await konfirmasi({ judul: "Hapus jadwal termin?", pesan: "Tagihan kembali dibayar sekaligus sesuai jatuh tempo.", teksYa: "Ya, hapus", bahaya: true })
      : await tanyaSimpan("Simpan jadwal termin?", "Jatuh tempo tagihan ikut diubah menjadi jatuh tempo termin terakhir.");
    if (!ya) return;
    try {
      setMenyimpan(true);
      const d = await kirim(invoiceId, {
        action: "termin",
        termin: kosongkan ? [] : termin.map((t) => ({ label: t.label, amount: Number(t.amount) || 0, dueDate: t.dueDate })),
      });
      setData(d);
      setTermin(d.termin.map((t) => ({ label: t.label, amount: String(t.amount), dueDate: t.dueDate })));
      toast.success(kosongkan ? "Jadwal termin dihapus" : "Jadwal termin disimpan");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan jadwal termin");
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <DialogTrigger render={<Button variant="outline" size="sm"><HandCoins className="size-4" /> Penagihan</Button>} />
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Penagihan {nomor}</DialogTitle>
          <DialogDescription>
            {data ? (
              <>
                {data.clientName} · Total {rupiah(data.total)} · Sudah dibayar {rupiah(data.terbayar)} ·{" "}
                <span className="font-semibold text-foreground">Sisa {rupiah(data.sisa)}</span>
              </>
            ) : gagalMuat ? "Data penagihan tidak dapat dimuat." : "Memuat data penagihan…"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-1 rounded-lg bg-muted p-1" role="tablist">
          {([
            ["catatan", "Catatan & janji bayar", MessageSquareText],
            ["termin", "Jadwal termin", ListChecks],
          ] as const).map(([k, label, Ikon]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors", tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              <Ikon className="size-4" /> {label}
            </button>
          ))}
        </div>

        {gagalMuat ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            Data penagihan tidak dapat dimuat. <button type="button" className="font-semibold underline" onClick={() => void muat()}>Coba lagi</button>
          </div>
        ) : !data ? (
          <div className="space-y-2 py-4" aria-busy="true">
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-12 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : tab === "catatan" ? (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border p-4">
              <div className="grid gap-2">
                <Label htmlFor={`catatan-${invoiceId}`}>Hasil menghubungi klien</Label>
                <Textarea id={`catatan-${invoiceId}`} rows={3} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: Sudah telepon Bu Rina, pembayaran dijadwalkan minggu depan." />
                <div className="flex flex-wrap gap-1.5">
                  {CATATAN_CEPAT.map((c) => (
                    <button key={c} type="button" onClick={() => setCatatan(c)} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground">
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="grid flex-1 gap-2">
                  <Label htmlFor={`janji-${invoiceId}`}>Janji bayar (opsional)</Label>
                  <Input id={`janji-${invoiceId}`} type="date" min={hariIniLokal()} value={janji} onChange={(e) => setJanji(e.target.value)} />
                </div>
                <Button disabled={menyimpan || catatan.trim().length < 2} onClick={() => void simpanCatatan()}>
                  Simpan catatan
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Janji bayar muncul di Beranda dan di daftar tagihan sampai tagihan lunas.</p>
            </div>

            {data.catatan.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Belum ada catatan penagihan untuk tagihan ini.</p>
            ) : (
              <ol className="space-y-2">
                {data.catatan.map((c) => (
                  <li key={c.id} className="flex items-start gap-3 rounded-lg border p-3">
                    <MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm whitespace-pre-line">{c.note}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>{c.createdByName ?? "Pengguna"}{c.createdAt ? ` · ${format(new Date(c.createdAt), "d MMM yyyy HH:mm", { locale: localeId })}` : ""}</span>
                        {c.promiseDate ? (
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ring-1", c.promiseDate < hariIniLokal() ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-amber-50 text-amber-700 ring-amber-200")}>
                            <CalendarClock className="size-3" /> Janji bayar {tglPanjang(c.promiseDate)}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <button type="button" aria-label="Hapus catatan" title="Hapus catatan" onClick={() => void hapusCatatan(c.id)} className="rounded-md p-1.5 text-muted-foreground hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Bagi tagihan jadi beberapa termin dengan jatuh tempo masing-masing. Pembayaran yang masuk otomatis melunasi termin 1 dulu, lalu termin berikutnya.
            </p>
            <div className="flex flex-wrap gap-2">
              <span className="self-center text-xs font-medium text-muted-foreground">Pola cepat:</span>
              <Button type="button" variant="outline" size="sm" onClick={() => pakaiPola([50, 50])}>50 / 50</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => pakaiPola([30, 70])}>30 / 70</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => pakaiPola([30, 40, 30])}>30 / 40 / 30</Button>
            </div>

            {termin.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Belum ada jadwal termin. Tagihan dibayar sekaligus sesuai jatuh tempo.</p>
            ) : (
              <div className="space-y-2">
                {termin.map((t, i) => {
                  const status = data.termin[i] && data.termin[i].amount === Number(t.amount) && data.termin[i].dueDate === t.dueDate ? data.termin[i] : null;
                  return (
                    <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border p-3 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
                      <div className="col-span-2 grid gap-1.5 sm:col-span-1">
                        <Label className="text-xs">Nama termin</Label>
                        <Input value={t.label} onChange={(e) => setTermin(termin.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label className="text-xs">Nominal</Label>
                        <RupiahInput value={t.amount} onChange={(v) => setTermin(termin.map((r, j) => (j === i ? { ...r, amount: v } : r)))} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label className="text-xs">Jatuh tempo</Label>
                        <Input type="date" min={data.tanggalTerbit} value={t.dueDate} onChange={(e) => setTermin(termin.map((r, j) => (j === i ? { ...r, dueDate: e.target.value } : r)))} />
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-1 sm:justify-end">
                        {status ? (
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1", GAYA_STATUS[status.status].kelas)}>{GAYA_STATUS[status.status].label}</span>
                        ) : null}
                        <button type="button" aria-label={`Hapus termin ${i + 1}`} title="Hapus termin" onClick={() => setTermin(termin.filter((_, j) => j !== i))} className="rounded-md p-2 text-muted-foreground hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTermin([...termin, { label: `Termin ${termin.length + 1}`, amount: selisih > 0 ? String(Math.round(selisih)) : "", dueDate: termin.at(-1)?.dueDate ?? data.jatuhTempo ?? data.tanggalTerbit }])}
              >
                <Plus className="size-4" /> Tambah termin
              </Button>
              {termin.length > 0 ? (
                <p className={cn("text-sm", Math.abs(selisih) <= 1 ? "text-emerald-700" : "text-rose-600")}>
                  Jumlah termin {rupiah(jumlahTermin)} {Math.abs(selisih) <= 1 ? "= total tagihan" : selisih > 0 ? `· kurang ${rupiah(selisih)}` : `· lebih ${rupiah(-selisih)}`}
                </p>
              ) : null}
            </div>
          </div>
        )}

        <DialogFooter>
          {tab === "termin" && data ? (
            <>
              {data.termin.length > 0 ? (
                <Button variant="outline" className="text-destructive" disabled={menyimpan} onClick={() => void simpanTermin(true)}>
                  Hapus jadwal termin
                </Button>
              ) : null}
              <Button variant="outline" onClick={() => setBuka(false)}>Tutup</Button>
              <Button disabled={menyimpan || termin.length < 2 || Math.abs(selisih) > 1 || termin.some((t) => !t.label.trim() || !t.dueDate || !(Number(t.amount) > 0))} onClick={() => void simpanTermin()}>
                Simpan jadwal termin
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setBuka(false)}>Tutup</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
