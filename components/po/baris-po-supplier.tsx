"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, Download, Eye, HandCoins, Loader2, Mail, MessageCircle, PackageCheck, Pencil, Send, Share2, Trash2, Undo2 } from "lucide-react";

import { CreateExpenseDialog } from "@/components/forms/expense-dialogs";
import { PoSupplierDialog, type PoKlienPilihan, type SupplierPilihan } from "@/components/po/po-dialogs";
import type { KopTtd } from "@/components/po/po-aksi";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MenuAksi } from "@/components/ui/menu-aksi";
import { konfirmasi, tanyaSimpan, toast } from "@/components/ui/notifikasi";
import { berkasPoSupplierPdf, buatPoSupplierPdf, type PoSupplierPdf } from "@/lib/dokumen-pdf";
import type { PoSupplier } from "@/lib/po-supplier";
import { hariIniLokal } from "@/lib/tanggal-lokal";
import { cn } from "@/lib/utils";

type DialogBayar = Omit<React.ComponentProps<typeof CreateExpenseDialog>, "bawaan" | "tombol">;

const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const tgl = (isoStr: string | null) => (isoStr ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(isoStr)) : "-");

const GAYA_STATUS: Record<string, { label: string; kelas: string }> = {
  Draft: { label: "Draf", kelas: "bg-slate-100 text-slate-700 ring-slate-200" },
  "Dikirim ke supplier": { label: "Terbit, menunggu barang", kelas: "bg-sky-50 text-sky-700 ring-sky-200" },
  "Diterima sebagian": { label: "Diterima sebagian", kelas: "bg-amber-50 text-amber-700 ring-amber-200" },
  "Barang diterima": { label: "Barang diterima", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  Batal: { label: "Batal", kelas: "bg-rose-50 text-rose-700 ring-rose-200" },
};
const GAYA_BAYAR = {
  belum: { label: "Belum dibayar", kelas: "bg-rose-50 text-rose-700 ring-rose-200" },
  sebagian: { label: "Dibayar sebagian", kelas: "bg-amber-50 text-amber-700 ring-amber-200" },
  lunas: { label: "Lunas", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
} as const;

async function kirim(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal");
  return data;
}

function dataPdf(sup: PoSupplier, kop: KopTtd): PoSupplierPdf {
  return {
    ...sup,
    date: sup.date ? new Date(sup.date) : new Date(),
    expectedDate: sup.expectedDate ? new Date(sup.expectedDate) : null,
    signatoryName: kop.defaultSignatoryName,
    signatoryTitle: kop.defaultSignatoryTitle,
    signatureImageUrl: kop.signatureImageUrl,
    stampImageUrl: kop.stampImageUrl,
  };
}

/** 0812-3456 / +62 812 → 62812...; null kalau bukan nomor HP. */
function nomorWa(telp: string | null) {
  let d = String(telp ?? "").replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  else if (d.startsWith("8")) d = `62${d}`;
  return d.length >= 10 && d.length <= 15 ? d : null;
}

function pesanPo(sup: PoSupplier, kop: KopTtd) {
  return [
    `Yth. ${sup.supplierContact || sup.supplierName},`,
    "",
    `Berikut Purchase Order ${sup.code} dari ${kop.companyName ?? "kami"}:`,
    ...sup.items.slice(0, 10).map((i) => `- ${i.description.split("\n")[0]} (${i.qty} ${i.unit})`),
    ...(sup.items.length > 10 ? [`- dan ${sup.items.length - 10} barang lainnya`] : []),
    `Total: ${rupiah(sup.total)}`,
    sup.expectedDate ? `Dikirim paling lambat: ${tgl(sup.expectedDate)}` : "",
    sup.paymentTerms ? `Pembayaran: ${sup.paymentTerms}` : "",
    "",
    "File PDF PO terlampir. Mohon konfirmasi penerimaan PO ini dan cantumkan nomor PO pada surat jalan & invoice.",
    "",
    "Terima kasih.",
  ]
    .filter((b, n, arr) => b !== "" || arr[n - 1] !== "")
    .join("\n");
}

function KirimKeSupplier({ sup, kop }: { sup: PoSupplier; kop: KopTtd }) {
  const wa = nomorWa(sup.supplierPhone);
  const teks = pesanPo(sup, kop);

  const bagikan = async () => {
    const file = await berkasPoSupplierPdf(dataPdf(sup, kop), kop);
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `PO ${sup.code}`, text: teks });
      } catch {
        /* dibatalkan pengguna */
      }
    } else {
      void buatPoSupplierPdf(dataPdf(sup, kop), kop, { mode: "unduh" });
      toast.info("Perangkat ini tidak bisa membagikan file langsung. PDF sudah diunduh, lampirkan manual.");
    }
  };

  return (
    <>
      <button type="button" onClick={() => void bagikan()}>
        <Share2 className="size-4" /> Bagikan PDF (WA, email…)
      </button>
      <button
        type="button"
        onClick={() => {
          // wa.me tidak bisa melampirkan file: PDF diunduh dulu, lalu dilampirkan di chat.
          void buatPoSupplierPdf(dataPdf(sup, kop), kop, { mode: "unduh" });
          window.open(`https://wa.me/${wa ?? ""}?text=${encodeURIComponent(teks)}`, "_blank", "noopener");
        }}
      >
        <MessageCircle className="size-4" /> {wa ? "Kirim lewat WhatsApp" : "WhatsApp (nomor belum diisi)"}
      </button>
      <button
        type="button"
        onClick={() => {
          void buatPoSupplierPdf(dataPdf(sup, kop), kop, { mode: "unduh" });
          window.location.href = `mailto:${sup.supplierEmail ?? ""}?subject=${encodeURIComponent(`Purchase Order ${sup.code} - ${kop.companyName ?? ""}`)}&body=${encodeURIComponent(teks)}`;
        }}
      >
        <Mail className="size-4" /> Kirim lewat email
      </button>
    </>
  );
}

function TerimaBarangDialog({ sup }: { sup: PoSupplier }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [tanggal, setTanggal] = useState(hariIniLokal());
  const [catatan, setCatatan] = useState("");
  const [qty, setQty] = useState<Record<number, string>>({});
  const [simpan, setSimpan] = useState(false);
  const sisa = (i: PoSupplier["items"][number]) => Math.max(0, i.qty - i.diterima);

  return (
    <Dialog
      open={buka}
      onOpenChange={(o) => {
        setBuka(o);
        if (o) setQty(Object.fromEntries(sup.items.map((i) => [i.id, String(sisa(i))])));
      }}
    >
      <DialogTrigger render={<Button size="sm" className="gap-1.5"><PackageCheck className="size-4" /> Terima barang</Button>} />
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Catat barang diterima</DialogTitle>
          <DialogDescription>PO {sup.code} · {sup.supplierName}. Isi jumlah yang benar-benar datang. Kalau baru sebagian, sisanya bisa dicatat nanti.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="divide-y rounded-lg border">
            {sup.items.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-medium whitespace-pre-line">{i.description}</p>
                  <p className="text-xs text-muted-foreground">
                    Dipesan {i.qty} {i.unit} · sudah diterima {i.diterima} · sisa {sisa(i)}
                  </p>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={sisa(i)}
                  inputMode="numeric"
                  disabled={sisa(i) === 0}
                  aria-label={`Jumlah diterima: ${i.description}`}
                  className="w-20 shrink-0 text-right"
                  value={qty[i.id] ?? ""}
                  onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor={`tgl-terima-${sup.id}`}>Tanggal diterima</Label>
              <Input id={`tgl-terima-${sup.id}`} type="date" max={hariIniLokal()} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`cat-terima-${sup.id}`}>Catatan (opsional)</Label>
              <Input id={`cat-terima-${sup.id}`} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="No. surat jalan supplier, kondisi barang…" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button
            disabled={simpan || !sup.items.some((i) => Number(qty[i.id]) > 0)}
            onClick={async () => {
              if (!(await tanyaSimpan("Catat barang diterima?"))) return;
              try {
                setSimpan(true);
                const r = await kirim(`/api/po-supplier/${sup.id}/terima`, "POST", { date: tanggal, note: catatan, items: sup.items.map((i) => ({ itemId: i.id, qty: Number(qty[i.id]) || 0 })) });
                toast.success(r.status === "Barang diterima" ? "Semua barang sudah diterima" : "Barang diterima dicatat");
                setBuka(false);
                router.refresh();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Gagal");
              } finally {
                setSimpan(false);
              }
            }}
          >
            {simpan ? <Loader2 className="size-4 animate-spin" /> : null} Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BarisPoSupplier({
  sup,
  kop,
  bisaUbah,
  bayar,
  suppliers,
  poKlien,
  tampilPoKlien = true,
}: {
  sup: PoSupplier;
  kop: KopTtd;
  bisaUbah: boolean;
  bayar?: DialogBayar;
  suppliers: SupplierPilihan[];
  poKlien?: PoKlienPilihan[];
  tampilPoKlien?: boolean;
}) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const draf = sup.status === "Draft";
  const batal = sup.status === "Batal";
  const terbit = !draf && !batal;
  const adaTerima = sup.qtyDiterima > 0;
  const gaya = GAYA_STATUS[sup.status] ?? GAYA_STATUS.Draft;
  const gayaBayar = GAYA_BAYAR[sup.statusBayar];
  const batasKirim = sup.expectedDate && !batal && sup.qtyDiterima < sup.qtyTotal ? sup.expectedDate : null;

  const aksi = async (judul: string, pesan: string, fn: () => Promise<unknown>, sukses: string, bahaya = false) => {
    if (!(await konfirmasi({ judul, pesan, teksYa: "Ya, lanjut", bahaya }))) return;
    try {
      setSibuk(true);
      await fn();
      toast.success(sukses);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal");
    } finally {
      setSibuk(false);
    }
  };

  return (
    <li className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-foreground">{sup.supplierName}</p>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", gaya.kelas)}>{gaya.label}</span>
          {!draf && !batal ? (
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", gayaBayar.kelas)} title={sup.menungguBayar > 0 ? `${rupiah(sup.menungguBayar)} menunggu persetujuan` : undefined}>
              {gayaBayar.label}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {sup.code} · {tgl(sup.date)} · {sup.items.length} barang
        </p>
        {tampilPoKlien || batasKirim ? (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {tampilPoKlien ? (
              sup.clientPoId ? (
                <Link href={`/po/${sup.clientPoId}`} className="hover:text-foreground hover:underline">
                  Untuk PO {sup.poNumber} ({sup.clientName})
                </Link>
              ) : (
                "Tanpa PO klien"
              )
            ) : null}
            {tampilPoKlien && batasKirim ? " · " : ""}
            {batasKirim ? `Dikirim paling lambat ${tgl(batasKirim)}` : ""}
          </p>
        ) : null}
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs sm:max-w-2xl sm:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Total</dt>
            <dd className="font-semibold tabular-nums text-foreground">{rupiah(sup.total)}</dd>
          </div>
          {terbit ? (
            <>
              <div>
                <dt className="text-muted-foreground">Dibayar</dt>
                <dd className="font-medium tabular-nums text-foreground">{rupiah(sup.dibayar)}</dd>
                {sup.menungguBayar > 0 ? <dd className="text-[11px] text-amber-700 tabular-nums">+{rupiah(sup.menungguBayar)} menunggu</dd> : null}
              </div>
              <div>
                <dt className="text-muted-foreground">Sisa bayar</dt>
                <dd className={cn("font-medium tabular-nums", sup.sisaBayar > 1 ? "text-rose-700" : "text-emerald-700")}>{sup.sisaBayar > 1 ? rupiah(sup.sisaBayar) : "Lunas"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Barang diterima</dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {sup.qtyDiterima}/{sup.qtyTotal}
                </dd>
                <dd className="mt-1 h-1 w-full max-w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span className={cn("block h-full rounded-full", sup.qtyDiterima >= sup.qtyTotal ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${sup.qtyTotal ? Math.min(100, (sup.qtyDiterima / sup.qtyTotal) * 100) : 0}%` }} />
                </dd>
              </div>
            </>
          ) : null}
        </dl>
        {terbit && sup.terimaTerakhir ? <p className="mt-1.5 text-[11px] text-muted-foreground">Terakhir diterima {tgl(sup.terimaTerakhir)}</p> : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
        {draf && bisaUbah ? (
          <Button
            size="sm"
            className="gap-1.5"
            disabled={sibuk || sup.items.length === 0}
            onClick={() =>
              aksi(
                `Terbitkan ${sup.code}?`,
                "PO jadi resmi dan siap dikirim ke supplier. Setelah terbit, PO bisa diunduh tanpa tanda DRAF.",
                () => kirim(`/api/po-supplier/${sup.id}`, "PATCH", { status: "Dikirim ke supplier" }),
                "PO supplier diterbitkan",
              )
            }
          >
            <Send className="size-4" /> Terbitkan
          </Button>
        ) : null}
        {terbit && sup.qtyDiterima < sup.qtyTotal && bisaUbah ? <TerimaBarangDialog sup={sup} /> : null}
        {terbit && bayar && sup.sisaBayar > 1 ? (
          <CreateExpenseDialog
            {...bayar}
            bawaan={{ supplierPoId: sup.id, clientPoId: sup.clientPoId ?? undefined, amount: Math.max(0, sup.sisaBayar - sup.menungguBayar), description: `Bayar ${sup.code} - ${sup.supplierName}`, supplierName: sup.supplierName, category: sup.clientPoId ? "Project" : "Operational" }}
            tombol={<Button variant="outline" size="sm" className="gap-1.5"><HandCoins className="size-4" /> Bayar</Button>}
          />
        ) : null}
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void buatPoSupplierPdf(dataPdf(sup, kop), kop, { draf })}>
          <Eye className="size-4" /> PDF
        </Button>
        <MenuAksi>
          <button type="button" onClick={() => void buatPoSupplierPdf(dataPdf(sup, kop), kop, { mode: "unduh", draf })}>
            <Download className="size-4" /> Unduh PDF{draf ? " (draf)" : ""}
          </button>
          {terbit ? <KirimKeSupplier sup={sup} kop={kop} /> : null}
          {bisaUbah && !batal && !adaTerima ? (
            <PoSupplierDialog
              suppliers={suppliers}
              poKlien={poKlien}
              ubah={{ ...sup, items: sup.items.map((i) => ({ description: i.description, qty: i.qty, unit: i.unit, unitPrice: i.unitPrice, clientPoItemId: i.clientPoItemId })) }}
              tombol={<button type="button"><Pencil className="size-4" /> Ubah PO</button>}
            />
          ) : null}
          {bisaUbah && terbit && !adaTerima ? (
            <button
              type="button"
              disabled={sibuk}
              onClick={() => aksi("Kembalikan ke draf?", "PO ditarik lagi untuk diperbaiki. Beri tahu supplier kalau PO sudah terlanjur dikirim.", () => kirim(`/api/po-supplier/${sup.id}`, "PATCH", { status: "Draft" }), "PO dikembalikan ke draf")}
            >
              <Undo2 className="size-4" /> Kembalikan ke draf
            </button>
          ) : null}
          {bisaUbah && terbit && !adaTerima ? (
            <button
              type="button"
              disabled={sibuk}
              className="text-rose-600"
              onClick={() => aksi(`Batalkan ${sup.code}?`, "PO dibatalkan. Barangnya bisa dipesan lagi lewat PO lain.", () => kirim(`/api/po-supplier/${sup.id}`, "PATCH", { status: "Batal" }), "PO supplier dibatalkan", true)}
            >
              <Ban className="size-4" /> Batalkan PO
            </button>
          ) : null}
          {bisaUbah && draf ? (
            <button
              type="button"
              disabled={sibuk}
              className="text-rose-600"
              onClick={() => aksi("Hapus PO draf ini?", "PO yang masih draf dihapus permanen.", () => kirim(`/api/po-supplier/${sup.id}`, "DELETE"), "PO supplier dihapus", true)}
            >
              <Trash2 className="size-4" /> Hapus draf
            </button>
          ) : null}
        </MenuAksi>
      </div>
    </li>
  );
}
