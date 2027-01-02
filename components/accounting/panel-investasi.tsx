"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, FileText, HandCoins, Loader2, Plus, Receipt, Trash2 } from "lucide-react";

import { KolomPenandaTangan, usePenandaTangan } from "@/components/forms/pilih-penanda-tangan";
import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { konfirmasi, tanyaSimpan, toast } from "@/components/ui/notifikasi";
import { Textarea } from "@/components/ui/textarea";
import type { JenisGerakInvestasi, RingkasanInvestasi } from "@/lib/investasi";
import { daftarPeriodeTagihan, nomorTagihanReturn, tambahBulan } from "@/lib/investasi-tagihan";
import { batalkanTab, siapkanTab } from "@/lib/dokumen-pdf";
import { urlTtdUser } from "@/lib/ttd-user";
import { formatCurrency } from "@/lib/format";
import { parseMoneyInput } from "@/lib/money";
import { hariIniLokal } from "@/lib/tanggal-lokal";
import { cn } from "@/lib/utils";

type Akun = { code: string; name: string };
type Klien = { id: number; name: string };
export type DokumenInvestasi = {
  companyName?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyAddress?: string | null;
  defaultSignatoryName?: string | null;
  defaultSignatoryTitle?: string | null;
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
};

const LABEL_GERAK: Record<JenisGerakInvestasi, string> = {
  pokok: "Dana dikirim",
  tambah: "Tambah dana",
  kembali: "Pengembalian pokok",
  return: "Return diterima",
};

const kelasSelect = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/30";

function tgl(t: string) {
  return new Date(`${t}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

async function kirim(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
  return data;
}

function DialogInvestasiBaru({ kasBank, klien }: { kasBank: Akun[]; klien: Klien[] }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [isi, setIsi] = useState({ clientId: "", nama: "", pokok: "", persen: "6", tanggal: hariIniLokal(), accountCode: kasBank[0]?.code ?? "", catatan: "" });
  const [simpan, setSimpan] = useState(false);
  const ubah = (k: keyof typeof isi, v: string) => setIsi((s) => ({ ...s, [k]: v }));
  const pokok = parseMoneyInput(isi.pokok);
  const persen = Number(isi.persen.replace(",", "."));
  const bisa = isi.nama.trim() && pokok > 0 && Number.isFinite(persen) && isi.tanggal;

  const jalan = async () => {
    const ket = isi.accountCode ? `Dana ${formatCurrency(pokok)} keluar dari ${kasBank.find((a) => a.code === isi.accountCode)?.name ?? isi.accountCode} dan dicatat sebagai aset investasi (bukan biaya).` : "Uang keluarnya tidak dicatat di sini.";
    if (!(await tanyaSimpan("Simpan investasi?", ket))) return;
    setSimpan(true);
    try {
      await kirim("/api/investasi", "POST", { clientId: isi.clientId || null, nama: isi.nama, pokok: isi.pokok, persenBulanan: isi.persen, tanggalMulai: isi.tanggal, accountCode: isi.accountCode || null, catatan: isi.catatan });
      toast.success("Investasi dicatat");
      setBuka(false);
      setIsi((s) => ({ ...s, clientId: "", nama: "", pokok: "", catatan: "" }));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSimpan(false);
    }
  };

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <Button className="gap-2" onClick={() => setBuka(true)}>
        <Plus className="size-4" /> Catat investasi
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Catat investasi ke klien</DialogTitle>
          <DialogDescription>Dana yang ditanamkan ke klien dengan return bulanan. Dicatat sebagai aset Manggala, bukan biaya.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="inv-klien">Klien (opsional)</Label>
            <select
              id="inv-klien"
              className={kelasSelect}
              value={isi.clientId}
              onChange={(e) => {
                const k = klien.find((x) => String(x.id) === e.target.value);
                setIsi((s) => ({ ...s, clientId: e.target.value, nama: s.nama || k?.name || "" }));
              }}
            >
              <option value="">Tanpa klien</option>
              {klien.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="inv-nama">Nama investasi</Label>
            <Input id="inv-nama" value={isi.nama} onChange={(e) => ubah("nama", e.target.value)} placeholder="Contoh: Investasi PT Maju - proyek gudang" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Nilai pokok</Label>
              <RupiahInput value={isi.pokok} onChange={(v) => ubah("pokok", v)} placeholder="0" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="inv-persen">Return per bulan (%)</Label>
              <Input id="inv-persen" inputMode="decimal" value={isi.persen} onChange={(e) => ubah("persen", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="inv-tgl">Tanggal dana dikirim</Label>
              <Input id="inv-tgl" type="date" max={hariIniLokal()} value={isi.tanggal} onChange={(e) => ubah("tanggal", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="inv-akun">Dikirim dari rekening</Label>
              <select id="inv-akun" className={kelasSelect} value={isi.accountCode} onChange={(e) => ubah("accountCode", e.target.value)}>
                {kasBank.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
                <option value="">Tidak dicatat di sini</option>
              </select>
            </div>
          </div>
          {pokok > 0 && Number.isFinite(persen) ? (
            <p className="rounded-md bg-muted/50 p-2.5 text-sm">Return per bulan: <b>{formatCurrency(Math.round((pokok * persen) / 100))}</b></p>
          ) : null}
          {!isi.accountCode ? (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-900">Pilih ini hanya bila uang keluarnya memang tidak lewat rekening di aplikasi. Kalau dulu sudah tercatat sebagai pengeluaran, lebih baik hapus pengeluaran itu lalu catat dari rekening di sini supaya tidak jadi biaya.</p>
          ) : null}
          <div className="grid gap-1.5">
            <Label htmlFor="inv-catatan">Catatan (opsional)</Label>
            <Textarea id="inv-catatan" rows={2} value={isi.catatan} onChange={(e) => ubah("catatan", e.target.value)} placeholder="Nomor perjanjian, jangka waktu, dsb." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button disabled={!bisa || simpan} onClick={jalan}>{simpan ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogGerak({ inv, jenis, kasBank, tombol }: { inv: RingkasanInvestasi; jenis: "return" | "kembali" | "tambah"; kasBank: Akun[]; tombol: React.ReactNode }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const bawaan = jenis === "return" ? inv.returnPerBulan : jenis === "kembali" ? inv.sisaPokok : 0;
  const [isi, setIsi] = useState({ date: hariIniLokal(), accountCode: kasBank[0]?.code ?? "", amount: "", keterangan: "" });
  const [simpan, setSimpan] = useState(false);
  const judul = jenis === "return" ? "Terima return bulanan" : jenis === "kembali" ? "Pengembalian pokok" : "Tambah dana investasi";
  const penjelasan =
    jenis === "return"
      ? "Dicatat sebagai pendapatan return investasi dan menambah saldo rekening."
      : jenis === "kembali"
        ? "Dana pokok kembali ke rekening. Bukan pendapatan; sisa pokok investasi berkurang."
        : "Dana tambahan keluar dari rekening dan menambah pokok investasi.";

  const jalan = async () => {
    const nominal = parseMoneyInput(isi.amount);
    const ringkas = `${formatCurrency(nominal)} · ${kasBank.find((a) => a.code === isi.accountCode)?.name ?? isi.accountCode} · ${tgl(isi.date)}`;
    const terakhir = jenis === "kembali" && nominal >= inv.sisaPokok;
    if (terakhir) {
      const pesan = `${ringkas}. Pokok kembali semua, investasi otomatis ditandai Selesai dan pengingat return berhenti.${
        inv.kurangBulan > 0 ? ` Perhatian: masih ada return ${inv.kurangBulan} bulan (${formatCurrency(inv.kurangBulan * inv.returnPerBulan)}) yang belum dicatat. Tagih atau catat dulu lewat Terima return.` : ""
      }`;
      if (!(await konfirmasi({ judul: "Pengembalian pokok terakhir?", pesan, teksYa: "Simpan & tutup investasi", bahaya: inv.kurangBulan > 0 }))) return;
    } else if (!(await tanyaSimpan(`${judul}?`, ringkas))) return;
    setSimpan(true);
    try {
      const hasil = await kirim(`/api/investasi/${inv.id}/transaksi`, "POST", { jenis, ...isi });
      toast.success(hasil.status === "selesai" && inv.status === "aktif" ? "Pokok kembali semua. Investasi ditandai selesai." : `${judul} dicatat`);
      setBuka(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSimpan(false);
    }
  };

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <span
        onClick={() => {
          setIsi({ date: hariIniLokal(), accountCode: kasBank[0]?.code ?? "", amount: bawaan > 0 ? String(Math.round(bawaan)) : "", keterangan: "" });
          setBuka(true);
        }}
      >
        {tombol}
      </span>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{judul}</DialogTitle>
          <DialogDescription>{inv.nama}. {penjelasan}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor={`g-tgl-${inv.id}`}>Tanggal</Label>
              <Input id={`g-tgl-${inv.id}`} type="date" max={hariIniLokal()} value={isi.date} onChange={(e) => setIsi((s) => ({ ...s, date: e.target.value }))} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`g-akun-${inv.id}`}>{jenis === "tambah" ? "Dari rekening" : "Masuk ke rekening"}</Label>
              <select id={`g-akun-${inv.id}`} className={kelasSelect} value={isi.accountCode} onChange={(e) => setIsi((s) => ({ ...s, accountCode: e.target.value }))}>
                {kasBank.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Nominal</Label>
            <RupiahInput value={isi.amount} onChange={(v) => setIsi((s) => ({ ...s, amount: v }))} placeholder="0" />
            {jenis === "return" ? <p className="text-xs text-muted-foreground">Perkiraan: {inv.persenBulanan}% × sisa pokok {formatCurrency(inv.sisaPokok)} = {formatCurrency(inv.returnPerBulan)}</p> : null}
            {jenis === "kembali" ? <p className="text-xs text-muted-foreground">Sisa pokok saat ini {formatCurrency(inv.sisaPokok)}. Isi sebagian bila dikembalikan bertahap.</p> : null}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`g-ket-${inv.id}`}>Keterangan (opsional)</Label>
            <Input id={`g-ket-${inv.id}`} value={isi.keterangan} onChange={(e) => setIsi((s) => ({ ...s, keterangan: e.target.value }))} placeholder={jenis === "return" ? "Contoh: Return Januari 2027" : ""} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button disabled={simpan || !(parseMoneyInput(isi.amount) > 0) || !isi.accountCode} onClick={jalan}>{simpan ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const rentang = (dari: string, sampai: string) => `${tgl(dari)} – ${tgl(sampai)}`;

function DialogCetakTagihan({ inv, dokumen }: { inv: RingkasanInvestasi; dokumen: DokumenInvestasi }) {
  const [buka, setBuka] = useState(false);
  const periode = daftarPeriodeTagihan(inv);
  const bawaan = [...periode].reverse().find((p) => !p.lunas) ?? periode[0];
  const [ke, setKe] = useState(bawaan ? String(bawaan.ke) : "");
  const [tunggakan, setTunggakan] = useState(true);
  const [catatan, setCatatan] = useState("");
  const [proses, setProses] = useState(false);
  const ttd = usePenandaTangan(buka, { name: dokumen.defaultSignatoryName, title: dokumen.defaultSignatoryTitle });
  const dipilih = periode.find((p) => String(p.ke) === ke);
  const belumLunasSebelumnya = dipilih ? periode.filter((p) => p.ke < dipilih.ke && !p.lunas).sort((a, b) => a.ke - b.ke) : [];
  const baris = dipilih ? [...(tunggakan ? belumLunasSebelumnya : []), dipilih] : [];
  const total = baris.reduce((s, p) => s + p.nominal, 0);

  const cetak = async () => {
    if (!dipilih) return;
    setProses(true);
    siapkanTab();
    try {
      const { buatTagihanReturnPdf } = await import("@/lib/tagihan-return-pdf");
      const t = ttd.terpilih;
      await buatTagihanReturnPdf(
        {
          nomor: dipilih.nomor,
          tanggal: hariIniLokal(),
          jatuhTempo: dipilih.jatuhTempo,
          klien: inv.clientName ?? inv.nama,
          kontak: inv.clientContact,
          alamat: inv.clientAddress,
          namaInvestasi: inv.nama,
          pokok: inv.sisaPokok,
          persen: inv.persenBulanan,
          baris: baris.map((p) => ({ keterangan: p.ke === dipilih.ke ? `Return investasi bulan ke-${p.ke}` : `Tunggakan return bulan ke-${p.ke}`, periode: rentang(p.dari, p.sampai), nominal: p.nominal })),
          lunas: baris.every((p) => p.lunas),
          catatan,
          signatoryName: ttd.name || dokumen.defaultSignatoryName,
          signatoryTitle: t?.jobTitle || ttd.title || dokumen.defaultSignatoryTitle,
          signatureImageUrl: t ? urlTtdUser(t.id) : dokumen.signatureImageUrl,
          stampImageUrl: dokumen.stampImageUrl,
        },
        dokumen,
      );
      setBuka(false);
    } catch (e) {
      batalkanTab();
      toast.error(e instanceof Error ? e.message : "Gagal membuat PDF");
    } finally {
      setProses(false);
    }
  };

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setBuka(true)} disabled={periode.length === 0}>
        <FileText className="size-4" /> Cetak tagihan
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cetak tagihan return</DialogTitle>
          <DialogDescription>{inv.nama}. PDF hanya untuk dikirim ke klien; pembukuan baru berubah saat return diterima (Terima return).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor={`t-periode-${inv.id}`}>Periode</Label>
            <select id={`t-periode-${inv.id}`} className={kelasSelect} value={ke} onChange={(e) => setKe(e.target.value)}>
              {periode.map((p) => (
                <option key={p.ke} value={p.ke}>
                  Bulan ke-{p.ke} · jatuh tempo {tgl(p.jatuhTempo)} · {p.lunas ? "Lunas" : p.sudahJatuhTempo ? "Belum dibayar" : "Belum jatuh tempo"}
                </option>
              ))}
            </select>
            {dipilih ? <p className="text-xs text-muted-foreground">Nomor {dipilih.nomor} · periode {rentang(dipilih.dari, dipilih.sampai)}</p> : null}
          </div>
          {belumLunasSebelumnya.length > 0 ? (
            <label className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-900">
              <input type="checkbox" className="mt-0.5" checked={tunggakan} onChange={(e) => setTunggakan(e.target.checked)} />
              <span>Sertakan tunggakan {belumLunasSebelumnya.length} bulan sebelumnya ({formatCurrency(belumLunasSebelumnya.reduce((s, p) => s + p.nominal, 0))})</span>
            </label>
          ) : null}
          <p className="rounded-md bg-muted/50 p-2.5 text-sm">
            Total ditagih: <b>{formatCurrency(total)}</b>
            {dipilih?.lunas && baris.every((p) => p.lunas) ? <span className="ml-1 text-emerald-700">(sudah lunas, PDF diberi tanda LUNAS)</span> : null}
          </p>
          <KolomPenandaTangan p={ttd} className="" />
          <div className="grid gap-1.5">
            <Label htmlFor={`t-catatan-${inv.id}`}>Catatan tambahan (opsional)</Label>
            <Textarea id={`t-catatan-${inv.id}`} rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Satu catatan per baris" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button disabled={!dipilih || proses || total <= 0} onClick={cetak} className="gap-1.5">
            {proses ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />} Lihat PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Isi kwitansi untuk satu transaksi masuk (return / pengembalian pokok). */
function isiKwitansi(inv: RingkasanInvestasi, gerakId: number) {
  const g = inv.gerak.find((x) => x.id === gerakId);
  if (!g) return null;
  const [y, m] = g.tanggal.split("-").map(Number);
  const nomor = `${String(g.id).padStart(4, "0")}/MUI/KW-INV/${ROMAWI[m - 1]}/${y}`;
  if (g.jenis === "return") {
    const ke = inv.gerak.filter((x) => x.jenis === "return").findIndex((x) => x.id === g.id) + 1;
    const dari = tambahBulan(inv.tanggalMulai, ke - 1);
    const sampai = tambahBulan(inv.tanggalMulai, ke);
    return { nomor, tanggal: g.tanggal, amount: g.amount, keterangan: `Pembayaran return investasi ${inv.nama} bulan ke-${ke} (periode ${tgl(dari)} – ${tgl(sampai)}), ${inv.persenBulanan}% per bulan. No. tagihan ${nomorTagihanReturn(inv.id, ke, sampai)}.` };
  }
  // Sisa pokok sesudah transaksi ini.
  let sisa = inv.gerak.some((x) => x.jenis === "pokok") ? 0 : inv.pokokAwal;
  for (const x of inv.gerak) {
    if (x.jenis === "pokok" || x.jenis === "tambah") sisa += x.amount;
    else if (x.jenis === "kembali") sisa -= x.amount;
    if (x.id === g.id) break;
  }
  sisa = Math.max(0, Math.round(sisa));
  return { nomor, tanggal: g.tanggal, amount: g.amount, keterangan: `Pengembalian pokok investasi ${inv.nama}. ${sisa > 0 ? `Sisa pokok setelah pembayaran ini ${formatCurrency(sisa)}.` : "Pokok investasi telah dikembalikan seluruhnya (lunas)."}` };
}

function DialogKwitansi({ inv, gerakId, dokumen }: { inv: RingkasanInvestasi; gerakId: number; dokumen: DokumenInvestasi }) {
  const [buka, setBuka] = useState(false);
  const [proses, setProses] = useState(false);
  const ttd = usePenandaTangan(buka, { name: dokumen.defaultSignatoryName, title: dokumen.defaultSignatoryTitle });
  const isi = isiKwitansi(inv, gerakId);
  if (!isi) return null;

  const cetak = async () => {
    setProses(true);
    siapkanTab();
    try {
      const { generateKwitansiPDF } = await import("@/lib/pdf");
      const t = ttd.terpilih;
      await generateKwitansiPDF({
        id: isi.nomor,
        client: inv.clientName ?? inv.nama,
        amount: isi.amount,
        description: isi.keterangan,
        tanggal: new Date(`${isi.tanggal}T12:00:00+07:00`),
        companyName: dokumen.companyName,
        companyEmail: dokumen.companyEmail,
        companyPhone: dokumen.companyPhone,
        companyAddress: dokumen.companyAddress,
        signatoryName: ttd.name || dokumen.defaultSignatoryName,
        signatoryTitle: t?.jobTitle || ttd.title || dokumen.defaultSignatoryTitle,
        signatureImageUrl: t ? urlTtdUser(t.id) : dokumen.signatureImageUrl,
        stampImageUrl: dokumen.stampImageUrl,
      });
      setBuka(false);
    } catch (e) {
      batalkanTab();
      toast.error(e instanceof Error ? e.message : "Gagal membuat kwitansi");
    } finally {
      setProses(false);
    }
  };

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <button type="button" aria-label="Kwitansi" title="Kwitansi untuk klien" className="rounded p-1 text-emerald-700 hover:bg-emerald-50" onClick={() => setBuka(true)}>
        <Receipt className="size-4" />
      </button>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Kwitansi untuk klien</DialogTitle>
          <DialogDescription>Bukti bahwa Manggala sudah menerima pembayaran ini.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 text-sm">
          <div className="rounded-md bg-muted/50 p-2.5">
            <div className="text-xs text-muted-foreground">No. {isi.nomor} · {tgl(isi.tanggal)}</div>
            <div className="mt-1 font-semibold">{formatCurrency(isi.amount)}</div>
            <div className="mt-1 text-xs">{isi.keterangan}</div>
          </div>
          <KolomPenandaTangan p={ttd} label="Penerima (tanda tangan)" className="" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button disabled={proses} onClick={cetak} className="gap-1.5">{proses ? <Loader2 className="size-4 animate-spin" /> : <Receipt className="size-4" />} Lihat kwitansi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function KartuInvestasi({ inv, kasBank, terkunciSampai, dokumen }: { inv: RingkasanInvestasi; kasBank: Akun[]; terkunciSampai: string | null; dokumen: DokumenInvestasi }) {
  const router = useRouter();
  const [rinci, setRinci] = useState(false);
  const aktif = inv.status === "aktif";

  const ubahStatus = async () => {
    const ke = aktif ? "selesai" : "aktif";
    const ok = await konfirmasi({ judul: aktif ? "Tandai investasi selesai?" : "Aktifkan lagi?", pesan: aktif ? "Tidak ada lagi pengingat return bulanan untuk investasi ini." : "Pengingat return bulanan aktif lagi." });
    if (!ok) return;
    try {
      await kirim(`/api/investasi/${inv.id}`, "PATCH", { status: ke });
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal");
    }
  };

  const hapusGerak = async (id: number, label: string) => {
    const ok = await konfirmasi({ judul: `Hapus "${label}"?`, pesan: "Transaksi dan jurnalnya dihapus.", teksYa: "Hapus", bahaya: true });
    if (!ok) return;
    try {
      await kirim(`/api/transaksi-kas/${id}`, "DELETE");
      toast.success("Transaksi dihapus");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus");
    }
  };

  const hapusInvestasi = async () => {
    const ok = await konfirmasi({ judul: `Hapus investasi ${inv.nama}?`, teksYa: "Hapus", bahaya: true });
    if (!ok) return;
    try {
      await kirim(`/api/investasi/${inv.id}`, "DELETE");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus");
    }
  };

  return (
    <div className={cn("rounded-xl border bg-card p-4", !aktif && "opacity-75")}>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{inv.nama}</h3>
            {!aktif ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Selesai{inv.tanggalLunasPokok ? ` · pokok kembali ${tgl(inv.tanggalLunasPokok)}` : ""}</span> : null}
            {inv.kurangBulan > 0 ? <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">Return kurang {inv.kurangBulan} bulan</span> : null}
            {aktif && inv.kurangBulan === 0 && inv.bulanJatuhTempo > 0 ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">Return lancar</span> : null}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {inv.clientName ?? "Tanpa klien"} · {inv.persenBulanan}% per bulan · mulai {tgl(inv.tanggalMulai)}
          </p>
          {inv.catatan ? <p className="mt-1 text-xs text-muted-foreground">{inv.catatan}</p> : null}
        </div>
        {!aktif ? <DialogCetakTagihan inv={inv} dokumen={dokumen} /> : null}
        {aktif ? (
          <div className="flex flex-wrap gap-2">
            <DialogGerak inv={inv} jenis="return" kasBank={kasBank} tombol={<Button size="sm" className="gap-1.5"><ArrowDownLeft className="size-4" /> Terima return</Button>} />
            <DialogGerak inv={inv} jenis="kembali" kasBank={kasBank} tombol={<Button size="sm" variant="outline" className="gap-1.5"><HandCoins className="size-4" /> Pengembalian pokok</Button>} />
            <DialogCetakTagihan inv={inv} dokumen={dokumen} />
            <DialogGerak inv={inv} jenis="tambah" kasBank={kasBank} tombol={<Button size="sm" variant="outline" className="gap-1.5"><ArrowUpRight className="size-4" /> Tambah dana</Button>} />
          </div>
        ) : null}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        <div><dt className="text-xs text-muted-foreground">Sisa pokok</dt><dd className="font-semibold tabular-nums">{formatCurrency(inv.sisaPokok)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Return per bulan</dt><dd className="font-semibold tabular-nums">{formatCurrency(inv.returnPerBulan)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Total return diterima</dt><dd className="font-semibold tabular-nums text-emerald-700">{formatCurrency(inv.totalReturn)}</dd></div>
        <div>
          <dt className="text-xs text-muted-foreground">Return diterima</dt>
          <dd className="font-semibold tabular-nums">{inv.jumlahReturn} dari {inv.bulanJatuhTempo} bulan</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="inline-flex items-center gap-1 font-medium text-primary hover:underline" onClick={() => setRinci((r) => !r)}>
          <ChevronDown className={cn("size-4 transition-transform", rinci && "rotate-180")} /> Riwayat ({inv.gerak.length})
        </button>
        <button type="button" className="text-muted-foreground hover:text-foreground hover:underline" onClick={ubahStatus}>{aktif ? "Tandai selesai" : "Aktifkan lagi"}</button>
        {inv.gerak.length === 0 ? <button type="button" className="text-rose-700 hover:underline" onClick={hapusInvestasi}>Hapus investasi</button> : null}
      </div>
      {rinci ? (
        <ul className="mt-2 divide-y rounded-lg border text-sm">
          {inv.gerak.length === 0 ? <li className="p-3 text-muted-foreground">Belum ada transaksi.</li> : null}
          {inv.gerak.map((g) => {
            const terkunci = terkunciSampai != null && g.tanggal.slice(0, 7) <= terkunciSampai;
            const masuk = g.jenis === "return" || g.jenis === "kembali";
            return (
              <li key={g.id} className="flex items-center justify-between gap-3 p-2.5">
                <div className="min-w-0">
                  <div className="font-medium">{LABEL_GERAK[g.jenis]} <span className="font-normal text-muted-foreground">· {tgl(g.tanggal)} · {kasBank.find((a) => a.code === g.accountCode)?.name ?? g.accountCode}</span></div>
                  <div className="truncate text-xs text-muted-foreground">{g.description}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={cn("tabular-nums", masuk ? "text-emerald-700" : "text-rose-700")}>{masuk ? "+" : "−"}{formatCurrency(g.amount)}</span>
                  {masuk ? <DialogKwitansi inv={inv} gerakId={g.id} dokumen={dokumen} /> : null}
                  {terkunci ? (
                    <span className="text-xs text-muted-foreground">Terkunci</span>
                  ) : (
                    <button type="button" aria-label="Hapus transaksi" className="rounded p-1 text-muted-foreground hover:bg-rose-50 hover:text-rose-700" onClick={() => hapusGerak(g.id, LABEL_GERAK[g.jenis])}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function PanelInvestasi({ data, kasBank, klien, terkunciSampai, siap, dokumen }: { data: RingkasanInvestasi[]; kasBank: Akun[]; klien: Klien[]; terkunciSampai: string | null; siap: boolean; dokumen: DokumenInvestasi }) {
  const aktif = data.filter((d) => d.status === "aktif");
  const totalPokok = aktif.reduce((s, d) => s + d.sisaPokok, 0);
  const returnBulanan = aktif.reduce((s, d) => s + d.returnPerBulan, 0);
  const totalReturn = data.reduce((s, d) => s + d.totalReturn, 0);
  const kurang = aktif.filter((d) => d.kurangBulan > 0);

  return (
    <section className="surface grid gap-4 p-4 md:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-base font-semibold">Investasi ke klien</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
            Dana Manggala yang ditanamkan ke klien dengan return bulanan. Pokoknya tercatat sebagai aset (bukan biaya), returnnya sebagai pendapatan, dan pengembalian pokok mengurangi aset.
          </p>
        </div>
        {siap ? <DialogInvestasiBaru kasBank={kasBank} klien={klien} /> : null}
      </div>
      {!siap ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Tabel investasi belum dibuat di database (migrasi 0032). Fitur ini bisa dipakai setelah migrasi dijalankan.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "Dana tertanam", nilai: formatCurrency(totalPokok) },
              { label: "Return per bulan", nilai: formatCurrency(returnBulanan) },
              { label: "Total return diterima", nilai: formatCurrency(totalReturn) },
              { label: "Return terlambat", nilai: kurang.length ? `${kurang.length} investasi` : "Tidak ada", bahaya: kurang.length > 0 },
            ].map((k) => (
              <div key={k.label} className="rounded-lg border bg-muted/20 p-3">
                <div className="text-xs text-muted-foreground">{k.label}</div>
                <div className={cn("mt-0.5 font-semibold tabular-nums", k.bahaya && "text-rose-700")}>{k.nilai}</div>
              </div>
            ))}
          </div>
          {data.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Belum ada investasi. Klik Catat investasi untuk menambahkan.</p>
          ) : (
            <div className="grid gap-3">
              {data.map((inv) => <KartuInvestasi key={inv.id} inv={inv} kasBank={kasBank} terkunciSampai={terkunciSampai} dokumen={dokumen} />)}
            </div>
          )}
        </>
      )}
    </section>
  );
}
