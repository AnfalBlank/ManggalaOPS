"use client";

import { useState } from "react";
import { Loader2, Scale } from "lucide-react";

import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";
import { formatCurrency } from "@/lib/format";
import { parseMoneyInput } from "@/lib/money";
import { hariIniLokal } from "@/lib/tanggal-lokal";
import { cn } from "@/lib/utils";

type Baris = { code: string; name: string; jenis: "kas" | "piutang"; saldoBuku: number; aktual: number | null; selisih: number };
type Modal = { code: string; name: string; saldoBuku: number; aktual: number | null };

/** Hari terakhir bulan lalu (YYYY-MM-DD), dari tanggal lokal hari ini. */
function akhirBulanLalu() {
  const [y, m] = hariIniLokal().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
}

/** Hari terakhir bulan "YYYY-MM"; bila bulan itu belum selesai, pakai hari ini. */
function akhirBulanDari(periode: string) {
  const [y, m] = periode.split("-").map(Number);
  const akhir = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const hariIni = hariIniLokal();
  return akhir > hariIni ? hariIni : akhir;
}

const angka = (teks: string | undefined) => ((teks ?? "").trim() === "" ? null : parseMoneyInput(teks!));
const tandaPlus = (n: number) => `${n > 0 ? "+" : ""}${formatCurrency(n)}`;
const warnaSelisih = (n: number) => (n > 0.5 ? "text-emerald-700" : n < -0.5 ? "text-rose-700" : "text-muted-foreground");

// Menyamakan saldo rekening, piutang, dan (bila perlu) modal di buku dengan kondisi sebenarnya per tanggal.
// Selisih masuk ke Modal; kalau Modal diisi nilai yang benar, sisa selisih masuk ke Laba ditahan. Jurnal selalu seimbang.
export function DialogPenyesuaianSaldo({ onTersimpan, periodeKoran, saldoKoran }: { onTersimpan?: () => void; periodeKoran?: string; saldoKoran?: Record<string, number | null> }) {
  const [buka, setBuka] = useState(false);
  const [tanggal, setTanggal] = useState(() => (periodeKoran ? akhirBulanDari(periodeKoran) : akhirBulanLalu()));
  const [baris, setBaris] = useState<Baris[]>([]);
  const [modal, setModal] = useState<Modal | null>(null);
  const [aktual, setAktual] = useState<Record<string, string>>({});
  const [modalAktual, setModalAktual] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);

  const muat = async (t: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return;
    setMemuat(true);
    try {
      const res = await fetch(`/api/pembukuan/penyesuaian?tanggal=${t}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal memuat saldo");
      const daftar: Baris[] = data.baris;
      setBaris(daftar);
      setModal(data.modal);
      setModalAktual(data.modal?.aktual == null ? "" : String(Math.round(data.modal.aktual)));
      // Saldo rekening koran yang sudah diisi di rekonsiliasi dipakai sebagai isian awal (hanya untuk akhir bulan yang sama).
      const pakaiKoran = Boolean(periodeKoran) && t === akhirBulanDari(periodeKoran!);
      setAktual(
        Object.fromEntries(
          daftar.map((b) => {
            const dariKoran = pakaiKoran && b.jenis === "kas" ? saldoKoran?.[b.code] : null;
            const nilai = b.aktual ?? dariKoran ?? null;
            return [b.code, nilai == null ? "" : String(Math.round(nilai))];
          }),
        ),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memuat saldo");
    } finally {
      setMemuat(false);
    }
  };

  const selisih = (b: Baris) => {
    const a = angka(aktual[b.code]);
    return a == null ? 0 : a - b.saldoBuku;
  };
  const totalAset = baris.reduce((s, b) => s + selisih(b), 0);
  const modalBaru = angka(modalAktual);
  const selisihModal = modal && modalBaru != null ? modalBaru - modal.saldoBuku : null;
  const keLabaDitahan = selisihModal == null ? 0 : totalAset - selisihModal;
  const adaIsi = baris.some((b) => angka(aktual[b.code]) != null) || modalBaru != null;

  const simpan = async () => {
    const bagian =
      selisihModal == null
        ? [`Selisih ${tandaPlus(totalAset)} masuk ke Modal.`]
        : [`Modal dikoreksi ${tandaPlus(selisihModal)} menjadi ${formatCurrency(modalBaru!)}.`, Math.abs(keLabaDitahan) >= 0.5 ? `Sisa ${tandaPlus(keLabaDitahan)} masuk ke Laba ditahan.` : ""];
    if (!(await tanyaSimpan("Simpan penyesuaian saldo?", `${bagian.filter(Boolean).join(" ")} Jurnal penyesuaian dibuat per ${tanggal}.`))) return;
    setMenyimpan(true);
    try {
      const kirim = Object.fromEntries(baris.filter((b) => angka(aktual[b.code]) != null).map((b) => [b.code, String(angka(aktual[b.code]))]));
      const res = await fetch("/api/pembukuan/penyesuaian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tanggal, aktual: kirim, modalAktual: modalBaru == null ? "" : String(modalBaru) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
      toast.success("Saldo disesuaikan dengan kondisi sebenarnya");
      setBuka(false);
      onTersimpan?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setMenyimpan(false);
    }
  };

  const barisTabel = (b: Baris) => (
    <tr key={b.code} className="border-t">
      <td className="px-3 py-2">
        <div className="font-medium">{b.name}</div>
        <div className="text-xs text-muted-foreground">{b.code}</div>
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(b.saldoBuku)}</td>
      <td className="px-3 py-2">
        <RupiahInput value={aktual[b.code] ?? ""} onChange={(v) => setAktual((s) => ({ ...s, [b.code]: v }))} placeholder="Kosongkan bila sudah benar" />
      </td>
      <td className={cn("px-3 py-2 text-right tabular-nums", warnaSelisih(selisih(b)))}>{angka(aktual[b.code]) == null ? "–" : tandaPlus(selisih(b))}</td>
    </tr>
  );

  const judulKelompok = (teks: string) => (
    <tr className="border-t bg-muted/30">
      <td colSpan={4} className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">{teks}</td>
    </tr>
  );

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <Button
        variant="outline"
        className="gap-2"
        onClick={() => {
          const t = periodeKoran ? akhirBulanDari(periodeKoran) : tanggal;
          setTanggal(t);
          setBuka(true);
          void muat(t);
        }}
      >
        <Scale className="size-4" /> Sesuaikan ke saldo aktual
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Sesuaikan ke saldo aktual</DialogTitle>
          <DialogDescription>
            Isi kondisi sebenarnya pada tanggal yang dipilih: saldo tiap rekening (dari rekening koran), total piutang yang benar, dan modal yang benar bila perlu. Selisihnya dicatat sebagai satu jurnal penyesuaian yang selalu seimbang.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid max-w-56 gap-1.5">
            <Label htmlFor="tgl-penyesuaian">Saldo per tanggal</Label>
            <Input
              id="tgl-penyesuaian"
              type="date"
              value={tanggal}
              max={hariIniLokal()}
              onChange={(e) => {
                setTanggal(e.target.value);
                void muat(e.target.value);
              }}
            />
          </div>
          {memuat || !modal ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Menghitung saldo buku…
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Akun</th>
                      <th className="px-3 py-2 text-right font-medium">Di aplikasi</th>
                      <th className="px-3 py-2 font-medium">Sebenarnya</th>
                      <th className="px-3 py-2 text-right font-medium">Selisih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {judulKelompok("Rekening kas & bank")}
                    {baris.filter((b) => b.jenis === "kas").map(barisTabel)}
                    {judulKelompok("Piutang (tagihan klien yang belum dibayar)")}
                    {baris.filter((b) => b.jenis === "piutang").map(barisTabel)}
                    {judulKelompok("Modal")}
                    <tr className="border-t">
                      <td className="px-3 py-2">
                        <div className="font-medium">{modal.name}</div>
                        <div className="text-xs text-muted-foreground">{modal.code} · opsional</div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(modal.saldoBuku)}</td>
                      <td className="px-3 py-2">
                        <RupiahInput value={modalAktual} onChange={setModalAktual} placeholder="Kosongkan: modal menyesuaikan" />
                      </td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", warnaSelisih(selisihModal ?? totalAset))}>{tandaPlus(selisihModal ?? totalAset)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                {selisihModal == null ? (
                  <p>
                    Total selisih <b>{tandaPlus(totalAset)}</b> masuk ke <b>Modal</b>, jadi modal menjadi <b>{formatCurrency(modal.saldoBuku + totalAset)}</b>.
                  </p>
                ) : (
                  <p>
                    Modal menjadi <b>{formatCurrency(modalBaru!)}</b>. Sisa selisih <b>{tandaPlus(keLabaDitahan)}</b> masuk ke <b>Laba ditahan</b> (akumulasi untung/rugi yang belum tercatat).
                  </p>
                )}
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                <li>
                  Piutang di aplikasi dihitung dari semua tagihan yang belum lunas. Lebih baik hapus dulu tagihan yang salah di menu Tagihan, supaya daftar tagihan dan angka piutang sama. Kolom piutang di sini untuk sisa koreksi saja, dan tidak mengubah daftar tagihan.
                </li>
                <li>Kalau tanggalnya akhir bulan, saldo rekening koran di rekonsiliasi bulan itu ikut terisi. Menyimpan ulang tanggal yang sama mengganti penyesuaian sebelumnya.</li>
              </ul>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button disabled={menyimpan || memuat || !adaIsi} onClick={simpan}>{menyimpan ? <Loader2 className="size-4 animate-spin" /> : "Simpan penyesuaian"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
