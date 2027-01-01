"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast, tanyaSimpan, konfirmasi } from "@/components/ui/notifikasi";

import { useKirimSekali } from "@/components/forms/form-segar";
import { MoneyInput } from "@/components/forms/money-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KolomPenandaTangan, usePenandaTangan } from "@/components/forms/pilih-penanda-tangan";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money";
import { labelStatus } from "@/lib/label-status";
import { hariIniLokal } from "@/lib/tanggal-lokal";

type ClientOption = {
  id: number;
  name: string;
};

type InvoiceOption = {
  id: number;
  code: string;
  clientId?: number;
  clientName?: string | null;
  total?: number;
  amountPaid?: number;
  outstanding?: number;
};

type PaymentAccountOption = {
  code: string;
  name: string;
};

type LeadDialogProps = {
  clients: ClientOption[];
};

type PaymentDialogProps = {
  clients: ClientOption[];
  invoices: InvoiceOption[];
  paymentAccounts?: PaymentAccountOption[];
};

async function postJson(url: string, body: Record<string, unknown>) {
  const kirimSekali = async (isi: Record<string, unknown>) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isi),
    });
    return { response, payload: await response.json().catch(() => ({})) };
  };
  let { response, payload } = await kirimSekali(body);
  // Server curiga ini data dobel: tanya dulu, baru kirim ulang dengan konfirmasi.
  if (response.status === 409 && payload.perluKonfirmasi) {
    if (!(await konfirmasi({ judul: "Sepertinya data ini sudah ada", pesan: payload.error, teksYa: "Tetap simpan" }))) throw new Error("Dibatalkan, tidak jadi disimpan");
    ({ response, payload } = await kirimSekali({ ...body, konfirmasiDobel: true }));
  }
  if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan ke server");
  return payload;
}

const formatRupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export function CreateLeadDialog({ clients }: LeadDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim } = useKirimSekali();
  const [clientId, setClientId] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [status, setStatus] = useState("New");

  const canSubmit = clientId && serviceName.trim();

  const reset = () => {
    setClientId("");
    setServiceName("");
    setEstimatedValue("");
    setStatus("New");
  };

  const handleSubmit = () => kirim(async () => {
    if (!(await tanyaSimpan("Tambah calon klien?"))) return;
    try {
      await postJson("/api/leads", { clientId, serviceName, estimatedValue, status });
      toast.success("Calon klien ditambahkan");
      setOpen(false);
      reset();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal nambah calon klien");
    }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="bg-primary hover:bg-primary/90 text-white rounded-lg px-4 gap-2 shadow-sm"><Plus className="size-4" /> Tambah calon klien</Button>} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tambah calon klien</DialogTitle>
          <DialogDescription>Catat klien yang lagi dijajaki.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Klien</Label>
            <Select value={clientId} onValueChange={(value) => setClientId(value ?? "")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih klien">{clients.find((c) => String(c.id) === clientId)?.name}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={String(client.id)}>{client.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Kebutuhan</Label>
            <Input value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="Contoh: pengadaan laptop kantor" />
          </div>
          <div className="grid gap-2">
            <Label>Perkiraan nilai</Label>
            <MoneyInput value={estimatedValue} onChange={setEstimatedValue} placeholder="850.000.000" />
          </div>
          <div className="grid gap-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(value) => setStatus(value ?? "New")}>
              <SelectTrigger className="w-full"><SelectValue>{(v: string) => labelStatus(v)}</SelectValue></SelectTrigger>
              <SelectContent>
                {["New", "Follow Up", "Negotiation", "Won", "Lost"].map((item) => (
                  <SelectItem key={item} value={item}>{labelStatus(item)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export type BawaanPembayaran = { amount?: number; date?: string; paymentAccountCode?: string; referenceCode?: string };

export function RecordPaymentDialog({
  clients,
  invoices,
  paymentAccounts = [],
  bawaan,
  tombol,
  onTersimpan,
}: PaymentDialogProps & { bawaan?: BawaanPembayaran; tombol?: React.ReactElement; onTersimpan?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Tanggal uang masuk ke rekening (lihat mutasi), bukan tanggal dicatat.
  const [tanggal, setTanggal] = useState(bawaan?.date ?? hariIniLokal());
  const { loading, kirim } = useKirimSekali();
  const [clientId, setClientId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [isPartial, setIsPartial] = useState(false);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentAccountCode, setPaymentAccountCode] = useState(bawaan?.paymentAccountCode ?? paymentAccounts[0]?.code ?? "1002");
  const [referenceCode, setReferenceCode] = useState(bawaan?.referenceCode ?? "");
  // Penanda tangan kwitansi (penerima uang) dipilih dari daftar user.
  const ttd = usePenandaTangan(open);

  // Invoices filtered by selected client — only unpaid/partial (already filtered in options API).
  const filteredInvoices = useMemo(
    () => invoices.filter((inv) => !clientId || String(inv.clientId ?? "") === clientId),
    [invoices, clientId],
  );

  const selectedInvoice = useMemo(
    () => filteredInvoices.find((inv) => String(inv.id) === invoiceId),
    [filteredInvoices, invoiceId],
  );

  // When invoice selected, auto-fill amount with outstanding balance.
  const handleInvoiceChange = (id: string | null) => {
    const safeId = id ?? "";
    setInvoiceId(safeId);
    setIsPartial(false);
    const inv = filteredInvoices.find((i) => String(i.id) === safeId);
    // Pilih tagihan dulu tanpa pilih klien? Klien diisi otomatis dari tagihannya.
    if (inv?.clientId && !clientId) setClientId(String(inv.clientId));
    if (bawaan?.amount && inv?.outstanding && bawaan.amount < inv.outstanding) {
      // Dari mutasi rekening: nominalnya sudah pasti; kalau kurang dari sisa berarti bayar sebagian.
      setIsPartial(true);
      setAmount(String(bawaan.amount));
    } else if (inv?.outstanding) {
      setAmount(String(inv.outstanding));
    } else {
      setAmount("");
    }
  };

  // When partial checkbox toggled OFF, reset amount to outstanding.
  const handlePartialToggle = (checked: boolean) => {
    setIsPartial(checked);
    if (!checked && selectedInvoice?.outstanding) {
      setAmount(String(selectedInvoice.outstanding));
    } else if (checked) {
      setAmount("");
    }
  };

  const parsedAmount = useMemo(() => parseMoneyInput(amount), [amount]);
  const maxAmount = selectedInvoice?.outstanding ?? 0;

  const reset = () => {
    setClientId("");
    setInvoiceId("");
    setIsPartial(false);
    setAmount("");
    setReferenceCode(bawaan?.referenceCode ?? "");
    setPaymentMethod("Bank Transfer");
    setPaymentAccountCode(bawaan?.paymentAccountCode ?? paymentAccounts[0]?.code ?? "1002");
    setTanggal(bawaan?.date ?? hariIniLokal());
  };

  const canSubmit = clientId && invoiceId && parsedAmount > 0 && Boolean(tanggal) &&
    (isPartial ? parsedAmount < maxAmount : parsedAmount === maxAmount || parsedAmount <= maxAmount);

  const handleSubmit = () => kirim(async () => {
    if (!isPartial && maxAmount > 0 && parsedAmount > maxAmount) {
      toast.error(`Jumlahnya lebih dari sisa tagihan (${formatRupiah(maxAmount)})`);
      return;
    }
    if (!(await tanyaSimpan("Catat pembayaran?", `Pembayaran ${formatRupiah(parsedAmount)} dicatat dan masuk ke jurnal.`))) return;
    try {
      await postJson("/api/payments", {
        clientId,
        invoiceId,
        amount,
        date: tanggal,
        paymentMethod,
        paymentAccountCode,
        referenceCode,
        ...ttd.nilaiKirim,
      });
      toast.success("Pembayaran dicatat");
      setOpen(false);
      reset();
      onTersimpan?.();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal nyatet pembayaran");
    }
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger render={tombol ?? <Button className="bg-primary hover:bg-primary/90 text-white rounded-lg px-4 gap-2 shadow-sm"><Plus className="size-4" /> Catat pembayaran</Button>} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Catat pembayaran masuk</DialogTitle>
          <DialogDescription>Yang muncul hanya tagihan yang belum lunas.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {/* Client */}
          <div className="grid gap-2">
            <Label>Klien</Label>
            <Select value={clientId} onValueChange={(v) => { setClientId(v ?? ""); setInvoiceId(""); setAmount(""); setIsPartial(false); }}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih klien">{clients.find((c) => String(c.id) === clientId)?.name}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={String(client.id)}>{client.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Invoice — only unpaid ones */}
          <div className="grid gap-2">
            <Label>Tagihan</Label>
            <Select value={invoiceId} onValueChange={handleInvoiceChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih tagihan (belum lunas)">
                  {filteredInvoices.find((inv) => String(inv.id) === invoiceId)?.code}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {filteredInvoices.length === 0 ? (
                  <div className="py-3 px-4 text-sm text-muted-foreground">Tidak ada tagihan yang belum lunas</div>
                ) : filteredInvoices.map((inv) => (
                  <SelectItem key={inv.id} value={String(inv.id)}>
                    <span className="font-medium">{inv.code}</span>
                    {inv.outstanding != null ? (
                      <span className="ml-2 text-xs text-muted-foreground">sisa {formatRupiah(inv.outstanding)}</span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Invoice detail box */}
            {selectedInvoice ? (
              <div className="rounded-lg border bg-muted/20 p-3 text-xs grid grid-cols-3 gap-2">
                <div>
                  <div className="text-muted-foreground uppercase">Total</div>
                  <div className="font-semibold">{formatRupiah(selectedInvoice.total ?? 0)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase">Terbayar</div>
                  <div className="font-semibold text-emerald-700">{formatRupiah(selectedInvoice.amountPaid ?? 0)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase">Sisa</div>
                  <div className="font-semibold text-amber-700">{formatRupiah(selectedInvoice.outstanding ?? 0)}</div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Partial payment toggle */}
          {selectedInvoice ? (
            <label className="flex items-center gap-3 cursor-pointer rounded-lg border border-dashed p-3 hover:bg-muted/20">
              <input
                type="checkbox"
                className="h-4 w-4 rounded"
                checked={isPartial}
                onChange={(e) => handlePartialToggle(e.target.checked)}
              />
              <div>
                <div className="text-sm font-medium">Bayar sebagian</div>
                <div className="text-xs text-muted-foreground">
                  Centang kalau yang dibayar kurang dari sisa tagihan.
                </div>
              </div>
            </label>
          ) : null}

          {/* Amount */}
          <div className="grid gap-2">
            <Label>
              Jumlah
              {!isPartial && maxAmount > 0 ? (
                <span className="ml-2 text-xs font-normal text-muted-foreground">(otomatis dari sisa tagihan)</span>
              ) : null}
            </Label>
            <MoneyInput
              value={amount}
              onChange={setAmount}
              placeholder={maxAmount > 0 ? String(maxAmount) : "65.000.000"}
              disabled={!isPartial && !!selectedInvoice}
            />
            {isPartial && maxAmount > 0 && parsedAmount >= maxAmount ? (
              <p className="text-xs text-rose-600">
                Bayar sebagian harus kurang dari sisa ({formatRupiah(maxAmount)}). Hapus centangnya kalau bayar lunas.
              </p>
            ) : null}
          </div>

          <div className="grid gap-2">
            <Label>Tanggal uang masuk</Label>
            <Input type="date" value={tanggal} max={hariIniLokal()} onChange={(e) => setTanggal(e.target.value)} />
            <p className="text-xs text-muted-foreground">Samakan dengan tanggal di mutasi rekening, supaya pembukuan per bulan cocok.</p>
          </div>

          {/* Payment account */}
          <div className="grid gap-2">
            <Label>Masuk ke akun</Label>
            <Select value={paymentAccountCode} onValueChange={(v) => setPaymentAccountCode(v ?? "1002")}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Pilih akun">{(v: string) => { const a = paymentAccounts.find((x) => x.code === v); return a ? `${a.code} - ${a.name}` : v; }}</SelectValue></SelectTrigger>
              <SelectContent>
                {paymentAccounts.map((account) => (
                  <SelectItem key={account.code} value={account.code}>{account.code} - {account.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Payment method */}
            <div className="grid gap-2">
              <Label>Cara bayar</Label>
              <Input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="Transfer bank (Mandiri)" />
            </div>

            {/* Reference */}
            <div className="grid gap-2">
              <Label>No. referensi / bukti transfer</Label>
              <Input value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} placeholder="TRX-INV-0099" />
            </div>
            <KolomPenandaTangan p={ttd} label="Penanda tangan kwitansi" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setOpen(false); reset(); }}>Batal</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || loading || (isPartial && parsedAmount >= maxAmount && maxAmount > 0)}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
