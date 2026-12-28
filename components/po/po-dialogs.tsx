"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2, Plus, Trash2 } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

import { denganFormSegar, useKirimSekali } from "@/components/forms/form-segar";
import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProgressCard } from "@/components/ui/progress-card";
import { useUnggah } from "@/lib/unggah";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { parseMoneyInput } from "@/lib/money";
import { hariIniLokal } from "@/lib/tanggal-lokal";

async function kirim(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
  return data;
}

const hariIni = hariIniLokal;
const tambahHari = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function Isian({ label, children, wajib, className }: { label: string; children: React.ReactNode; wajib?: boolean; className?: string }) {
  return (
    <div className={`grid min-w-0 gap-1.5 ${className ?? ""}`}>
      <Label>
        {label}
        {wajib ? <span className="text-rose-600"> *</span> : null}
      </Label>
      {children}
    </div>
  );
}

function UnggahFile({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const { keadaan, mulai, batal, tutup, sibuk: loading } = useUnggah();
  return (
    <div className="grid gap-2">
    <div className="flex flex-wrap items-center gap-3">
      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-slate-50">
        {loading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
        {value ? "Ganti file" : "Pilih file PDF / foto"}
        <input
          type="file"
          accept="application/pdf,image/*"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            const url = await mulai(f);
            if (url) onChange(url);
            else toast.error("File PO belum keunggah. Coba pilih file lagi.");
          }}
        />
      </label>
      {value ? (
        <a href={value.replace(/^\/uploads\//, "/api/uploads/")} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary underline">
          Lihat file
        </a>
      ) : null}
    </div>
    <ProgressCard keadaan={keadaan} onBatal={batal} onTutup={tutup} />
    </div>
  );
}

export type PenawaranPilihan = {
  id: number;
  code: string;
  clientId?: number;
  clientName: string;
  projectId?: number | null;
  subject: string | null;
  total: number;
  status: string;
};
export type ProyekPilihan = { id: number; name: string; clientId: number };
type JenisPo = "" | "barang" | "proyek_baru" | "proyek_ada";

const PILIHAN_JENIS: { value: Exclude<JenisPo, "">; judul: string; ket: string }[] = [
  { value: "barang", judul: "Pengadaan barang", ket: "Tidak buat proyek. Dipantau dari halaman PO." },
  { value: "proyek_baru", judul: "Proyek / jasa baru", ket: "Buat proyek baru buat PO ini." },
  { value: "proyek_ada", judul: "Masuk proyek yang ada", ket: "Sambung ke proyek klien ini yang sudah jalan." },
];

type CatatPoProps = { penawaran: PenawaranPilihan[]; proyek?: ProyekPilihan[]; terpilih?: number; tombol?: React.ReactNode };

function CatatPoDialogForm({ penawaran, proyek = [], terpilih, tombol, onSelesai }: CatatPoProps & { onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim: kirimSekali } = useKirimSekali();
  const [quotationId, setQuotationId] = useState(terpilih ? String(terpilih) : "");
  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState(hariIni());
  const [value, setValue] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [notes, setNotes] = useState("");
  const q = penawaran.find((p) => String(p.id) === quotationId);
  // Penawaran yang udah disambung ke proyek: bawaannya masuk proyek itu. Selain itu wajib dipilih sendiri.
  const jenisBawaan = (p?: PenawaranPilihan): JenisPo => (p?.projectId ? "proyek_ada" : "");
  const [jenis, setJenis] = useState<JenisPo>(() => jenisBawaan(q));
  const [projectId, setProjectId] = useState(q?.projectId ? String(q.projectId) : "");
  const proyekKlien = proyek.filter((p) => q?.clientId === undefined || p.clientId === q.clientId);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o && q && !value) setValue(String(q.total));
      }}
    >
      <DialogTrigger
        render={
          tombol ? (
            (tombol as React.ReactElement)
          ) : (
            <Button className="gap-2">
              <Plus className="size-4" /> Catat PO klien
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Catat PO / kontrak dari klien</DialogTitle>
          <DialogDescription>Penawaran otomatis jadi &quot;Diterima&quot;. Proyek hanya dibuat kalau PO-nya proyek / jasa. Tagihan dibuat nanti dari halaman PO.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {terpilih ? (
            <div className="rounded-lg border bg-slate-50 p-3 text-sm">
              <p className="font-medium">{q?.code} · {q?.clientName}</p>
              <p className="text-muted-foreground">{q?.subject || "-"} · {formatCurrency(q?.total ?? 0)}</p>
            </div>
          ) : (
            <Isian label="Penawaran" wajib>
              <select
                className="h-10 w-full min-w-0 truncate rounded-md border bg-white px-3 text-sm"
                value={quotationId}
                onChange={(e) => {
                  setQuotationId(e.target.value);
                  const p = penawaran.find((x) => String(x.id) === e.target.value);
                  if (p) setValue(String(p.total));
                  setJenis(jenisBawaan(p));
                  setProjectId(p?.projectId ? String(p.projectId) : "");
                }}
              >
                <option value="">Pilih penawaran…</option>
                {penawaran.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.clientName} · {formatCurrency(p.total)}
                  </option>
                ))}
              </select>
            </Isian>
          )}
          <Isian label="Jenis PO" wajib>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Jenis PO">
              {PILIHAN_JENIS.map((j) => (
                <button
                  key={j.value}
                  type="button"
                  role="radio"
                  aria-checked={jenis === j.value}
                  onClick={() => setJenis(j.value)}
                  className={`min-w-0 rounded-lg border p-3 text-left text-sm transition ${jenis === j.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "bg-white hover:bg-slate-50"}`}
                >
                  <span className="block font-medium">{j.judul}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{j.ket}</span>
                </button>
              ))}
            </div>
          </Isian>
          {jenis === "proyek_ada" ? (
            <Isian label="Proyek" wajib>
              <select className="h-10 w-full min-w-0 truncate rounded-md border bg-white px-3 text-sm" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Pilih proyek…</option>
                {proyekKlien.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {q && proyekKlien.length === 0 ? <p className="text-xs text-amber-700">Klien ini belum punya proyek. Pilih &quot;Proyek / jasa baru&quot;.</p> : null}
            </Isian>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Isian label="Nomor PO / kontrak klien" wajib>
              <Input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} placeholder="Contoh: PO/2026/0153" />
            </Isian>
            <Isian label="Tanggal PO" wajib>
              <Input type="date" value={poDate} onChange={(e) => setPoDate(e.target.value)} />
            </Isian>
          </div>
          <Isian label="Nilai PO (termasuk PPN)">
            <RupiahInput value={value} onChange={setValue} />
            {q && parseMoneyInput(value) !== q.total ? <p className="text-xs text-amber-700">Beda dari nilai penawaran ({formatCurrency(q.total)}).</p> : null}
          </Isian>
          <Isian label="File PO dari klien">
            <UnggahFile value={fileUrl} onChange={setFileUrl} />
          </Isian>
          <Isian label="Catatan">
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional" />
          </Isian>
        </div>
        <DialogFooter>
          <Button variant="outline" className="w-full sm:w-auto" disabled={loading} onClick={() => setOpen(false)}>Batal</Button>
          <Button
            disabled={loading || !jenis || (jenis === "proyek_ada" && !projectId)}
            className="w-full sm:w-auto"
            onClick={() => kirimSekali(async () => {
              if (!(await tanyaSimpan("Catat PO klien?"))) return;
              try {
                const r = await kirim("/api/po", "POST", {
                  quotationId: Number(quotationId),
                  poNumber,
                  poDate,
                  value,
                  fileUrl,
                  notes,
                  jenis,
                  projectId: jenis === "proyek_ada" ? Number(projectId) : null,
                });
                toast.success("PO klien dicatat");
                setOpen(false);
                onSelesai();
                router.push(`/po/${r.id}`);
                router.refresh();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Gagal");
              }
            })}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null} Simpan PO
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ItemPo = { id: number; description: string; qty: number; unit: string; unitPrice: number; unitCost: number; dikirim: number; dibeli?: number };
export type SupplierPilihan = { id: number; name: string; contactPerson: string | null; phone: string | null; address: string | null };
type Penerima = { name: string | null; company: string | null; address: string | null; phone: string | null };

export const CatatPoDialog = denganFormSegar(CatatPoDialogForm, (p) => p.terpilih ?? null);

type SuratJalanProps = { poId: number; items: ItemPo[]; penerima: Penerima };

function SuratJalanDialogForm({ poId, items, penerima, onSelesai }: SuratJalanProps & { onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim: kirimSekali } = useKirimSekali();
  const [date, setDate] = useState(hariIni());
  const [recipientName, setRecipientName] = useState(penerima.name ?? "");
  const [recipientCompany, setRecipientCompany] = useState(penerima.company ?? "");
  const [recipientAddress, setRecipientAddress] = useState(penerima.address ?? "");
  const [recipientPhone, setRecipientPhone] = useState(penerima.phone ?? "");
  const [driverName, setDriverName] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [shippingMethod, setShippingMethod] = useState("Diantar sendiri");
  const [notes, setNotes] = useState("");
  const [qty, setQty] = useState<Record<number, string>>(() => Object.fromEntries(items.map((i) => [i.id, String(Math.max(i.qty - i.dikirim, 0))])));
  const [seri, setSeri] = useState<Record<number, string>>({});
  const sisaAda = items.some((i) => i.qty - i.dikirim > 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="gap-2" disabled={!sisaAda}>
            <Plus className="size-4" /> Buat surat jalan
          </Button>
        }
      />
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Surat jalan baru</DialogTitle>
          <DialogDescription>Jumlah awal = sisa yang belum dikirim. Kirim sebagian? Kurangi jumlahnya.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Isian label="Tanggal kirim" wajib>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Isian>
            <Isian label="Cara kirim">
              <Input value={shippingMethod} onChange={(e) => setShippingMethod(e.target.value)} placeholder="Diantar sendiri / ekspedisi" />
            </Isian>
            <Isian label="Nama pengirim / sopir">
              <Input value={driverName} onChange={(e) => setDriverName(e.target.value)} />
            </Isian>
            <Isian label="No. kendaraan">
              <Input value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="B 1234 XYZ" />
            </Isian>
            <Isian label="Nama penerima">
              <Input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
            </Isian>
            <Isian label="Perusahaan penerima">
              <Input value={recipientCompany} onChange={(e) => setRecipientCompany(e.target.value)} />
            </Isian>
            <Isian label="Telepon penerima">
              <Input value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} />
            </Isian>
            <Isian label="Alamat kirim" className="sm:col-span-2">
              <Textarea rows={2} value={recipientAddress} onChange={(e) => setRecipientAddress(e.target.value)} />
            </Isian>
          </div>
          <div className="grid gap-2">
            <Label>Barang yang dikirim</Label>
            {items.map((i) => {
              const sisa = Math.max(i.qty - i.dikirim, 0);
              return (
                <div key={i.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-6">
                    <p className="text-sm font-medium whitespace-pre-line line-clamp-3">{i.description}</p>
                    <p className="text-xs text-muted-foreground">
                      PO {i.qty} {i.unit} · sudah dikirim {i.dikirim} · sisa {sisa}
                    </p>
                  </div>
                  <Isian label="Jumlah kirim" className="sm:col-span-2">
                    <Input type="number" min={0} max={sisa} disabled={sisa === 0} value={qty[i.id] ?? "0"} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} />
                  </Isian>
                  <Isian label="No. seri / ket." className="sm:col-span-4">
                    <Input disabled={sisa === 0} value={seri[i.id] ?? ""} onChange={(e) => setSeri({ ...seri, [i.id]: e.target.value })} placeholder="Opsional" />
                  </Isian>
                </div>
              );
            })}
          </div>
          <Isian label="Catatan">
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional, ikut tercetak" />
          </Isian>
        </div>
        <DialogFooter>
          <Button variant="outline" className="w-full sm:w-auto" disabled={loading} onClick={() => setOpen(false)}>Batal</Button>
          <Button
            disabled={loading}
            className="w-full sm:w-auto"
            onClick={() => kirimSekali(async () => {
              if (!(await tanyaSimpan("Buat surat jalan?"))) return;
              try {
                await kirim(`/api/po/${poId}/surat-jalan`, "POST", {
                  date,
                  recipientName,
                  recipientCompany,
                  recipientAddress,
                  recipientPhone,
                  driverName,
                  vehicleNumber,
                  shippingMethod,
                  notes,
                  items: items.map((i) => ({ clientPoItemId: i.id, qty: qty[i.id] ?? 0, serialNumber: seri[i.id] ?? "" })),
                });
                toast.success("Surat jalan dibuat");
                setOpen(false);
                onSelesai();
                router.refresh();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Gagal");
              }
            })}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null} Simpan surat jalan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Jumlah kirim awal = sisa yang belum dikirim; form ikut segar begitu data PO berubah (abis bikin surat jalan).
export const SuratJalanDialog = denganFormSegar(SuratJalanDialogForm, (p) => [p.items, p.penerima]);

type BarisHarga = { description: string; qty: string; unit: string; unitPrice: string; clientPoItemId?: number };

function DaftarBarisHarga({ rows, setRows, labelHarga }: { rows: BarisHarga[]; setRows: (r: BarisHarga[]) => void; labelHarga: string }) {
  return (
    <div className="grid gap-2">
      {rows.map((r, n) => (
        <div key={n} className="grid grid-cols-2 gap-2 rounded-lg border p-3 sm:grid-cols-12 sm:items-end">
          <Isian label="Barang" className="col-span-2 sm:col-span-4">
            <Textarea rows={2} value={r.description} onChange={(e) => setRows(rows.map((x, i) => (i === n ? { ...x, description: e.target.value } : x)))} />
          </Isian>
          <Isian label="Jumlah" className="sm:col-span-2">
            <Input type="number" min={0} value={r.qty} onChange={(e) => setRows(rows.map((x, i) => (i === n ? { ...x, qty: e.target.value } : x)))} />
          </Isian>
          <Isian label="Satuan" className="sm:col-span-2">
            <Input value={r.unit} onChange={(e) => setRows(rows.map((x, i) => (i === n ? { ...x, unit: e.target.value } : x)))} />
          </Isian>
          <Isian label={labelHarga} className="col-span-2 sm:col-span-3">
            <RupiahInput value={r.unitPrice} onChange={(v) => setRows(rows.map((x, i) => (i === n ? { ...x, unitPrice: v } : x)))} />
          </Isian>
          <div className="col-span-2 flex justify-end sm:col-span-1">
            <Button type="button" variant="ghost" size="sm" className="text-rose-600" aria-label="Hapus baris" onClick={() => setRows(rows.filter((_, i) => i !== n))}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="w-fit gap-2" onClick={() => setRows([...rows, { description: "", qty: "1", unit: "Unit", unitPrice: "" }])}>
        <Plus className="size-4" /> Tambah barang
      </Button>
    </div>
  );
}

function hitung(rows: BarisHarga[], pajak: string) {
  const subtotal = rows.reduce((s, r) => s + (Number(r.qty) || 0) * parseMoneyInput(r.unitPrice), 0);
  const tax = Math.round(subtotal * ((Number(pajak) || 0) / 100));
  return { subtotal, tax, total: subtotal + tax };
}

function Ringkasan({ rows, pajak }: { rows: BarisHarga[]; pajak: string }) {
  const { subtotal, tax, total } = useMemo(() => hitung(rows, pajak), [rows, pajak]);
  return (
    <div className="rounded-lg border bg-slate-50 p-3 text-sm grid gap-1">
      <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
      <div className="flex justify-between"><span>PPN {pajak}%</span><span>{formatCurrency(tax)}</span></div>
      <div className="flex justify-between font-semibold border-t pt-1 mt-1"><span>Total</span><span>{formatCurrency(total)}</span></div>
    </div>
  );
}

export type PoKlienPilihan = { id: number; poNumber: string; clientName: string };
export type PoSupplierUbah = {
  id: number;
  code: string;
  clientPoId: number | null;
  supplierName: string;
  supplierContact: string | null;
  supplierPhone: string | null;
  supplierAddress: string | null;
  date: string | null;
  expectedDate: string | null;
  paymentTerms: string | null;
  notes: string | null;
  taxPercent: number;
  items: { description: string; qty: number; unit: string; unitPrice: number; clientPoItemId: number | null }[];
};
type PoSupplierProps = {
  /** Buat dari halaman PO klien: PO klien terkunci, barang awal = barang yang belum dibeli. */
  poId?: number;
  items?: ItemPo[];
  suppliers?: SupplierPilihan[];
  /** Buat dari halaman PO ke supplier: PO klien boleh dipilih atau dikosongkan. */
  poKlien?: PoKlienPilihan[];
  /** Isi untuk mengubah PO supplier yang sudah ada. */
  ubah?: PoSupplierUbah;
  tombol?: React.ReactElement;
};

const samaNama = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();
const keTanggal = (isoStr: string | null) => (isoStr ? new Date(isoStr).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "");

function PoSupplierDialogForm({ poId, items = [], suppliers = [], poKlien, ubah, tombol, onSelesai }: PoSupplierProps & { onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim: kirimSekali } = useKirimSekali();
  const [supplierName, setSupplierName] = useState(ubah?.supplierName ?? "");
  const [supplierContact, setSupplierContact] = useState(ubah?.supplierContact ?? "");
  const [supplierPhone, setSupplierPhone] = useState(ubah?.supplierPhone ?? "");
  const [supplierAddress, setSupplierAddress] = useState(ubah?.supplierAddress ?? "");
  const [date, setDate] = useState(ubah ? keTanggal(ubah.date) || hariIni() : hariIni());
  const [expectedDate, setExpectedDate] = useState(keTanggal(ubah?.expectedDate ?? null));
  const [paymentTerms, setPaymentTerms] = useState(ubah?.paymentTerms ?? "");
  const [taxPercent, setTaxPercent] = useState(String(ubah?.taxPercent ?? 11));
  const [notes, setNotes] = useState(ubah?.notes ?? "");
  const [clientPoId, setClientPoId] = useState(ubah?.clientPoId ? String(ubah.clientPoId) : "");
  // Bawaan: barang PO klien yang belum dibeli, sejumlah sisanya. Saat mengubah: barang PO supplier itu.
  const [rows, setRows] = useState<BarisHarga[]>(() =>
    ubah
      ? ubah.items.map((i) => ({ description: i.description, qty: String(i.qty), unit: i.unit, unitPrice: String(i.unitPrice), clientPoItemId: i.clientPoItemId ?? undefined }))
      : items.length > 0
        ? items
            .filter((i) => i.qty - (i.dibeli ?? 0) > 0)
            .map((i) => ({ description: i.description, qty: String(i.qty - (i.dibeli ?? 0)), unit: i.unit, unitPrice: i.unitCost ? String(i.unitCost) : "", clientPoItemId: i.id }))
        : [{ description: "", qty: "1", unit: "Unit", unitPrice: "" }],
  );
  const supplierTerpilih = suppliers.find((s) => samaNama(s.name, supplierName));
  const gantiSupplier = (nama: string) => {
    setSupplierName(nama);
    const s = suppliers.find((x) => samaNama(x.name, nama));
    if (s) {
      setSupplierContact(s.contactPerson ?? "");
      setSupplierPhone(s.phone ?? "");
      setSupplierAddress(s.address ?? "");
    }
  };
  const idDaftar = `daftar-supplier-${ubah?.id ?? poId ?? "baru"}`;
  const bisaPilihPoKlien = !poId && poKlien !== undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          tombol ?? (
            <Button variant="outline" className="gap-2">
              <Plus className="size-4" /> Buat PO ke supplier
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ubah ? `Ubah ${ubah.code}` : "PO ke supplier"}</DialogTitle>
          <DialogDescription>
            {ubah
              ? "Nomor PO tetap. Kalau PO sudah terbit, kirim ulang PDF terbarunya ke supplier."
              : poId
                ? "Barang awal = barang PO klien yang belum dibeli (harga = modal di penawaran). Hapus barang yang tidak dibeli ke supplier ini. PO tersimpan sebagai draf, lalu terbitkan."
                : "PO tersimpan sebagai draf, lalu terbitkan. PO klien boleh dikosongkan untuk beli stok atau keperluan kantor."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {bisaPilihPoKlien ? (
              <Isian label="Untuk PO klien" className="sm:col-span-2">
                <select
                  className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  value={clientPoId}
                  onChange={(e) => setClientPoId(e.target.value)}
                  disabled={Boolean(ubah && ubah.items.some((i) => i.clientPoItemId))}
                >
                  <option value="">Tanpa PO klien (stok / keperluan kantor)</option>
                  {(poKlien ?? []).map((p) => (
                    <option key={p.id} value={p.id}>PO {p.poNumber} — {p.clientName}</option>
                  ))}
                </select>
              </Isian>
            ) : null}
            <Isian label="Nama supplier" wajib>
              <Input value={supplierName} onChange={(e) => gantiSupplier(e.target.value)} list={idDaftar} placeholder="Ketik atau pilih dari daftar" />
              <datalist id={idDaftar}>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
              <p className="text-xs text-muted-foreground">
                {supplierName.trim() ? (supplierTerpilih ? "Dari daftar supplier, kontaknya sudah diisi." : "Supplier baru, otomatis masuk daftar supplier.") : `${suppliers.length} supplier di daftar.`}
              </p>
            </Isian>
            <Isian label="Kontak (Up.)">
              <Input value={supplierContact} onChange={(e) => setSupplierContact(e.target.value)} />
            </Isian>
            <Isian label="Telepon / WhatsApp">
              <Input value={supplierPhone} onChange={(e) => setSupplierPhone(e.target.value)} inputMode="tel" />
            </Isian>
            <Isian label="Pembayaran">
              <Input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="Contoh: Tempo 30 hari" />
            </Isian>
            <Isian label="Tanggal PO" wajib>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Isian>
            <Isian label="Dikirim paling lambat">
              <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
            </Isian>
            <Isian label="Alamat supplier" className="sm:col-span-2">
              <Textarea rows={2} value={supplierAddress} onChange={(e) => setSupplierAddress(e.target.value)} />
            </Isian>
          </div>
          {!ubah && items.length > 0 && items.every((i) => i.qty - (i.dibeli ?? 0) <= 0) ? (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Semua barang PO ini sudah dibeli. Tambah barang manual kalau memang perlu beli lagi.</p>
          ) : null}
          <DaftarBarisHarga rows={rows} setRows={setRows} labelHarga="Harga beli satuan" />
          <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
            <Isian label="PPN (%)">
              <Input type="number" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
            </Isian>
            <Ringkasan rows={rows} pajak={taxPercent} />
          </div>
          <Isian label="Catatan di PO">
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional, ikut tercetak" />
          </Isian>
        </div>
        <DialogFooter>
          <Button variant="outline" className="w-full sm:w-auto" disabled={loading} onClick={() => setOpen(false)}>Batal</Button>
          <Button
            disabled={loading}
            className="w-full sm:w-auto"
            onClick={() => kirimSekali(async () => {
              if (!(await tanyaSimpan(ubah ? "Simpan perubahan PO supplier?" : "Buat PO supplier?", ubah ? undefined : "PO tersimpan sebagai draf. Terbitkan setelah dicek."))) return;
              try {
                const isi = { supplierName, supplierContact, supplierPhone, supplierAddress, date, expectedDate, paymentTerms, notes, taxPercent, items: rows, clientPoId: clientPoId ? Number(clientPoId) : null };
                if (ubah) await kirim(`/api/po-supplier/${ubah.id}`, "PUT", { ...isi, clientPoId: poId ?? (bisaPilihPoKlien ? isi.clientPoId : ubah.clientPoId) });
                else if (poId) await kirim(`/api/po/${poId}/supplier`, "POST", isi);
                else await kirim("/api/po-supplier", "POST", isi);
                toast.success(ubah ? "PO supplier diubah" : "PO supplier dibuat sebagai draf");
                setOpen(false);
                onSelesai();
                router.refresh();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Gagal");
              }
            })}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null} {ubah ? "Simpan perubahan" : "Simpan PO supplier"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const PoSupplierDialog = denganFormSegar(PoSupplierDialogForm, (p) => [p.items ?? [], p.suppliers?.length ?? 0, p.ubah ?? null]);

type TagihanDariPoProps = {
  po: { id: number; clientId: number; projectId: number | null; quotationId: number; poNumber: string };
  items: ItemPo[];
  bawaan: { subject: string | null; paymentMethod: string | null; taxPercent: number; dueDays: number; signatoryName: string | null; signatoryTitle: string | null };
  penerima: Penerima;
  sisaTagih: number;
};

function TagihanDariPoDialogForm({ po, items, bawaan, penerima, sisaTagih, onSelesai }: TagihanDariPoProps & { onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim: kirimSekali } = useKirimSekali();
  const [date, setDate] = useState(hariIni());
  const [dueDate, setDueDate] = useState(tambahHari(hariIni(), bawaan.dueDays || 14));
  const [taxPercent, setTaxPercent] = useState(String(bawaan.taxPercent ?? 11));
  const [rows, setRows] = useState<BarisHarga[]>(() =>
    items.map((i) => ({ description: i.description, qty: String(i.qty), unit: i.unit, unitPrice: String(i.unitPrice) })),
  );
  const { total } = hitung(rows, taxPercent);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="gap-2" disabled={sisaTagih <= 0}>
            <Plus className="size-4" /> Buat tagihan
          </Button>
        }
      />
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tagihan dari PO {po.poNumber}</DialogTitle>
          <DialogDescription>Barang & harga diambil dari PO. Nagih sebagian (termin)? Ubah jumlah atau harganya.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Isian label="Tanggal tagihan" wajib>
              <Input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDueDate(tambahHari(e.target.value, bawaan.dueDays || 14));
                }}
              />
            </Isian>
            <Isian label="Jatuh tempo">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Isian>
            <Isian label="PPN (%)">
              <Input type="number" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
            </Isian>
          </div>
          <DaftarBarisHarga rows={rows} setRows={setRows} labelHarga="Harga jual satuan" />
          <Ringkasan rows={rows} pajak={taxPercent} />
          {total > sisaTagih + 1 ? (
            <p className="text-sm text-amber-700">Total tagihan ini lebih besar dari sisa nilai PO yang belum ditagih ({formatCurrency(sisaTagih)}).</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" className="w-full sm:w-auto" disabled={loading} onClick={() => setOpen(false)}>Batal</Button>
          <Button
            disabled={loading}
            className="w-full sm:w-auto"
            onClick={() => kirimSekali(async () => {
              if (!(await tanyaSimpan("Buat tagihan dari PO ini?"))) return;
              try {
                await kirim("/api/invoices", "POST", {
                  clientId: po.clientId,
                  projectId: po.projectId,
                  quotationId: po.quotationId,
                  clientPoId: po.id,
                  date,
                  dueDate,
                  taxPercent,
                  paymentMethod: bawaan.paymentMethod ?? "CBD",
                  subject: "Invoice",
                  recipientName: penerima.name,
                  recipientCompany: penerima.company,
                  recipientAddress: penerima.address,
                  signatoryName: bawaan.signatoryName,
                  signatoryTitle: bawaan.signatoryTitle,
                  items: rows
                    .filter((r) => r.description.trim() && Number(r.qty) > 0)
                    .map((r) => ({ description: r.description, qty: r.qty, unit: r.unit, unitPrice: parseMoneyInput(r.unitPrice), amount: (Number(r.qty) || 0) * parseMoneyInput(r.unitPrice) })),
                });
                toast.success("Tagihan dibuat");
                setOpen(false);
                onSelesai();
                router.refresh();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Gagal");
              }
            })}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null} Simpan tagihan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const TagihanDariPoDialog = denganFormSegar(TagihanDariPoDialogForm, (p) => [p.items, p.bawaan, p.penerima, p.sisaTagih]);
