"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";
import { cn } from "@/lib/utils";

import { denganFormSegar, useKirimSekali } from "@/components/forms/form-segar";
import { RupiahInput } from "@/components/forms/rupiah-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { UnggahGambarBarang } from "@/components/forms/unggah-gambar-barang";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { KolomPenandaTangan, usePenandaTangan } from "@/components/forms/pilih-penanda-tangan";
import { parseMoneyInput } from "@/lib/money";
import { labelStatus } from "@/lib/label-status";
import { MASA_BERLAKU_MAKS, PILIHAN_MASA_BERLAKU, gantiHariDiSyarat, kunciTanggal, rapikanMasaBerlaku, selisihHari, tambahHari } from "@/lib/masa-berlaku";

const LABEL_BAYAR: Record<string, string> = { CBD: "CBD (bayar sebelum kirim)", Term: "Termin (bayar setelah tagihan)" };

type ClientOption = { id: number; name: string; contactPerson?: string | null; address?: string | null };
type ProjectOption = { id: number; name: string; clientId?: number; clientName?: string };
type ProjectRow = { id: number; clientId: number; name: string; value: number; status: string; progress: number; deadline: string | null };
type QuotationItem = { description: string; qty: number; unit: string | null; unitPrice: number; unitCost?: number | null; amount: number; imageUrl?: string | null };
type QuotationRow = {
  id: number;
  clientId: number;
  projectId: number | null;
  subtotal: number;
  tax: number;
  total: number;
  status: string;
  paymentMethod: string | null;
  date?: string | null;
  validUntil: string | null;
  attachment?: string | null;
  subject?: string | null;
  recipientName?: string | null;
  recipientCompany?: string | null;
  recipientAddress?: string | null;
  introduction?: string | null;
  terms?: string | null;
  closingNote?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatoryUserId?: number | null;
  items?: QuotationItem[];
};

async function send(url: string, method: string, body?: Record<string, unknown>) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? "Permintaan gagal");
  return payload;
}

function TriggerLabel({ text, placeholder }: { text?: string; placeholder: string }) {
  return <span className={text ? "truncate" : "text-muted-foreground truncate"}>{text || placeholder}</span>;
}

function ProjectDialogForm({ clients, project, onSelesai }: { clients: ClientOption[]; project?: ProjectRow; onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim } = useKirimSekali();
  const [clientId, setClientId] = useState(project ? String(project.clientId) : "");
  const [name, setName] = useState(project?.name ?? "");
  const [value, setValue] = useState(project ? String(project.value) : "");
  const [status, setStatus] = useState(project?.status ?? "In Progress");
  const [progress, setProgress] = useState(project ? String(project.progress) : "0");
  const [deadline, setDeadline] = useState(project?.deadline?.slice(0, 10) ?? "");
  const selectedClientName = clients.find((client) => String(client.id) === clientId)?.name;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && project) onSelesai(); }}>
      <DialogTrigger render={project ?<Button variant="outline" size="sm">Ubah</Button> : <Button className="gap-2"><Plus className="size-4" /> Proyek baru</Button>} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{project ? "Edit proyek" : "Tambah proyek"}</DialogTitle>
          <DialogDescription>{project ? "Ubah data proyek." : "Buat proyek baru."}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2 sm:col-span-2"><Label>Klien</Label><Select value={clientId} onValueChange={(value) => setClientId(value ?? "")}><SelectTrigger className="w-full"><TriggerLabel text={selectedClientName} placeholder="Pilih klien" /></SelectTrigger><SelectContent>{clients.map((client) => <SelectItem key={client.id} value={String(client.id)}>{client.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid gap-2 sm:col-span-2"><Label>Nama proyek</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid gap-2"><Label>Nilai kontrak</Label><RupiahInput value={value} onChange={setValue} placeholder="120.000.000" /></div>
          <div className="grid gap-2"><Label>Status</Label><Select value={status} onValueChange={(value) => setStatus(value ?? "In Progress")}><SelectTrigger className="w-full"><TriggerLabel text={labelStatus(status)} placeholder="Pilih status" /></SelectTrigger><SelectContent><SelectItem value="In Progress">{labelStatus("In Progress")}</SelectItem><SelectItem value="Completed">{labelStatus("Completed")}</SelectItem><SelectItem value="On Hold">{labelStatus("On Hold")}</SelectItem></SelectContent></Select></div>
          <div className="grid gap-2"><Label>Progres (%)</Label><Input type="number" value={progress} onChange={(e) => setProgress(e.target.value)} /></div>
          <div className="grid gap-2"><Label>Tenggat</Label><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setOpen(false); if (project) onSelesai(); }}>Batal</Button>
          <Button disabled={loading || !clientId || !name} onClick={() => kirim(async () => {
            if (!(await tanyaSimpan(project ? "Simpan perubahan proyek?" : "Tambah proyek baru?"))) return;
            try {
              await send(project ? `/api/projects/${project.id}` : "/api/projects", project ? "PATCH" : "POST", { clientId, name, value, status, progress, deadline });
              toast.success(project ? "Proyek disimpan" : "Proyek ditambahkan");
              setOpen(false);
              onSelesai();
              router.refresh();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Gagal simpan proyek");
            }
          })}>{loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const ProjectDialog = denganFormSegar(ProjectDialogForm, (p) => p.project ?? null);

function QuotationDialogForm({ clients, projects, quotation, onSelesai }: { clients: ClientOption[]; projects: ProjectOption[]; quotation?: QuotationRow; onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim } = useKirimSekali();
  const [clientId, setClientId] = useState(quotation ? String(quotation.clientId) : "");
  const [projectId, setProjectId] = useState(quotation?.projectId ? String(quotation.projectId) : "none");
  const [status, setStatus] = useState(quotation?.status ?? "Draft");
  const [paymentMethod, setPaymentMethod] = useState(quotation?.paymentMethod ?? "CBD");
  // Masa berlaku: 7 atau 14 hari dari tanggal penawaran (maks 14). "Berlaku sampai" dihitung otomatis.
  const tanggalPenawaran = kunciTanggal(quotation?.date ? new Date(quotation.date) : new Date());
  const [masaBerlaku, setMasaBerlaku] = useState(() => {
    if (!quotation?.validUntil) return 7;
    const hari = selisihHari(tanggalPenawaran, quotation.validUntil.slice(0, 10));
    return hari > 7 ? MASA_BERLAKU_MAKS : 7;
  });
  const validUntil = tambahHari(tanggalPenawaran, masaBerlaku);
  const [attachment, setAttachment] = useState(quotation?.attachment ?? "-");
  const [subject, setSubject] = useState(quotation?.subject ?? "Surat Penawaran");
  const [recipientName, setRecipientName] = useState(quotation?.recipientName ?? "");
  const [recipientCompany, setRecipientCompany] = useState(quotation?.recipientCompany ?? "");
  const [recipientAddress, setRecipientAddress] = useState(quotation?.recipientAddress ?? "Di tempat");
  const [introduction, setIntroduction] = useState(quotation?.introduction ?? "Perkenalkan kami PT. Manggala Utama Indonesia adalah perusahaan berfokus pada bidang Teknologi Informasi, Pembuatan/Pengembangan Software, serta infrastruktur TI.");
  const [terms, setTerms] = useState(quotation?.terms ?? "Harga belum termasuk PPN 11%\nPenawaran berlaku selama 7 hari\nPembayaran 30 hari setelah tagihan terbit");
  const [closingNote, setClosingNote] = useState(quotation?.closingNote ?? "Demikian surat penawaran ini kami sampaikan. Besar harapan kami untuk dapat bekerjasama dengan bapak/ibu dalam proyek ini.");
  // Penanda tangan dipilih dari daftar user (jabatan & TTD dari profil masing-masing).
  const ttd = usePenandaTangan(open, { userId: quotation?.signatoryUserId, name: quotation?.signatoryName ?? "Adiatma Pasau", title: quotation?.signatoryTitle ?? "Manager Marketing" });
  const { setName: setSignatoryName, setTitle: setSignatoryTitle } = ttd;
  const [taxPercent, setTaxPercent] = useState(quotation && quotation.subtotal > 0 ? String(Number(((quotation.tax / quotation.subtotal) * 100).toFixed(2))) : "11");
  const filteredProjects = projects.filter((project) => !clientId || String(project.clientId ?? "") === clientId);
  const selectedClientName = clients.find((client) => String(client.id) === clientId)?.name;
  const selectedProjectName = projectId === "none" ? "Tanpa proyek" : filteredProjects.find((project) => String(project.id) === projectId)?.name;
  const [items, setItems] = useState<Array<{ description: string; qty: string; unit: string; unitPrice: string; unitCost: string; imageUrl?: string; includeImage?: boolean; uploading?: boolean }>>(
    quotation?.items?.length ? quotation.items.map((item) => ({ description: item.description, qty: String(item.qty), unit: item.unit || "Unit", unitPrice: String(item.unitPrice), unitCost: String(item.unitCost ?? 0), imageUrl: item.imageUrl ?? undefined, includeImage: !!item.imageUrl })) : [{ description: "", qty: "1", unit: "Unit", unitPrice: "", unitCost: "", includeImage: false }],
  );
  const [pricesIncludeTax, setPricesIncludeTax] = useState(false);

  // Ganti klien = data penerima ikut ganti ke klien yang baru (dulu cuma diisi kalau kolomnya masih kosong,
  // jadi data klien sebelumnya nyangkut).
  const handleClientChange = (id: string | null) => {
    const safeId = id ?? "";
    setClientId(safeId);
    setProjectId("none");
    const found = clients.find((c) => String(c.id) === safeId);
    if (!found) return;
    setRecipientName(found.contactPerson || found.name || "");
    setRecipientCompany(found.name || "");
    setRecipientAddress(found.address || "Di tempat");
  };

  useEffect(() => {
    if (!open || quotation) return;
    let active = true;
    fetch("/api/settings").then((response) => response.ok ? response.json() : null).then((settings) => {
      if (!active || !settings) return;
      setPaymentMethod(String(settings.defaultPaymentMethod ?? "CBD"));
      setTaxPercent(String(settings.defaultTaxPercent ?? 11));
      setAttachment("-");
      setSubject("Surat Penawaran");
      // Alamat penerima = alamat klien (diisi pas klien dipilih), bukan alamat kantor sendiri.
      setRecipientAddress((current) => current || "Di tempat");
      setIntroduction(`Perkenalkan kami ${settings.companyName ?? "PT. Manggala Utama Indonesia"} adalah perusahaan berfokus pada bidang Teknologi Informasi, Pembuatan/Pengembangan Software, serta infrastruktur TI.`);
      const hariBawaan = rapikanMasaBerlaku(settings.quotationValidityDays ?? 7) > 7 ? MASA_BERLAKU_MAKS : 7;
      setMasaBerlaku(hariBawaan);
      setTerms(`Harga belum termasuk PPN ${settings.defaultTaxPercent ?? 11}%\nPenawaran berlaku selama ${hariBawaan} hari\nPembayaran ${(settings.defaultPaymentMethod ?? "CBD") === "Term" ? "sesuai termin tagihan" : "CBD (sebelum barang dikirim)"}`);
      // Penawaran baru: penanda tangan penawaran dari Setelan (bisa diganti orangnya).
      if (settings.quotationSignatoryName) setSignatoryName(String(settings.quotationSignatoryName));
      if (settings.quotationSignatoryTitle) setSignatoryTitle(String(settings.quotationSignatoryTitle));
    }).catch(() => null);
    return () => { active = false; };
  }, [open, quotation, setSignatoryName, setSignatoryTitle]);

  const normalizedTaxPercent = useMemo(() => {
    const raw = Number(String(taxPercent).replace(",", "."));
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return raw;
  }, [taxPercent]);
  const taxMultiplier = useMemo(() => pricesIncludeTax ? (1 + (normalizedTaxPercent / 100)) : 1, [pricesIncludeTax, normalizedTaxPercent]);

  const computedItems = useMemo(() => items.map((item) => {
    const rawPrice = parseMoneyInput(item.unitPrice);
    const rawCost = parseMoneyInput(item.unitCost ?? 0);
    const priceDpp = rawPrice / taxMultiplier;
    const costDpp = rawCost / taxMultiplier;
    return {
      ...item,
      priceDpp,
      costDpp,
      amount: priceDpp * Number(item.qty || 0)
    };
  }), [items, taxMultiplier]);
  
  const subtotal = useMemo(() => computedItems.reduce((sum, item) => sum + item.amount, 0), [computedItems]);
  const totalCost = useMemo(() => computedItems.reduce((sum, item) => sum + (item.costDpp * Number(item.qty || 0)), 0), [computedItems]);
  const taxAmount = useMemo(() => Math.round((subtotal * normalizedTaxPercent) / 100), [subtotal, normalizedTaxPercent]);
  const total = useMemo(() => subtotal + taxAmount, [subtotal, taxAmount]);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && quotation) onSelesai(); }}>
      <DialogTrigger render={quotation ?<Button variant="outline" size="sm">Ubah</Button> : <Button className="gap-2"><Plus className="size-4" /> Buat penawaran</Button>} />
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{quotation ? "Edit penawaran" : "Buat penawaran"}</DialogTitle>
          <DialogDescription>{quotation ? "Ubah isi penawaran ini." : "Surat penawaran lengkap: barang/jasa, syarat, dan data surat."}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2"><Label>Klien</Label><Select value={clientId} onValueChange={handleClientChange}><SelectTrigger className="w-full"><TriggerLabel text={selectedClientName} placeholder="Pilih klien" /></SelectTrigger><SelectContent>{clients.map((client) => <SelectItem key={client.id} value={String(client.id)}>{client.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2"><Label>Proyek (opsional)</Label><Select value={projectId} onValueChange={(value) => setProjectId(value ?? "none")}><SelectTrigger className="w-full"><TriggerLabel text={selectedProjectName} placeholder="Pilih proyek" /></SelectTrigger><SelectContent><SelectItem value="none">Tanpa proyek</SelectItem>{filteredProjects.map((project) => <SelectItem key={project.id} value={String(project.id)}>{project.name}{project.clientName ? ` — ${project.clientName}` : ""}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2"><Label>Cara bayar</Label><Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value ?? "CBD")}><SelectTrigger className="w-full"><TriggerLabel text={LABEL_BAYAR[paymentMethod] ?? paymentMethod} placeholder="Pilih opsi" /></SelectTrigger><SelectContent><SelectItem value="CBD">{LABEL_BAYAR.CBD}</SelectItem><SelectItem value="Term">{LABEL_BAYAR.Term}</SelectItem></SelectContent></Select></div>
            <div className="grid gap-2"><Label>Status</Label><Select value={status} onValueChange={(value) => setStatus(value ?? "Draft")}><SelectTrigger className="w-full"><TriggerLabel text={labelStatus(status)} placeholder="Pilih opsi" /></SelectTrigger><SelectContent><SelectItem value="Draft">{labelStatus("Draft")}</SelectItem><SelectItem value="Sent">{labelStatus("Sent")}</SelectItem><SelectItem value="Accepted">{labelStatus("Accepted")}</SelectItem><SelectItem value="Rejected">{labelStatus("Rejected")}</SelectItem></SelectContent></Select></div>
            <div className="grid gap-2">
              <Label>Masa berlaku</Label>
              <Select value={String(masaBerlaku)} onValueChange={(value) => { const hari = rapikanMasaBerlaku(value); setMasaBerlaku(hari); setTerms((t) => gantiHariDiSyarat(t, hari)); }}>
                <SelectTrigger className="w-full"><TriggerLabel text={`${masaBerlaku} hari`} placeholder="Pilih masa berlaku" /></SelectTrigger>
                <SelectContent>{PILIHAN_MASA_BERLAKU.map((hari) => <SelectItem key={hari} value={String(hari)}>{hari} hari</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Berlaku sampai {new Date(`${validUntil}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })} (maks {MASA_BERLAKU_MAKS} hari)</p>
            </div>
            <div className="grid gap-2"><Label>Pajak (%)</Label><Input type="number" min="0" step="0.01" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} placeholder="11" /></div>
          </div>

          <div className="rounded-xl border p-4 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Barang / jasa</h3><label className="flex items-center gap-2 mt-1 cursor-pointer"><input type="checkbox" className="rounded w-4 h-4 cursor-pointer" checked={pricesIncludeTax} onChange={(e) => setPricesIncludeTax(e.target.checked)} /><span className="text-sm text-muted-foreground font-medium">Harga jual & modal yang diisi sudah termasuk PPN</span></label></div><Button type="button" variant="outline" size="sm" onClick={() => setItems([...items, { description: "", qty: "1", unit: "Unit", unitPrice: "", unitCost: "", includeImage: false }])}>Tambah barang</Button></div><div className="grid gap-3">{computedItems.map((item, index) => (<div key={index} className="grid grid-cols-2 gap-3 rounded-lg border p-3 md:grid-cols-12"><div className="col-span-2 grid content-start gap-1.5 md:col-span-4"><Label>Nama barang/jasa + spesifikasi</Label><Textarea rows={4} value={item.description} onChange={(e) => setItems(items.map((row, i) => i === index ? { ...row, description: e.target.value } : row))} placeholder={"Contoh: SAMSUNG 75 inch 4K Smart TV\nSpesifikasi: ..."} /></div><div className="grid content-start gap-1.5 md:col-span-1"><Label>Qty</Label><Input type="number" value={item.qty} onChange={(e) => setItems(items.map((row, i) => i === index ? { ...row, qty: e.target.value } : row))} /></div><div className="grid content-start gap-1.5 md:col-span-1"><Label>Satuan</Label><Input value={item.unit} onChange={(e) => setItems(items.map((row, i) => i === index ? { ...row, unit: e.target.value } : row))} placeholder="Unit" /></div><div className="grid content-start gap-1.5 md:col-span-2"><Label>Harga jual</Label><RupiahInput value={item.unitPrice} onChange={(value) => setItems(items.map((row, i) => i === index ? { ...row, unitPrice: value } : row))} placeholder="5000000" /></div><div className="grid content-start gap-1.5 md:col-span-2"><Label>Modal</Label><RupiahInput value={item.unitCost} onChange={(value) => setItems(items.map((row, i) => i === index ? { ...row, unitCost: value } : row))} placeholder="4000000" /></div><div className="col-span-2 grid content-start gap-1.5 md:col-span-2"><Label>Margin barang</Label><div className={cn("text-sm font-medium p-2 rounded border", ((item.priceDpp - item.costDpp) * Number(item.qty || 0)) >= 0 ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700")}><span className="block">{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format((item.priceDpp - item.costDpp) * Number(item.qty || 0))}</span><span className="text-xs ml-1 opacity-70">{(((item.priceDpp - item.costDpp) / (item.priceDpp || 1)) * 100).toFixed(1)}%</span></div></div><div className="col-span-2 md:col-span-12 space-y-2 mt-2 pt-2 border-t"><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="rounded w-4 h-4" checked={item.includeImage || false} onChange={(e) => setItems(items.map((row, i) => i === index ? { ...row, includeImage: e.target.checked } : row))} /><span className="text-sm font-medium">Sertakan gambar (lampiran)</span></label>{item.includeImage && (<UnggahGambarBarang adaGambar={!!item.imageUrl} onSelesai={(url) => setItems((prev) => prev.map((r, i) => i === index ? { ...r, imageUrl: url } : r))} />)}</div><div className="col-span-2 md:col-span-12 flex justify-end"><Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setItems(items.length === 1 ? items : items.filter((_, i) => i !== index))}>Hapus barang</Button></div></div>))}</div><div className="rounded-lg border bg-muted/30 p-4 space-y-2 text-sm"><div className="flex justify-between"><span>Subtotal (harga jual)</span><span>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(subtotal)}</span></div><div className="flex justify-between text-orange-600 font-medium"><span>Total modal</span><span>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(totalCost)}</span></div><div className={cn("flex justify-between font-semibold", (subtotal - totalCost) >= 0 ? "text-green-600" : "text-red-600")}><span>Total margin</span><span>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(subtotal - totalCost)} ({((subtotal - totalCost) / (subtotal || 1) * 100).toFixed(1)}%)</span></div><div className="flex justify-between"><span>PPN ({normalizedTaxPercent}%)</span><span>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(taxAmount)}</span></div><div className="flex justify-between font-semibold text-base border-t pt-2 mt-2"><span>Total (termasuk PPN)</span><span>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(total)}</span></div></div></div>

          <details className="group rounded-xl border p-4 [&[open]>summary]:mb-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden"><span>Isi surat, syarat &amp; penanda tangan <span className="font-normal text-muted-foreground">(sudah terisi otomatis, ubah bila perlu)</span></span><span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-180">▾</span></summary><div className="space-y-4"><div className="grid gap-4 md:grid-cols-2"><div className="grid gap-2"><Label>Lampiran</Label><Input value={attachment} onChange={(e) => setAttachment(e.target.value)} placeholder="-" /></div><div className="grid gap-2"><Label>Perihal</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Surat Penawaran Smart TV" /></div><div className="grid gap-2"><Label>Kepada Yth.</Label><Input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Bapak Guntur Ayatulloh" /></div><div className="grid gap-2"><Label>Perusahaan penerima</Label><Input value={recipientCompany} onChange={(e) => setRecipientCompany(e.target.value)} placeholder="PT. Prasad" /></div><div className="grid gap-2 md:col-span-2"><Label>Alamat penerima</Label><Input value={recipientAddress} onChange={(e) => setRecipientAddress(e.target.value)} placeholder="Di tempat" /></div><div className="grid gap-2 md:col-span-2"><Label>Pembuka surat</Label><Textarea rows={4} value={introduction} onChange={(e) => setIntroduction(e.target.value)} /></div></div><h3 className="pt-2 font-semibold">Syarat &amp; penutup</h3><div className="grid gap-4 md:grid-cols-2"><div className="grid gap-2 md:col-span-2"><Label>Syarat & ketentuan</Label><Textarea rows={4} value={terms} onChange={(e) => setTerms(e.target.value)} /></div><div className="grid gap-2 md:col-span-2"><Label>Kalimat penutup</Label><Textarea rows={4} value={closingNote} onChange={(e) => setClosingNote(e.target.value)} /></div><KolomPenandaTangan p={ttd} /></div></div></details>


        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setOpen(false); if (quotation) onSelesai(); }}>Batal</Button>
          <Button disabled={loading || !clientId || total <= 0 || computedItems.some((item) => !item.description || item.amount <= 0)} onClick={() => kirim(async () => {
            if (!(await tanyaSimpan(quotation ? "Simpan perubahan penawaran?" : "Buat penawaran baru?"))) return;
            try {
              await send(quotation ? `/api/quotations/${quotation.id}` : "/api/quotations", quotation ? "PATCH" : "POST", { clientId, projectId: projectId === "none" ? null : projectId, taxPercent: normalizedTaxPercent, status, paymentMethod, validUntil, attachment, subject, recipientName, recipientCompany, recipientAddress, introduction, terms, closingNote, ...ttd.nilaiKirim, items: computedItems.map((item) => ({ description: item.description, qty: Number(item.qty || 0), unit: item.unit || "Unit", unitPrice: item.priceDpp, unitCost: item.costDpp, amount: item.amount, imageUrl: item.includeImage ? item.imageUrl : null })) });
              toast.success(quotation ? "Penawaran disimpan" : "Penawaran dibuat");
              setOpen(false);
              onSelesai();
              router.refresh();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Gagal simpan penawaran");
            }
          })}>{loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan penawaran"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const QuotationDialog = denganFormSegar(QuotationDialogForm, (p) => p.quotation ?? null);
