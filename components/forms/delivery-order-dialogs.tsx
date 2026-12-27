"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

import { denganFormSegar, useKirimSekali } from "@/components/forms/form-segar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { labelStatus } from "@/lib/label-status";
import { hariIniLokal } from "@/lib/tanggal-lokal";

type ClientOption = { id: number; name: string; contactPerson?: string | null; address?: string | null; phone?: string | null };
type ProjectOption = { id: number; name: string; clientId: number; clientName: string };
type InvoiceOption = { id: number; code: string; clientId: number; clientName: string };

type DeliveryOrderItemForm = {
  description: string;
  qty: string;
  unit: string;
  serialNumber: string;
  notes: string;
};

type DeliveryOrderForm = {
  id?: number;
  clientId?: number | null;
  projectId?: number | null;
  invoiceId?: number | null;
  date?: string | null;
  vehicleNumber?: string | null;
  driverName?: string | null;
  shippingMethod?: string | null;
  recipientName?: string | null;
  recipientCompany?: string | null;
  recipientAddress?: string | null;
  recipientPhone?: string | null;
  subject?: string | null;
  introduction?: string | null;
  notes?: string | null;
  closingNote?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  status?: string | null;
  items?: Array<{ description: string; qty: number; unit: string | null; serialNumber: string | null; notes: string | null }>;
};

// Nilai yang disimpan tetap (data lama); yang tampil pakai label.
const SHIPPING_METHODS = ["Direct Delivery", "Kurir Internal", "Ekspedisi", "Pickup"];
const LABEL_PENGIRIMAN: Record<string, string> = {
  "Direct Delivery": "Antar langsung",
  "Kurir Internal": "Kurir internal",
  Ekspedisi: "Ekspedisi",
  Pickup: "Diambil sendiri",
};
export function labelPengiriman(method: string) {
  return LABEL_PENGIRIMAN[method] ?? method;
}
const STATUS_SURAT_JALAN = ["Draft", "In Transit", "Delivered", "Cancelled"];
const DEFAULT_INTRO =
  "Bersama ini kami sampaikan pengiriman barang dengan rincian sebagai berikut. Mohon diperiksa dan ditandatangani sebagai bukti penerimaan.";
const DEFAULT_NOTES =
  "1. Barang yang sudah diterima tidak dapat dikembalikan kecuali ada perjanjian khusus.\n2. Pemeriksaan barang dilakukan saat barang diterima.\n3. Surat jalan ini sah tanpa tanda tangan basah jika dikirim secara digital.";
const DEFAULT_CLOSING = "Demikian surat jalan ini kami sampaikan. Atas kerjasamanya kami ucapkan terima kasih.";

async function send(url: string, method: string, body?: Record<string, unknown>) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan, coba lagi");
  return payload;
}

type DeliveryOrderDialogProps = {
  clients: ClientOption[];
  projects: ProjectOption[];
  invoices: InvoiceOption[];
  delivery?: DeliveryOrderForm;
  defaultSignatoryName?: string | null;
  defaultSignatoryTitle?: string | null;
  triggerLabel?: string;
};

function DeliveryOrderDialogForm({
  clients,
  projects,
  invoices,
  delivery,
  defaultSignatoryName,
  defaultSignatoryTitle,
  triggerLabel,
  onSelesai,
}: DeliveryOrderDialogProps & { onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim } = useKirimSekali();
  const [clientId, setClientId] = useState<string>(delivery?.clientId ? String(delivery.clientId) : "");
  const [projectId, setProjectId] = useState<string>(delivery?.projectId ? String(delivery.projectId) : "");
  const [invoiceId, setInvoiceId] = useState<string>(delivery?.invoiceId ? String(delivery.invoiceId) : "");
  const [date, setDate] = useState<string>(delivery?.date?.slice(0, 10) ?? hariIniLokal());
  const [vehicleNumber, setVehicleNumber] = useState<string>(delivery?.vehicleNumber ?? "");
  const [driverName, setDriverName] = useState<string>(delivery?.driverName ?? "");
  const [shippingMethod, setShippingMethod] = useState<string>(delivery?.shippingMethod ?? "Direct Delivery");
  const [recipientName, setRecipientName] = useState<string>(delivery?.recipientName ?? "");
  const [recipientCompany, setRecipientCompany] = useState<string>(delivery?.recipientCompany ?? "");
  const [recipientAddress, setRecipientAddress] = useState<string>(delivery?.recipientAddress ?? "");
  const [recipientPhone, setRecipientPhone] = useState<string>(delivery?.recipientPhone ?? "");
  const [subject, setSubject] = useState<string>(delivery?.subject ?? "Surat Jalan");
  const [introduction, setIntroduction] = useState<string>(delivery?.introduction ?? DEFAULT_INTRO);
  const [notes, setNotes] = useState<string>(delivery?.notes ?? DEFAULT_NOTES);
  const [closingNote, setClosingNote] = useState<string>(delivery?.closingNote ?? DEFAULT_CLOSING);
  const [signatoryName, setSignatoryName] = useState<string>(delivery?.signatoryName ?? defaultSignatoryName ?? "Adiatma Pasau");
  const [signatoryTitle, setSignatoryTitle] = useState<string>(delivery?.signatoryTitle ?? defaultSignatoryTitle ?? "Manager Marketing");
  const [status, setStatus] = useState<string>(delivery?.status ?? "Draft");
  const [items, setItems] = useState<DeliveryOrderItemForm[]>(
    delivery?.items?.length
      ? delivery.items.map((item) => ({
          description: item.description,
          qty: String(item.qty),
          unit: item.unit ?? "Unit",
          serialNumber: item.serialNumber ?? "",
          notes: item.notes ?? "",
        }))
      : [{ description: "", qty: "1", unit: "Unit", serialNumber: "", notes: "" }],
  );

  // Ganti klien = data penerima ikut klien baru; proyek & tagihan dari klien lama dikosongkan.
  const gantiKlien = (value: string | null) => {
    const id = value ?? "";
    if (id === clientId) return;
    setClientId(id);
    setProjectId("");
    setInvoiceId("");
    const found = clients.find((c) => String(c.id) === id);
    if (!found) return;
    setRecipientName(found.contactPerson || found.name || "");
    setRecipientCompany(found.name || "");
    setRecipientAddress(found.address || "");
    setRecipientPhone(found.phone || "");
  };

  // Pilih tagihan = penerima & barang diisi dari tagihan itu (menimpa isian lama, biar gak nyampur dokumen lain).
  useEffect(() => {
    if (!invoiceId) return;
    if (delivery?.invoiceId && String(delivery.invoiceId) === invoiceId) return; // mode ubah: jangan timpa isian yang tersimpan
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/invoices");
        if (!response.ok) return;
        const all = await response.json();
        const invoice = (all as Array<{ id: number; clientId: number; clientName: string; projectId: number | null; recipientName: string | null; recipientCompany: string | null; recipientAddress: string | null; subject: string | null; signatoryName: string | null; signatoryTitle: string | null; items: Array<{ description: string; qty: number; unit: string | null }> }>)
          .find((row) => String(row.id) === invoiceId);
        if (!invoice || !active) return;

        setClientId(String(invoice.clientId));
        setProjectId(invoice.projectId ? String(invoice.projectId) : "");
        setRecipientName(invoice.recipientName || invoice.clientName);
        setRecipientCompany(invoice.recipientCompany || invoice.clientName);
        setRecipientAddress(invoice.recipientAddress || "");
        setSubject(invoice.subject ? `Surat Jalan: ${invoice.subject}` : "Surat Jalan");
        setSignatoryName((value) => value || invoice.signatoryName || defaultSignatoryName || "Adiatma Pasau");
        setSignatoryTitle((value) => value || invoice.signatoryTitle || defaultSignatoryTitle || "Manager Marketing");
        if (invoice.items?.length) {
          setItems(invoice.items.map((item) => ({
            description: item.description,
            qty: String(item.qty),
            unit: item.unit ?? "Unit",
            serialNumber: "",
            notes: "",
          })));
        }
      } catch {
        // ignore
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  const filteredProjects = useMemo(() => {
    if (!clientId) return projects;
    return projects.filter((project) => String(project.clientId) === clientId);
  }, [clientId, projects]);

  const filteredInvoices = useMemo(() => {
    if (!clientId) return invoices;
    return invoices.filter((invoice) => String(invoice.clientId) === clientId);
  }, [clientId, invoices]);

  const isValid =
    clientId.length > 0 &&
    items.length > 0 &&
    items.every((item) => item.description.trim().length > 0 && Number(item.qty) > 0);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && delivery) onSelesai(); }}>
      <DialogTrigger render={delivery ?<Button variant="outline" size="sm">Ubah</Button> : <Button className="gap-2"><Plus className="size-4" /> {triggerLabel ?? "Buat surat jalan"}</Button>} />
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>{delivery ? "Ubah surat jalan" : "Buat surat jalan"}</DialogTitle>
          <DialogDescription>
            {delivery ? "Ubah data surat jalan ini." : "Isi manual, atau pilih tagihan agar penerima & barang terisi otomatis."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label>Klien</Label>
              <Select value={clientId || null} onValueChange={gantiKlien}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string | null) => (v ? clients.find((c) => String(c.id) === v)?.name ?? "Pilih klien" : "Pilih klien")}</SelectValue></SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={String(client.id)}>{client.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Tanggal kirim</Label>
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>

            <div className="grid gap-2">
              <Label>Proyek (opsional)</Label>
              <Select value={projectId || null} onValueChange={(value) => setProjectId(value ?? "")}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string | null) => (v ? projects.find((p) => String(p.id) === v)?.name ?? "Pilih proyek" : "Pilih proyek")}</SelectValue></SelectTrigger>
                <SelectContent>
                  {filteredProjects.map((project) => (
                    <SelectItem key={project.id} value={String(project.id)}>{project.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Dari tagihan (opsional)</Label>
              <Select value={invoiceId || null} onValueChange={(value) => setInvoiceId(value ?? "")}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string | null) => { const inv = v ? invoices.find((i) => String(i.id) === v) : undefined; return inv ? `${inv.code} • ${inv.clientName}` : "Pilih tagihan"; }}</SelectValue></SelectTrigger>
                <SelectContent>
                  {filteredInvoices.map((invoice) => (
                    <SelectItem key={invoice.id} value={String(invoice.id)}>{invoice.code} • {invoice.clientName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Cara kirim</Label>
              <Select value={shippingMethod} onValueChange={(value) => setShippingMethod(value ?? "Direct Delivery")}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string | null) => (v ? labelPengiriman(v) : "Pilih cara kirim")}</SelectValue></SelectTrigger>
                <SelectContent>
                  {SHIPPING_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>{labelPengiriman(method)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(value) => setStatus(value ?? "Draft")}>
                <SelectTrigger className="w-full"><SelectValue>{(v: string | null) => labelStatus(v)}</SelectValue></SelectTrigger>
                <SelectContent>
                  {STATUS_SURAT_JALAN.map((value) => (
                    <SelectItem key={value} value={value}>{labelStatus(value)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>No. kendaraan</Label>
              <Input value={vehicleNumber} onChange={(event) => setVehicleNumber(event.target.value)} placeholder="B 1234 ABC" />
            </div>
            <div className="grid gap-2">
              <Label>Nama sopir</Label>
              <Input value={driverName} onChange={(event) => setDriverName(event.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border p-4 space-y-4">
            <h3 className="font-semibold">Penerima</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2"><Label>Nama penerima</Label><Input value={recipientName} onChange={(event) => setRecipientName(event.target.value)} /></div>
              <div className="grid gap-2"><Label>Perusahaan</Label><Input value={recipientCompany} onChange={(event) => setRecipientCompany(event.target.value)} /></div>
              <div className="grid gap-2 md:col-span-2"><Label>Alamat kirim</Label><Textarea rows={2} value={recipientAddress} onChange={(event) => setRecipientAddress(event.target.value)} /></div>
              <div className="grid gap-2"><Label>No. HP penerima</Label><Input value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} /></div>
              <div className="grid gap-2"><Label>Perihal</Label><Input value={subject} onChange={(event) => setSubject(event.target.value)} /></div>
            </div>
          </div>

          <div className="rounded-xl border p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Barang</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setItems([...items, { description: "", qty: "1", unit: "Unit", serialNumber: "", notes: "" }])}
              >
                Tambah barang
              </Button>
            </div>
            <div className="grid gap-3">
              {items.map((item, index) => (
                <div key={index} className="grid grid-cols-2 gap-3 rounded-lg border p-3 md:grid-cols-12">
                  <div className="col-span-2 grid content-start gap-1.5 md:col-span-4">
                    <Label>Uraian</Label>
                    <Textarea
                      rows={2}
                      value={item.description}
                      onChange={(event) =>
                        setItems(items.map((row, i) => (i === index ? { ...row, description: event.target.value } : row)))
                      }
                    />
                  </div>
                  <div className="grid content-start gap-1.5 md:col-span-1">
                    <Label>Qty</Label>
                    <Input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(event) =>
                        setItems(items.map((row, i) => (i === index ? { ...row, qty: event.target.value } : row)))
                      }
                    />
                  </div>
                  <div className="grid content-start gap-1.5 md:col-span-2">
                    <Label>Satuan</Label>
                    <Input
                      value={item.unit}
                      onChange={(event) =>
                        setItems(items.map((row, i) => (i === index ? { ...row, unit: event.target.value } : row)))
                      }
                    />
                  </div>
                  <div className="grid content-start gap-1.5 md:col-span-2">
                    <Label>No. seri</Label>
                    <Input
                      value={item.serialNumber}
                      onChange={(event) =>
                        setItems(items.map((row, i) => (i === index ? { ...row, serialNumber: event.target.value } : row)))
                      }
                    />
                  </div>
                  <div className="grid content-start gap-1.5 md:col-span-2">
                    <Label>Catatan barang</Label>
                    <Input
                      value={item.notes}
                      onChange={(event) =>
                        setItems(items.map((row, i) => (i === index ? { ...row, notes: event.target.value } : row)))
                      }
                    />
                  </div>
                  <div className="col-span-2 flex items-end justify-end md:col-span-1">
                    {items.length > 1 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-10"
                        aria-label={`Hapus barang ${index + 1}`}
                        onClick={() => setItems(items.filter((_, i) => i !== index))}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border p-4 space-y-4">
            <h3 className="font-semibold">Catatan & tanda tangan</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2 md:col-span-2"><Label>Kalimat pembuka</Label><Textarea rows={2} value={introduction} onChange={(event) => setIntroduction(event.target.value)} /></div>
              <div className="grid gap-2 md:col-span-2"><Label>Catatan pengiriman</Label><Textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
              <div className="grid gap-2 md:col-span-2"><Label>Kalimat penutup</Label><Textarea rows={2} value={closingNote} onChange={(event) => setClosingNote(event.target.value)} /></div>
              <div className="grid gap-2"><Label>Nama penanda tangan</Label><Input value={signatoryName} onChange={(event) => setSignatoryName(event.target.value)} /></div>
              <div className="grid gap-2"><Label>Jabatan penanda tangan</Label><Input value={signatoryTitle} onChange={(event) => setSignatoryTitle(event.target.value)} /></div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { setOpen(false); if (delivery) onSelesai(); }}>Batal</Button>
          <Button
            disabled={loading || !isValid}
            onClick={() => kirim(async () => {
              if (!(await tanyaSimpan(delivery?.id ? "Simpan perubahan surat jalan?" : "Buat surat jalan?"))) return;
              try {
                await send(delivery?.id ? `/api/delivery-orders/${delivery.id}` : "/api/delivery-orders", delivery?.id ? "PATCH" : "POST", {
                  clientId,
                  projectId: projectId || null,
                  invoiceId: invoiceId || null,
                  date,
                  vehicleNumber,
                  driverName,
                  shippingMethod,
                  recipientName,
                  recipientCompany,
                  recipientAddress,
                  recipientPhone,
                  subject,
                  introduction,
                  notes,
                  closingNote,
                  signatoryName,
                  signatoryTitle,
                  status,
                  items: items.map((item) => ({
                    description: item.description.trim(),
                    qty: Number(item.qty) || 1,
                    unit: item.unit.trim() || "Unit",
                    serialNumber: item.serialNumber.trim() || null,
                    notes: item.notes.trim() || null,
                  })),
                });
                toast.success(delivery?.id ? "Surat jalan disimpan" : "Surat jalan dibuat");
                setOpen(false);
                onSelesai();
                router.refresh();
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Gagal menyimpan surat jalan");
              }
            })}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const DeliveryOrderDialog = denganFormSegar(DeliveryOrderDialogForm, (p) => p.delivery ?? null);
