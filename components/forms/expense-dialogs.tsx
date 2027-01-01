"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Loader2, Plus, ShoppingCart, X } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

import { DetailDialog, formatCurrency, formatDateSafe } from "@/components/forms/entity-detail-dialogs";
import { useKirimSekali } from "@/components/forms/form-segar";
import { RupiahInput } from "@/components/forms/rupiah-input";
import { UnggahNota } from "@/components/forms/unggah-nota";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { tampilkanBerkas } from "@/lib/dokumen-pdf";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money";
import { expenseCategoryOptions, labelKategori, LABEL_MODE_PPN, PILIHAN_CEPAT_KEBUTUHAN } from "@/lib/expense-categories";
import { computeExpenseTax, normalizeExpenseTaxMode } from "@/lib/expense-tax";
import { labelStatus } from "@/lib/label-status";
import { hariIniLokal, keTanggalLokal } from "@/lib/tanggal-lokal";

type PaymentAccount = { code: string; name: string; balance: number };
type ProjectOption = { id: number; name: string; clientName?: string };
export type PoPilihan = { id: number; poNumber: string; clientName: string; projectId: number | null };
export type PoSupplierPilihan = { id: number; code: string; clientPoId: number | null; supplierName: string };
export type SupplierNama = { id: number; name: string };
export type BarangPoBelanja = { id: number; description: string; qty: number; unit: string; dibeli: number };
type Expense = {
  id: number;
  date: string | Date;
  category: string;
  description: string;
  amount: number;
  taxMode?: string | null;
  taxPercent?: number | null;
  taxAmount?: number | null;
  baseAmount?: number | null;
  status: string | null;
  projectId: number | null;
  paymentAccountCode?: string | null;
  clientPoId?: number | null;
  supplierPoId?: number | null;
  receiptUrl?: string | null;
  supplierName?: string | null;
};

class PerluKonfirmasi extends Error {}

async function send(url: string, method: string, body?: Record<string, unknown>) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 409 && payload.perluKonfirmasi) throw new PerluKonfirmasi(payload.error);
  if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan, coba lagi");
  return payload;
}

function labelAkun(accounts: PaymentAccount[], code: string) {
  const account = accounts.find((item) => item.code === code);
  return account ? `${account.code} - ${account.name}` : code;
}

function labelKategoriPilihan(value: string) {
  return value === "__custom" ? "Lainnya (tulis sendiri)..." : labelKategori(value);
}

const hariIni = hariIniLokal;

type Isi = {
  date: string;
  category: string;
  customCategory: string;
  description: string;
  amount: string;
  taxMode: "none" | "exclude" | "include";
  taxPercent: string;
  status: string;
  paymentAccountCode: string;
  projectId: string;
  clientPoId: string;
  supplierPoId: string;
  receiptUrl: string;
  supplierName: string;
  barang: Record<number, string>;
};

function isiAwal(expense: Expense | null, paymentAccounts: PaymentAccount[], bawaan?: Partial<Isi>): Isi {
  if (!expense) {
    return {
      date: hariIni(),
      category: "Operational",
      customCategory: "",
      description: "",
      amount: "",
      taxMode: "none",
      taxPercent: "11",
      status: "Approved",
      paymentAccountCode: paymentAccounts[0]?.code ?? "1001",
      projectId: "none",
      clientPoId: "none",
      supplierPoId: "none",
      receiptUrl: "",
      supplierName: "",
      barang: {},
      ...bawaan,
    };
  }
  const kategoriBaku = expenseCategoryOptions.includes(expense.category as never);
  return {
    date: keTanggalLokal(expense.date),
    category: kategoriBaku ? expense.category : "__custom",
    customCategory: kategoriBaku ? "" : expense.category,
    description: expense.description,
    amount: String(expense.amount),
    taxMode: normalizeExpenseTaxMode(expense.taxMode),
    taxPercent: String(expense.taxPercent ?? 11),
    status: expense.status ?? "Approved",
    paymentAccountCode: expense.paymentAccountCode ?? paymentAccounts[0]?.code ?? "1001",
    projectId: expense.projectId ? String(expense.projectId) : "none",
    clientPoId: expense.clientPoId ? String(expense.clientPoId) : "none",
    supplierPoId: expense.supplierPoId ? String(expense.supplierPoId) : "none",
    receiptUrl: expense.receiptUrl ?? "",
    supplierName: expense.supplierName ?? "",
    barang: {},
  };
}

function kategoriAkhir(isi: Isi) {
  return isi.category === "__custom" ? isi.customCategory.trim() : isi.category;
}

function dataKirim(isi: Isi, konfirmasiDobel: boolean, kirimBarang = false) {
  return {
    date: isi.date,
    category: kategoriAkhir(isi),
    description: isi.description,
    amount: isi.amount,
    taxMode: isi.taxMode,
    taxPercent: isi.taxPercent,
    status: isi.status,
    paymentAccountCode: isi.paymentAccountCode,
    projectId: isi.projectId === "none" ? null : isi.projectId,
    clientPoId: isi.clientPoId === "none" ? null : isi.clientPoId,
    supplierPoId: isi.supplierPoId === "none" ? null : isi.supplierPoId,
    receiptUrl: isi.receiptUrl || null,
    supplierName: isi.supplierName.trim(),
    ...(kirimBarang ? { barang: Object.entries(isi.barang).map(([id, qty]) => ({ clientPoItemId: Number(id), qty: Number(qty) || 0 })).filter((b) => b.qty > 0) } : {}),
    konfirmasiDobel,
  };
}

function bisaSimpan(isi: Isi, ajukan = false) {
  const pakaiPo = isi.clientPoId !== "none";
  return Boolean(isi.description.trim()) && Boolean(kategoriAkhir(isi)) && parseMoneyInput(isi.amount) > 0 && (ajukan || Boolean(isi.paymentAccountCode)) && (!pakaiPo || Boolean(isi.receiptUrl));
}

function FormPengeluaran({
  isi,
  ubah,
  paymentAccounts,
  projects,
  poKlien,
  poSupplier,
  kunciPo,
  suppliers = [],
  barangPo,
  ajukan = false,
}: {
  ajukan?: boolean;
  isi: Isi;
  ubah: (patch: Partial<Isi>) => void;
  paymentAccounts: PaymentAccount[];
  projects: ProjectOption[];
  poKlien: PoPilihan[];
  poSupplier: PoSupplierPilihan[];
  kunciPo?: { poNumber: string; clientName: string; projectName: string | null };
  suppliers?: SupplierNama[];
  barangPo?: BarangPoBelanja[];
}) {
  const computedTax = computeExpenseTax(parseMoneyInput(isi.amount), isi.taxMode, Number(isi.taxPercent) || 0);
  const saldo = paymentAccounts.find((account) => account.code === isi.paymentAccountCode)?.balance ?? 0;
  const kategoriTerpilih = expenseCategoryOptions.includes(isi.category as never) ? isi.category : "__custom";
  const poTerpilih = poKlien.find((po) => String(po.id) === isi.clientPoId);
  const proyekDariPo = Boolean(poTerpilih?.projectId);
  const labelProyek = (id: string) => (id === "none" ? "Tanpa proyek" : (projects.find((p) => String(p.id) === id)?.name ?? "Proyek"));
  // Tanpa PO klien: tampilkan PO supplier yang memang tidak terhubung ke PO klien (stok / keperluan kantor).
  const supplierPilihan = poSupplier.filter((s) => (isi.clientPoId === "none" ? s.clientPoId == null : String(s.clientPoId) === isi.clientPoId));
  const labelSupplier = (id: string) => {
    if (id === "none") return "Tanpa PO supplier";
    const s = poSupplier.find((x) => String(x.id) === id);
    return s ? `${s.code} — ${s.supplierName}` : "PO supplier";
  };
  const pakaiPo = isi.clientPoId !== "none";
  const contoh = PILIHAN_CEPAT_KEBUTUHAN.find((p) => p.kategori === isi.category)?.contoh;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {!kunciPo ? (
        <div className="grid gap-2 sm:col-span-2">
          <Label>Untuk kebutuhan apa?</Label>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Jenis kebutuhan">
            {PILIHAN_CEPAT_KEBUTUHAN.map((p) => (
              <button
                key={p.kategori}
                type="button"
                role="radio"
                aria-checked={isi.category === p.kategori}
                onClick={() => ubah({ category: p.kategori })}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${isi.category === p.kategori ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">PO klien dan proyek boleh dikosongkan untuk kebutuhan kantor, entertain, atau stok barang.</p>
        </div>
      ) : null}
      {kunciPo ? (
        <div className="rounded-lg border bg-slate-50 p-3 text-sm sm:col-span-2">
          <p>
            PO klien: <span className="font-semibold">{kunciPo.poNumber}</span> · {kunciPo.clientName}
          </p>
          <p className="mt-0.5 text-muted-foreground">Proyek: {kunciPo.projectName ?? "-"}</p>
        </div>
      ) : (
        <>
          <div className="grid gap-2">
            <Label>PO klien (boleh kosong)</Label>
            <Select
              value={isi.clientPoId}
              onValueChange={(value) => {
                const v = value ?? "none";
                const po = poKlien.find((p) => String(p.id) === v);
                ubah({ clientPoId: v, supplierPoId: "none", ...(po?.projectId ? { projectId: String(po.projectId) } : {}) });
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih PO klien">{(value: string) => (value === "none" ? "Tanpa PO" : (() => { const po = poKlien.find((p) => String(p.id) === value); return po ? `PO ${po.poNumber} — ${po.clientName}` : "PO klien"; })())}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Tanpa PO</SelectItem>
                {poKlien.map((po) => (
                  <SelectItem key={po.id} value={String(po.id)}>
                    PO {po.poNumber} — {po.clientName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Proyek {proyekDariPo ? "(ikut PO)" : "(boleh kosong)"}</Label>
            <Select value={isi.projectId} onValueChange={(value) => ubah({ projectId: value ?? "none" })} disabled={proyekDariPo}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih proyek">{(value: string) => labelProyek(value)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Tanpa proyek</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={String(project.id)}>
                    {project.name}
                    {project.clientName ? ` — ${project.clientName}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}
      {pakaiPo || supplierPilihan.length > 0 || isi.supplierPoId !== "none" ? (
        <div className="grid gap-2 sm:col-span-2">
          <Label>PO supplier (boleh kosong)</Label>
          <Select value={isi.supplierPoId} onValueChange={(value) => ubah({ supplierPoId: value ?? "none" })}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Pilih PO supplier">{(value: string) => labelSupplier(value)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Tanpa PO supplier</SelectItem>
              {supplierPilihan.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.code} — {s.supplierName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {supplierPilihan.length === 0 ? <p className="text-xs text-muted-foreground">PO ini belum punya PO supplier.</p> : null}
        </div>
      ) : null}
      <div className="grid gap-2 sm:col-span-2">
        <Label>Beli di (supplier / toko, boleh kosong)</Label>
        <Input value={isi.supplierName} onChange={(e) => ubah({ supplierName: e.target.value })} list="daftar-supplier-belanja" placeholder="Contoh: Toko Sinar Jaya, Tokopedia - Toko X" />
        <datalist id="daftar-supplier-belanja">
          {suppliers.map((s) => (
            <option key={s.id} value={s.name} />
          ))}
        </datalist>
        {isi.supplierName.trim() && !suppliers.some((s) => s.name.trim().toLowerCase() === isi.supplierName.trim().toLowerCase()) ? (
          <p className="text-xs text-muted-foreground">Nama baru, otomatis masuk daftar supplier.</p>
        ) : null}
      </div>
      {barangPo && barangPo.length > 0 && isi.supplierPoId === "none" ? (
        <div className="grid gap-2 sm:col-span-2">
          <Label>Barang PO yang dibeli di nota ini (boleh kosong)</Label>
          <div className="divide-y rounded-lg border">
            {barangPo.map((b) => {
              const sisa = Math.max(b.qty - b.dibeli, 0);
              return (
                <div key={b.id} className="flex items-center justify-between gap-3 p-2.5">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium whitespace-pre-line">{b.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {sisa === 0 ? "Sudah dibeli semua" : `Belum dibeli ${sisa} dari ${b.qty} ${b.unit}`}
                    </p>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`Jumlah dibeli: ${b.description}`}
                    className="w-20 shrink-0"
                    placeholder="0"
                    value={isi.barang[b.id] ?? ""}
                    onChange={(e) => ubah({ barang: { ...isi.barang, [b.id]: e.target.value } })}
                  />
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Isi jumlahnya agar ketahuan barang mana yang belum dibeli. Belanja lewat PO supplier tidak perlu diisi di sini.</p>
        </div>
      ) : null}
      <div className="grid gap-2"><Label>Tanggal</Label><Input type="date" value={isi.date} onChange={(e) => ubah({ date: e.target.value })} /></div>
      <div className="grid gap-2"><Label>Kategori</Label><Select value={kategoriTerpilih} onValueChange={(value) => ubah({ category: value ?? "Operational" })}><SelectTrigger className="w-full"><SelectValue placeholder="Pilih kategori">{(value: string) => labelKategoriPilihan(value)}</SelectValue></SelectTrigger><SelectContent>{expenseCategoryOptions.map((item) => <SelectItem key={item} value={item}>{labelKategori(item)}</SelectItem>)}<SelectItem value="__custom">Lainnya (tulis sendiri)...</SelectItem></SelectContent></Select></div>
      {kategoriTerpilih === "__custom" ? <div className="grid gap-2 sm:col-span-2"><Label>Kategori baru</Label><Input value={isi.customCategory} onChange={(e) => ubah({ customCategory: e.target.value })} placeholder="Contoh: Legal / Perizinan" /></div> : null}
      <div className="grid gap-2 sm:col-span-2"><Label>Keterangan</Label><Input value={isi.description} onChange={(e) => ubah({ description: e.target.value })} placeholder={pakaiPo ? "Contoh: Beli kabel 50 m buat PO ini" : (contoh ?? "Contoh: Bensin pengiriman ke klien")} /></div>
      <div className="grid gap-2"><Label>Nominal</Label><RupiahInput value={isi.amount} onChange={(v) => ubah({ amount: v })} placeholder="1500000" /></div>
      {ajukan ? null : <div className="grid gap-2"><Label>Dibayar dari akun</Label><Select value={isi.paymentAccountCode} onValueChange={(value) => ubah({ paymentAccountCode: value ?? "1001" })}><SelectTrigger className="w-full"><SelectValue placeholder="Pilih akun">{(value: string) => labelAkun(paymentAccounts, value)}</SelectValue></SelectTrigger><SelectContent>{paymentAccounts.map((account) => <SelectItem key={account.code} value={account.code}>{account.code} - {account.name}</SelectItem>)}</SelectContent></Select></div>}
      <div className="grid gap-2"><Label>PPN</Label><Select value={isi.taxMode} onValueChange={(value) => ubah({ taxMode: normalizeExpenseTaxMode(value) })}><SelectTrigger className="w-full"><SelectValue placeholder="Pilih PPN">{(value: string) => LABEL_MODE_PPN[value] ?? value}</SelectValue></SelectTrigger><SelectContent><SelectItem value="none">Tanpa PPN</SelectItem><SelectItem value="exclude">Belum termasuk PPN (ditambah)</SelectItem><SelectItem value="include">Sudah termasuk PPN</SelectItem></SelectContent></Select></div>
      <div className="grid gap-2"><Label>Persen PPN (%)</Label><Input type="number" min="0" step="0.01" value={isi.taxPercent} onChange={(e) => ubah({ taxPercent: e.target.value })} disabled={isi.taxMode === "none"} /></div>
      <div className="grid gap-1 rounded-lg border bg-muted/30 p-3 text-sm sm:col-span-2 sm:grid-cols-2">
        <div>DPP (sebelum PPN): <span className="font-semibold">Rp {formatMoneyInput(computedTax.baseAmount)}</span></div>
        <div>PPN masukan: <span className="font-semibold">Rp {formatMoneyInput(computedTax.taxAmount)}</span></div>
        <div>Total pengeluaran: <span className="font-semibold">Rp {formatMoneyInput(computedTax.totalAmount)}</span></div>
        {ajukan ? null : <div>Saldo akun sekarang: <span className="font-semibold">{formatCurrency(saldo)}</span></div>}
      </div>
      <div className="grid gap-2 sm:col-span-2">
        <Label>
          Nota (foto / PDF){pakaiPo ? <span className="text-rose-600"> *</span> : " (boleh kosong)"}
        </Label>
        <UnggahNota value={isi.receiptUrl} onChange={(url) => ubah({ receiptUrl: url })} wajib={pakaiPo} />
      </div>
      {ajukan ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground sm:col-span-2">Ini diajukan sebagai <span className="font-medium text-foreground">permintaan</span>. Finance akan menyetujui dan mencatat dari rekening mana dibayarkan; setelah itu baru masuk jurnal &amp; arus kas.</p>
      ) : (
        <div className="grid gap-2 sm:col-span-2"><Label>Sudah dibayar?</Label><Select value={isi.status} onValueChange={(value) => ubah({ status: value ?? "Approved" })}><SelectTrigger className="w-full"><SelectValue placeholder="Pilih status">{(value: string) => (value === "Pending" ? "Belum, masih permintaan (menunggu persetujuan)" : value === "Rejected" ? labelStatus("Rejected") : "Sudah dibayar — potong saldo & masuk jurnal")}</SelectValue></SelectTrigger><SelectContent><SelectItem value="Approved">Sudah dibayar — potong saldo &amp; masuk jurnal</SelectItem><SelectItem value="Pending">Belum, masih permintaan (menunggu persetujuan)</SelectItem>{isi.status === "Rejected" ? <SelectItem value="Rejected">{labelStatus("Rejected")}</SelectItem> : null}</SelectContent></Select></div>
      )}
    </div>
  );
}

// Tombol simpan + peringatan dobel ("Tetap simpan"). Tombol mati selama nyimpen biar gak keklik 2x.
function useSimpan(simpan: (konfirmasiDobel: boolean) => Promise<void>, ajukan = false) {
  const { loading, kirim } = useKirimSekali();
  const [dobel, setDobel] = useState<string | null>(null);
  const jalan = (konfirmasiDobel: boolean) => kirim(async () => {
    // "Tetap simpan" (konfirmasiDobel) berarti pengguna sudah memastikan; gak perlu ditanya lagi.
    if (!konfirmasiDobel && !(await tanyaSimpan(ajukan ? "Ajukan permintaan?" : "Simpan pengeluaran?", ajukan ? "Permintaan dikirim ke finance untuk disetujui." : "Pengeluaran dicatat dan masuk ke jurnal."))) return;
    try {
      await simpan(konfirmasiDobel);
      setDobel(null);
    } catch (error) {
      if (error instanceof PerluKonfirmasi) setDobel(error.message);
      else toast.error(error instanceof Error ? error.message : "Gagal menyimpan");
    }
  });
  return { loading, dobel, setDobel, jalan };
}

function PeringatanDobel({ pesan, loading, onLanjut }: { pesan: string; loading: boolean; onLanjut: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {pesan}</p>
      <Button variant="outline" size="sm" className="self-start" disabled={loading} onClick={onLanjut}>Tetap simpan</Button>
    </div>
  );
}

type DialogProps = {
  paymentAccounts?: PaymentAccount[];
  projects?: ProjectOption[];
  poKlien?: PoPilihan[];
  poSupplier?: PoSupplierPilihan[];
  suppliers?: SupplierNama[];
};

export type IsiAwalPengeluaran = { supplierPoId?: number; clientPoId?: number; amount?: number; description?: string; supplierName?: string; category?: string; date?: string; paymentAccountCode?: string };

/**
 * Satu form untuk semua pengeluaran & permintaan pembelian (barang kantor, entertain, pembelian barang, proyek, dll.).
 * `ajukan`: untuk peran non-finance — tersimpan sebagai permintaan "Menunggu" tanpa memotong kas.
 */
export function CreateExpenseDialog({
  paymentAccounts = [],
  projects = [],
  poKlien = [],
  poSupplier = [],
  suppliers = [],
  bawaan,
  tombol,
  ajukan = false,
  onTersimpan,
}: DialogProps & { bawaan?: IsiAwalPengeluaran; tombol?: React.ReactElement; ajukan?: boolean; onTersimpan?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isiBawaan = (): Partial<Isi> | undefined =>
    bawaan
      ? {
          ...(bawaan.supplierPoId ? { supplierPoId: String(bawaan.supplierPoId) } : {}),
          ...(bawaan.clientPoId ? { clientPoId: String(bawaan.clientPoId) } : {}),
          ...(bawaan.amount ? { amount: String(Math.round(bawaan.amount)) } : {}),
          ...(bawaan.description ? { description: bawaan.description } : {}),
          ...(bawaan.supplierName ? { supplierName: bawaan.supplierName } : {}),
          ...(bawaan.category ? { category: bawaan.category } : {}),
          ...(bawaan.date ? { date: bawaan.date } : {}),
          ...(bawaan.paymentAccountCode ? { paymentAccountCode: bawaan.paymentAccountCode } : {}),
        }
      : undefined;
  const [isi, setIsi] = useState<Isi>(() => isiAwal(null, paymentAccounts, isiBawaan()));
  const ubah = (patch: Partial<Isi>) => setIsi((lama) => ({ ...lama, ...patch }));
  const { loading, dobel, setDobel, jalan } = useSimpan(async (konfirmasiDobel) => {
    await send("/api/expenses", "POST", dataKirim(ajukan ? { ...isi, status: "Pending" } : isi, konfirmasiDobel));
    toast.success(ajukan ? "Permintaan terkirim ke finance" : isi.status === "Pending" ? "Permintaan pengeluaran dicatat" : "Pengeluaran dicatat");
    setOpen(false);
    setIsi(isiAwal(null, paymentAccounts, isiBawaan()));
    onTersimpan?.();
    router.refresh();
  }, ajukan);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setDobel(null); if (o && bawaan) setIsi(isiAwal(null, paymentAccounts, isiBawaan())); }}>
      <DialogTrigger render={tombol ?? <Button className="bg-primary hover:bg-primary/90 text-white rounded-lg px-4 gap-2"><Plus className="size-4" /> {ajukan ? "Ajukan pembelian" : "Pengeluaran / pembelian"}</Button>} />
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ajukan ? "Ajukan pembelian / pengeluaran" : "Catat pengeluaran / permintaan pembelian"}</DialogTitle>
          <DialogDescription>{ajukan ? "Isi kebutuhannya. Proyek & klien boleh kosong. Finance yang menyetujui dan membayar." : "Satu form untuk semua biaya & pembelian. Proyek dan klien boleh kosong. Yang sudah dibayar langsung masuk jurnal & arus kas."}</DialogDescription>
        </DialogHeader>
        <FormPengeluaran ajukan={ajukan} isi={isi} ubah={(p) => { ubah(p); setDobel(null); }} paymentAccounts={paymentAccounts} projects={projects} poKlien={poKlien} poSupplier={poSupplier} suppliers={suppliers} />
        {dobel ? <PeringatanDobel pesan={dobel} loading={loading} onLanjut={() => jalan(true)} /> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button disabled={loading || !bisaSimpan(isi, ajukan)} onClick={() => jalan(false)}>{loading ? <Loader2 className="size-4 animate-spin" /> : ajukan ? "Ajukan" : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Dipakai di halaman detail PO klien: PO & proyek udah pasti, nota wajib.
export function CatatBelanjaDialog({
  po,
  poSupplier = [],
  paymentAccounts = [],
  suppliers = [],
  barangPo = [],
}: {
  po: { id: number; poNumber: string; clientName: string; projectId: number | null; projectName: string | null };
  poSupplier?: PoSupplierPilihan[];
  paymentAccounts?: PaymentAccount[];
  suppliers?: SupplierNama[];
  barangPo?: BarangPoBelanja[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const bawaan: Partial<Isi> = { category: "Project", clientPoId: String(po.id), projectId: po.projectId ? String(po.projectId) : "none" };
  const [isi, setIsi] = useState<Isi>(() => isiAwal(null, paymentAccounts, bawaan));
  const ubah = (patch: Partial<Isi>) => setIsi((lama) => ({ ...lama, ...patch }));
  const { loading, dobel, setDobel, jalan } = useSimpan(async (konfirmasiDobel) => {
    await send("/api/expenses", "POST", dataKirim(isi, konfirmasiDobel, true));
    toast.success("Belanja dicatat");
    setOpen(false);
    setIsi(isiAwal(null, paymentAccounts, bawaan));
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setDobel(null); }}>
      <DialogTrigger render={<Button className="gap-2"><ShoppingCart className="size-4" /> Catat belanja</Button>} />
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Catat belanja PO {po.poNumber}</DialogTitle>
          <DialogDescription>Biaya buat PO ini. Masuk ke pengeluaran & jurnal, dan dihitung di untung/rugi PO.</DialogDescription>
        </DialogHeader>
        <FormPengeluaran
          isi={isi}
          ubah={(p) => { ubah(p); setDobel(null); }}
          paymentAccounts={paymentAccounts}
          projects={[]}
          poKlien={[{ id: po.id, poNumber: po.poNumber, clientName: po.clientName, projectId: po.projectId }]}
          poSupplier={poSupplier}
          kunciPo={{ poNumber: po.poNumber, clientName: po.clientName, projectName: po.projectName }}
          suppliers={suppliers}
          barangPo={barangPo}
        />
        {dobel ? <PeringatanDobel pesan={dobel} loading={loading} onLanjut={() => jalan(true)} /> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button disabled={loading || !bisaSimpan(isi)} onClick={() => jalan(false)}>{loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan belanja"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LihatNota({ url, kode }: { url: string; kode: string }) {
  return (
    <button type="button" className="text-sm font-medium text-primary underline" onClick={() => tampilkanBerkas(url, `Nota-${kode}${url.slice(url.lastIndexOf("."))}`)}>
      Lihat nota
    </button>
  );
}

export function ExpenseRowActions({ expense, paymentAccounts = [], projects = [], poKlien = [], poSupplier = [], suppliers = [] }: { expense: Expense } & DialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isi, setIsi] = useState<Isi>(() => isiAwal(expense, paymentAccounts));
  const ubah = (patch: Partial<Isi>) => setIsi((lama) => ({ ...lama, ...patch }));
  const kode = `EXP-${String(expense.id).padStart(4, "0")}`;
  const { loading, dobel, setDobel, jalan } = useSimpan(async (konfirmasiDobel) => {
    await send(`/api/expenses/${expense.id}`, "PATCH", dataKirim(isi, konfirmasiDobel));
    toast.success("Pengeluaran diperbarui");
    setOpen(false);
    router.refresh();
  });

  const selectedProject = projects.find((project) => String(project.id) === String(expense.projectId));
  const selectedAccount = paymentAccounts.find((account) => account.code === expense.paymentAccountCode);
  const poTerpilih = poKlien.find((po) => po.id === expense.clientPoId);
  const supTerpilih = poSupplier.find((s) => s.id === expense.supplierPoId);

  return (
    <div className="flex justify-end gap-2">
      <DetailDialog
        title={`Detail pengeluaran ${kode}`}
        description="Ringkasan lengkap data pengeluaran"
        rows={[
          { label: "Tanggal", value: formatDateSafe(String(expense.date)) },
          { label: "Kategori", value: labelKategori(expense.category) },
          { label: "Keterangan", value: expense.description },
          { label: "DPP", value: formatCurrency(expense.baseAmount ?? expense.amount) },
          { label: "PPN masukan", value: formatCurrency(expense.taxAmount ?? 0) },
          { label: "Total", value: formatCurrency(expense.amount) },
          { label: "Status", value: labelStatus(expense.status) },
          { label: "PO klien", value: poTerpilih ? `PO ${poTerpilih.poNumber} — ${poTerpilih.clientName}` : "-" },
          { label: "PO supplier", value: supTerpilih ? `${supTerpilih.code} — ${supTerpilih.supplierName}` : "-" },
          { label: "Beli di", value: expense.supplierName ?? "-" },
          { label: "Proyek", value: selectedProject?.name ?? "-" },
          { label: "Dibayar dari akun", value: selectedAccount ? `${selectedAccount.code} - ${selectedAccount.name}` : (expense.paymentAccountCode ?? "-") },
          { label: "Nota", value: expense.receiptUrl ? <LihatNota url={expense.receiptUrl} kode={kode} /> : "Belum ada" },
        ]}
      />
      {expense.status === "Pending" ? <PutuskanPermintaan expense={expense} paymentAccounts={paymentAccounts} /> : null}
      <Button variant="outline" size="sm" onClick={() => { setIsi(isiAwal(expense, paymentAccounts)); setDobel(null); setOpen(true); }}>Ubah</Button>
      <ConfirmDialog
        trigger={<Button variant="outline" size="sm" className="text-destructive">Hapus</Button>}
        title={`Hapus pengeluaran "${expense.description}"?`}
        description="Pengeluaran ini dan jurnal akuntansinya akan dihapus permanen."
        confirmText="Hapus"
        variant="destructive"
        onConfirm={async () => {
          await send(`/api/expenses/${expense.id}`, "DELETE");
          toast.success("Pengeluaran dihapus");
          router.refresh();
        }}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ubah pengeluaran</DialogTitle>
            <DialogDescription>Perubahan otomatis ikut ke jurnal akuntansi.</DialogDescription>
          </DialogHeader>
          <FormPengeluaran isi={isi} ubah={(p) => { ubah(p); setDobel(null); }} paymentAccounts={paymentAccounts} projects={projects} poKlien={poKlien} poSupplier={poSupplier} suppliers={suppliers} />
          {dobel ? <PeringatanDobel pesan={dobel} loading={loading} onLanjut={() => jalan(true)} /> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button disabled={!bisaSimpan(isi) || loading} onClick={() => jalan(false)}>{loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Setujui (bayar → terjurnal) atau tolak permintaan pengeluaran yang masih menunggu. */
export function PutuskanPermintaan({ expense, paymentAccounts = [] }: { expense: Pick<Expense, "id" | "description" | "amount" | "paymentAccountCode">; paymentAccounts?: PaymentAccount[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [akun, setAkun] = useState(expense.paymentAccountCode ?? paymentAccounts[0]?.code ?? "1002");
  const [tanggal, setTanggal] = useState(hariIni());
  const [peringatan, setPeringatan] = useState<string | null>(null);
  const { loading, kirim } = useKirimSekali();

  const putuskan = (aksi: "setujui" | "tolak", konfirmasi = false) =>
    kirim(async () => {
      try {
        await send(`/api/expenses/${expense.id}/status`, "POST", { aksi, paymentAccountCode: akun, date: tanggal, konfirmasi });
        toast.success(aksi === "setujui" ? "Disetujui & dicatat sebagai uang keluar" : "Permintaan ditolak");
        setOpen(false);
        setPeringatan(null);
        router.refresh();
      } catch (error) {
        if (error instanceof PerluKonfirmasi) setPeringatan(error.message);
        else toast.error(error instanceof Error ? error.message : "Gagal memproses");
      }
    });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setPeringatan(null); }}>
      <DialogTrigger render={<Button size="sm" className="gap-1"><Check className="size-4" /> Putuskan</Button>} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Putuskan permintaan</DialogTitle>
          <DialogDescription>
            {expense.description} · <span className="font-medium text-foreground">{formatCurrency(expense.amount)}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Dibayar dari rekening</Label>
            <Select value={akun} onValueChange={(v) => { setAkun(v ?? akun); setPeringatan(null); }}>
              <SelectTrigger className="w-full"><SelectValue>{(v: string) => labelAkun(paymentAccounts, v)}</SelectValue></SelectTrigger>
              <SelectContent>{paymentAccounts.map((a) => <SelectItem key={a.code} value={a.code}>{a.code} - {a.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Tanggal dibayar</Label>
            <Input type="date" value={tanggal} max={hariIni()} onChange={(e) => setTanggal(e.target.value)} />
          </div>
          {peringatan ? <PeringatanDobel pesan={peringatan} loading={loading} onLanjut={() => putuskan("setujui", true)} /> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" className="text-destructive gap-1" disabled={loading} onClick={() => putuskan("tolak")}><X className="size-4" /> Tolak</Button>
          <Button disabled={loading || !tanggal} onClick={() => putuskan("setujui")}>{loading ? <Loader2 className="size-4 animate-spin" /> : "Setujui & bayar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
