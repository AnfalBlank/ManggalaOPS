"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Loader2 } from "lucide-react";

import { useKirimSekali } from "@/components/forms/form-segar";
import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseMoneyInput } from "@/lib/money";
import { hariIniLokal } from "@/lib/tanggal-lokal";
import { PILIHAN_TRANSAKSI_KAS, type JenisTransaksiKas } from "@/lib/transaksi-kas-pilihan";

export type Akun = { code: string; name: string; type: string };

export type TransaksiKasUbah = {
  id: number;
  date: string;
  jenis: JenisTransaksiKas;
  accountCode: string;
  lawanAccountCode: string;
  amount: number;
  description: string;
  referenceCode: string | null;
};

export type BawaanTransaksiKas = { jenis?: JenisTransaksiKas; accountCode?: string; amount?: number; date?: string; description?: string };

type Isi = { pilihan: string; jenis: JenisTransaksiKas; accountCode: string; lawanAccountCode: string; amount: string; date: string; description: string; referenceCode: string };

function isiAwal(kasBank: Akun[], transaksi?: TransaksiKasUbah, bawaan?: BawaanTransaksiKas): Isi {
  if (transaksi) {
    const pilihan = PILIHAN_TRANSAKSI_KAS.find((p) => p.jenis === transaksi.jenis && (p.lawan === transaksi.lawanAccountCode || (p.jenis === "transfer" && transaksi.jenis === "transfer")));
    return {
      pilihan: pilihan?.kode ?? "lainnya",
      jenis: transaksi.jenis,
      accountCode: transaksi.accountCode,
      lawanAccountCode: transaksi.lawanAccountCode,
      amount: String(transaksi.amount),
      date: transaksi.date,
      description: transaksi.description,
      referenceCode: transaksi.referenceCode ?? "",
    };
  }
  const jenis = bawaan?.jenis ?? "keluar";
  const pilihan = PILIHAN_TRANSAKSI_KAS.find((p) => p.jenis === jenis)!;
  const accountCode = bawaan?.accountCode ?? kasBank[0]?.code ?? "1002";
  return {
    pilihan: pilihan.kode,
    jenis,
    accountCode,
    lawanAccountCode: pilihan.lawan ?? kasBank.find((a) => a.code !== accountCode)?.code ?? "",
    amount: bawaan?.amount ? String(Math.round(Math.abs(bawaan.amount))) : "",
    date: bawaan?.date ?? hariIniLokal(),
    description: bawaan?.description ?? "",
    referenceCode: "",
  };
}

const labelAkun = (akun: Akun[], code: string) => {
  const a = akun.find((x) => x.code === code);
  return a ? `${a.code} - ${a.name}` : code || "Pilih akun";
};

/**
 * Catat mutasi kas di luar tagihan & pengeluaran: biaya admin bank, bunga, pindah dana antar rekening, setor/tarik modal.
 * Otomatis terjurnal (masuk arus kas).
 */
export function DialogTransaksiKas({
  kasBank,
  semuaAkun,
  transaksi,
  bawaan,
  tombol,
  onTersimpan,
}: {
  kasBank: Akun[];
  semuaAkun: Akun[];
  transaksi?: TransaksiKasUbah;
  bawaan?: BawaanTransaksiKas;
  tombol?: React.ReactElement;
  onTersimpan?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isi, setIsi] = useState<Isi>(() => isiAwal(kasBank, transaksi, bawaan));
  const { loading, kirim } = useKirimSekali();
  const ubah = (p: Partial<Isi>) => setIsi((l) => ({ ...l, ...p }));

  const pilihCepat = (kode: string) => {
    const p = PILIHAN_TRANSAKSI_KAS.find((x) => x.kode === kode);
    if (!p) return ubah({ pilihan: "lainnya" });
    ubah({
      pilihan: kode,
      jenis: p.jenis,
      lawanAccountCode: p.lawan ?? kasBank.find((a) => a.code !== isi.accountCode)?.code ?? "",
      description: isi.description || p.label,
    });
  };

  const transfer = isi.jenis === "transfer";
  const pilihanLawan = transfer ? kasBank.filter((a) => a.code !== isi.accountCode) : semuaAkun.filter((a) => !kasBank.some((k) => k.code === a.code));
  const bisa = parseMoneyInput(isi.amount) > 0 && isi.description.trim() && isi.accountCode && isi.lawanAccountCode && isi.accountCode !== isi.lawanAccountCode && isi.date;

  const simpan = () =>
    kirim(async () => {
      if (!(await tanyaSimpan(transaksi ? "Simpan perubahan?" : "Catat transaksi kas?", "Transaksi otomatis masuk jurnal dan arus kas."))) return;
      const res = await fetch(transaksi ? `/api/transaksi-kas/${transaksi.id}` : "/api/transaksi-kas", {
        method: transaksi ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...isi, amount: isi.amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Gagal menyimpan");
        return;
      }
      toast.success(transaksi ? "Transaksi kas diperbarui" : "Transaksi kas dicatat");
      setOpen(false);
      onTersimpan?.();
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setIsi(isiAwal(kasBank, transaksi, bawaan)); }}>
      <DialogTrigger render={tombol ?? <Button variant="outline" className="gap-2"><ArrowLeftRight className="size-4" /> Transaksi kas lain</Button>} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{transaksi ? "Ubah transaksi kas" : "Catat transaksi kas lain"}</DialogTitle>
          <DialogDescription>Untuk mutasi rekening yang bukan pembayaran tagihan atau pengeluaran biasa: biaya bank, bunga, pindah dana, modal.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Jenis</Label>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Jenis transaksi kas">
              {PILIHAN_TRANSAKSI_KAS.map((p) => (
                <button
                  key={p.kode}
                  type="button"
                  role="radio"
                  aria-checked={isi.pilihan === p.kode}
                  onClick={() => pilihCepat(p.kode)}
                  className={`rounded-full border px-3 py-1 text-sm transition-colors ${isi.pilihan === p.kode ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{transfer ? "Dari rekening" : isi.jenis === "masuk" ? "Masuk ke rekening" : "Keluar dari rekening"}</Label>
              <Select value={isi.accountCode} onValueChange={(v) => ubah({ accountCode: v ?? isi.accountCode })}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string) => labelAkun(kasBank, v)}</SelectValue></SelectTrigger>
                <SelectContent>{kasBank.map((a) => <SelectItem key={a.code} value={a.code}>{a.code} - {a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>{transfer ? "Ke rekening" : "Dicatat sebagai (akun lawan)"}</Label>
              <Select value={isi.lawanAccountCode} onValueChange={(v) => ubah({ lawanAccountCode: v ?? isi.lawanAccountCode, pilihan: transfer ? isi.pilihan : "lainnya" })}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string) => labelAkun(semuaAkun, v)}</SelectValue></SelectTrigger>
                <SelectContent>{pilihanLawan.map((a) => <SelectItem key={a.code} value={a.code}>{a.code} - {a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Tanggal (sesuai mutasi)</Label>
              <Input type="date" value={isi.date} max={hariIniLokal()} onChange={(e) => ubah({ date: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Nominal</Label>
              <RupiahInput value={isi.amount} onChange={(v) => ubah({ amount: v })} placeholder="6500" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Keterangan</Label>
            <Input value={isi.description} onChange={(e) => ubah({ description: e.target.value })} placeholder="Contoh: Biaya admin bulanan Mandiri" />
          </div>
          <div className="grid gap-2">
            <Label>No. referensi (boleh kosong)</Label>
            <Input value={isi.referenceCode} onChange={(e) => ubah({ referenceCode: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button disabled={!bisa || loading} onClick={simpan}>{loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
