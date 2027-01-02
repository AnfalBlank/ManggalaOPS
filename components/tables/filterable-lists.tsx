"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Receipt, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

import { cocokKlien, opsiKlien, TableFilterBar } from "@/components/filters/table-filter-bar";
import { WhatsappReminderButton } from "@/components/invoices/whatsapp-reminder-button";
import { DownloadInvoiceLetterButton } from "@/components/pdf/download-invoice-letter-button";
import { DownloadKwitansiButton } from "@/components/pdf/download-kwitansi-button";
import { GenerateDeliveryFromInvoiceButton } from "@/components/pdf/generate-delivery-from-invoice-button";
import { Badge } from "@/components/ui/badge";
import { InlineStatusSelect } from "@/components/ui/inline-status-select";
import { Pagination, paginate } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LeadRowActions } from "@/components/forms/lead-row-actions";
import { InvoiceRowActions, PaymentRowActions } from "@/components/forms/invoice-payment-row-actions";
import { formatCurrency } from "@/lib/format";

const tgl = (d: string | Date | null | undefined) => (d ? format(new Date(d), "dd MMM yyyy", { locale: localeId }) : "-");
import type { InvoiceListItem, LeadListItem, PaymentListItem } from "@/lib/types";
import { labelStatus, namaProyek } from "@/lib/label-status";
import { isWithinPeriod, type FilterPeriod } from "@/lib/view-filters";
import { MenuAksi } from "@/components/ui/menu-aksi";
import { Button } from "@/components/ui/button";
import { konfirmasi, toast } from "@/components/ui/notifikasi";
import { PenagihanBadge } from "@/components/invoices/penagihan-badge";
import { PenagihanDialog } from "@/components/invoices/penagihan-dialog";
import { urlTtdUser } from "@/lib/ttd-user";

type ClientOption = { id: number; name: string };
type InvoiceOption = { id: number; code: string };
type DocumentSettings = { companyName?: string | null; companyEmail?: string | null; companyPhone?: string | null; companyAddress?: string | null; defaultSignatoryName?: string | null; defaultSignatoryTitle?: string | null; signatureImageUrl?: string | null; stampImageUrl?: string | null };

type TableFilterState = {
  initialQuery?: string;
  initialPeriod?: FilterPeriod;
  initialType?: string;
};

function useFilterState(filters?: TableFilterState) {
  const [query, setQuery] = useState(filters?.initialQuery ?? "");
  const [period, setPeriod] = useState<FilterPeriod>(filters?.initialPeriod ?? "all");
  const [type, setType] = useState(filters?.initialType ?? "all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [klien, setKlien] = useState("all");

  useEffect(() => {
    setQuery(filters?.initialQuery ?? "");
    setPeriod(filters?.initialPeriod ?? "all");
    setType(filters?.initialType ?? "all");
    setPage(1);
  }, [filters?.initialPeriod, filters?.initialQuery, filters?.initialType]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [query, period, type, pageSize, sort, klien]);

  return { query, setQuery, period, setPeriod, type, setType, page, setPage, pageSize, setPageSize, sort, setSort, klien, setKlien };
}

const leadStatusOptions = [
  { label: "Semua status", value: "all" },
  { label: labelStatus("New"), value: "New" },
  { label: labelStatus("Follow Up"), value: "Follow Up" },
  { label: labelStatus("Negotiation"), value: "Negotiation" },
  { label: labelStatus("Won"), value: "Won" },
  { label: labelStatus("Lost"), value: "Lost" },
];

const invoiceStatusOptions = [
  { label: "Semua status", value: "all" },
  { label: labelStatus("Unpaid"), value: "Unpaid" },
  { label: labelStatus("Partially Paid"), value: "Partially Paid" },
  { label: labelStatus("Paid"), value: "Paid" },
  { label: labelStatus("Overdue"), value: "Overdue" },
];

const LABEL_CARA_BAYAR: Record<string, string> = { Cash: "Tunai", Term: "Tempo" };
const labelCaraBayar = (m?: string | null) => (m ? LABEL_CARA_BAYAR[m] ?? m : "-");

const paymentMethodOptions = [
  { label: "Semua metode", value: "all" },
  { label: "Transfer", value: "Transfer" },
  { label: "Tunai", value: "Cash" },
  { label: "Giro", value: "Giro" },
  { label: "CBD", value: "CBD" },
  { label: "Tempo", value: "Term" },
];


export function FilterableLeadsTable({ leads, clients, filters }: { leads: LeadListItem[]; clients: ClientOption[]; filters?: TableFilterState }) {
  const { query, setQuery, period, setPeriod, type, setType, page, setPage, pageSize, setPageSize, sort, setSort, klien, setKlien } = useFilterState(filters);
  const pilihanKlien = useMemo(() => opsiKlien(leads), [leads]);

  const filtered = useMemo(
    () => {
      const searched = leads.filter((lead) => {
        const matchesQuery = `${lead.code} ${lead.clientName} ${lead.serviceName} ${lead.status} ${labelStatus(lead.status)}`.toLowerCase().includes(query.toLowerCase());
        const matchesPeriod = isWithinPeriod(lead.createdAt, period);
        const matchesType = type === "all" || lead.status === type;
        return matchesQuery && matchesPeriod && matchesType && cocokKlien(lead, klien);
      });
      return [...searched].sort((a, b) => sort === "newest" ? b.id - a.id : a.id - b.id);
    },
    [leads, period, query, type, sort, klien],
  );

  const paged = paginate(filtered, page, pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <TableFilterBar
            value={query}
            onChange={setQuery}
            placeholder="Cari calon klien..."
            periodValue={period}
            onPeriodChange={(value) => setPeriod(value as FilterPeriod)}
            typeValue={type}
            onTypeChange={setType}
            typeOptions={leadStatusOptions}
            clientValue={klien}
            onClientChange={setKlien}
            clientOptions={pilihanKlien}
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "newest" | "oldest")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm w-full sm:w-36"
        >
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
        </select>
      </div>
      <div className="w-full overflow-x-auto pb-4 md:rounded-xl md:border">
        <Table className="min-w-[880px] xl:min-w-0">
          <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-sm">
            <TableRow className="hover:bg-transparent">
              <TableHead>No.</TableHead>
              <TableHead>Klien</TableHead>
              <TableHead>Kontak</TableHead>
              <TableHead>Kebutuhan</TableHead>
              <TableHead className="text-right">Perkiraan nilai</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Tanggal</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((lead) => (
              <TableRow key={lead.id}>
                <TableCell>{lead.code}</TableCell>
                <TableCell>{lead.clientName}</TableCell>
                <TableCell>{lead.contactPerson ?? "-"}</TableCell>
                <TableCell>{lead.serviceName}</TableCell>
                <TableCell className="text-right">{formatCurrency(lead.estimatedValue)}</TableCell>
                <TableCell className="text-center">
                  <InlineStatusSelect
                    currentStatus={lead.status}
                    options={["New", "Follow Up", "Negotiation", "Won", "Lost"]}
                    endpoint={`/api/leads/${lead.id}/status`}
                  />
                </TableCell>
                <TableCell className="text-right">{tgl(lead.createdAt)}</TableCell>
                <TableCell className="text-right"><MenuAksi><LeadRowActions row={lead} clients={clients} /></MenuAksi></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}

export function FilterableInvoicesTable({
  invoices,
  clients,
  settings,
  filters,
  tautan = { penawaran: false, po: false },
}: {
  invoices: InvoiceListItem[];
  clients: ClientOption[];
  settings: DocumentSettings;
  filters?: TableFilterState;
  tautan?: { penawaran: boolean; po: boolean };
}) {
  const { query, setQuery, period, setPeriod, type, setType, page, setPage, pageSize, setPageSize, sort, setSort, klien, setKlien } = useFilterState(filters);
  const pilihanKlien = useMemo(() => opsiKlien(invoices), [invoices]);
  const router = useRouter();
  // Pilih beberapa tagihan (yang belum ada pembayarannya) untuk dihapus sekaligus, mis. tagihan yang tidak sengaja terbit dari penawaran.
  const [dipilih, setDipilih] = useState<Set<number>>(new Set());
  const [menghapus, setMenghapus] = useState(false);
  const bisaDipilih = (i: InvoiceListItem) => !(i.amountPaid > 0);
  const tandai = (id: number, ya: boolean) => setDipilih((s) => { const b = new Set(s); if (ya) b.add(id); else b.delete(id); return b; });

  const hapusTerpilih = async () => {
    const daftar = invoices.filter((i) => dipilih.has(i.id));
    const total = daftar.reduce((t, i) => t + i.total, 0);
    const setuju = await konfirmasi({
      judul: `Hapus ${daftar.length} tagihan?`,
      pesan: `Total ${formatCurrency(total)}. Tagihan dan jurnalnya dihapus permanen; surat jalan yang terhubung tetap ada tapi dilepas. Tagihan yang sudah ada pembayarannya atau bulannya sudah ditutup buku akan dilewati.`,
      teksYa: "Hapus",
      bahaya: true,
    });
    if (!setuju) return;
    setMenghapus(true);
    let berhasil = 0;
    const gagal: string[] = [];
    for (const i of daftar) {
      const res = await fetch(`/api/invoices/${i.id}`, { method: "DELETE" });
      if (res.ok) berhasil += 1;
      else {
        const data = await res.json().catch(() => ({}));
        gagal.push(`${i.code}: ${data.error ?? "gagal"}`);
      }
    }
    setMenghapus(false);
    setDipilih(new Set());
    if (berhasil) toast.success(`${berhasil} tagihan dihapus`);
    if (gagal.length) toast.error(`${gagal.length} tagihan tidak bisa dihapus`, { description: gagal.slice(0, 5).join("\n") });
    router.refresh();
  };

  const filtered = useMemo(
    () => {
      const searched = invoices.filter((invoice) => {
        const matchesQuery = `${invoice.code} ${invoice.kodeLama ?? ""} ${invoice.clientName} ${invoice.projectName ?? ""} ${invoice.quotationCode ?? ""} ${invoice.clientPoNumber ?? ""} ${invoice.status} ${labelStatus(invoice.status)}`.toLowerCase().includes(query.toLowerCase());
        const matchesPeriod = isWithinPeriod(invoice.date, period);
        const matchesType = type === "all" || invoice.status === type;
        return matchesQuery && matchesPeriod && matchesType && cocokKlien(invoice, klien);
      });
      return [...searched].sort((a, b) => sort === "newest" ? b.id - a.id : a.id - b.id);
    },
    [invoices, period, query, type, sort, klien],
  );

  const paged = paginate(filtered, page, pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <TableFilterBar
            value={query}
            onChange={setQuery}
            placeholder="Cari tagihan..."
            periodValue={period}
            onPeriodChange={(value) => setPeriod(value as FilterPeriod)}
            typeValue={type}
            onTypeChange={setType}
            typeOptions={invoiceStatusOptions}
            clientValue={klien}
            onClientChange={setKlien}
            clientOptions={pilihanKlien}
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "newest" | "oldest")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm w-full sm:w-36"
        >
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
        </select>
      </div>
      {dipilih.size > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm">
          <span>
            <b>{dipilih.size}</b> tagihan dipilih · {formatCurrency(invoices.filter((i) => dipilih.has(i.id)).reduce((t, i) => t + i.total, 0))}
          </span>
          <Button size="sm" variant="destructive" className="gap-1.5" disabled={menghapus} onClick={hapusTerpilih}>
            {menghapus ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Hapus tagihan terpilih ({dipilih.size})
          </Button>
          <Button size="sm" variant="ghost" disabled={menghapus} onClick={() => setDipilih(new Set())}>Batal pilih</Button>
        </div>
      ) : null}
      <div className="w-full overflow-x-auto pb-4 md:rounded-xl md:border">
        <Table className="min-w-[980px] xl:min-w-0">
          <TableHeader className="bg-slate-50 sticky top-0 z-10">
            <TableRow>
              <TableHead className="w-8">
                <input
                  type="checkbox"
                  aria-label="Pilih semua tagihan di halaman ini yang belum ada pembayarannya"
                  title="Pilih semua di halaman ini (yang belum ada pembayarannya)"
                  className="size-4 accent-primary"
                  checked={paged.filter(bisaDipilih).map((i) => i.id).length > 0 && paged.filter(bisaDipilih).map((i) => i.id).every((id) => dipilih.has(id))}
                  onChange={(e) => setDipilih((s) => { const b = new Set(s); for (const id of paged.filter(bisaDipilih).map((i) => i.id)) { if (e.target.checked) b.add(id); else b.delete(id); } return b; })}
                />
              </TableHead>
              <TableHead>No. tagihan</TableHead>
              <TableHead>Klien & proyek</TableHead>
              <TableHead>Tanggal</TableHead>
              <TableHead className="text-right">Sudah dibayar</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((invoice) => (
              <TableRow key={invoice.id} className={dipilih.has(invoice.id) ? "bg-rose-50/60" : undefined}>
                <TableCell className="w-8">
                  {bisaDipilih(invoice) ? (
                    <input type="checkbox" aria-label={`Pilih tagihan ${invoice.code}`} className="size-4 accent-primary" checked={dipilih.has(invoice.id)} onChange={(e) => tandai(invoice.id, e.target.checked)} />
                  ) : null}
                </TableCell>
                <TableCell>
                  {invoice.code}
                  {invoice.quotationCode ? (
                    <div className="text-xs text-muted-foreground">
                      Penawaran{" "}
                      {tautan.penawaran ? (
                        <Link href={`/quotations?q=${encodeURIComponent(invoice.quotationCode)}`} className="font-medium text-primary underline underline-offset-2">
                          {invoice.quotationCode}
                        </Link>
                      ) : (
                        <span className="font-medium">{invoice.quotationCode}</span>
                      )}
                    </div>
                  ) : null}
                  {invoice.clientPoId && invoice.clientPoNumber ? (
                    <div className="text-xs text-muted-foreground">
                      PO{" "}
                      {tautan.po ? (
                        <Link href={`/po/${invoice.clientPoId}`} className="font-medium text-primary underline underline-offset-2">
                          {invoice.clientPoNumber}
                        </Link>
                      ) : (
                        <span className="font-medium">{invoice.clientPoNumber}</span>
                      )}
                    </div>
                  ) : null}
                </TableCell>
                <TableCell>{invoice.clientName}<div className="text-xs text-muted-foreground">{namaProyek(invoice.projectName)}</div></TableCell>
                <TableCell>{tgl(invoice.date)}<div className="text-xs text-muted-foreground">Jatuh tempo {tgl(invoice.dueDate)}</div></TableCell>
                <TableCell className="text-right">{invoice.amountPaid ? formatCurrency(invoice.amountPaid) : "-"}</TableCell>
                <TableCell className="text-right">{formatCurrency(invoice.total)}</TableCell>
                <TableCell className="text-center">
                  <Badge className={
                    invoice.status === "Paid" ? "bg-emerald-100 text-emerald-700 border-none" :
                    invoice.status === "Overdue" ? "bg-rose-100 text-rose-700 border-none" :
                    invoice.status === "Partially Paid" ? "bg-amber-100 text-amber-700 border-none" :
                    "bg-slate-100 text-slate-700 border-none"
                  }>{labelStatus(invoice.status)}</Badge>
                  <PenagihanBadge ringkasan={invoice.penagihan} lunas={invoice.status === "Paid"} />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <DownloadInvoiceLetterButton payload={{ id: invoice.code, client: invoice.clientName, project: namaProyek(invoice.projectName), date: invoice.date ? new Date(invoice.date) : new Date(), dueDate: invoice.dueDate ? new Date(invoice.dueDate) : null, companyName: settings.companyName, companyEmail: settings.companyEmail, companyPhone: settings.companyPhone, companyAddress: settings.companyAddress, paymentMethod: invoice.paymentMethod, attachment: invoice.attachment, subject: invoice.subject, recipientName: invoice.recipientName, recipientCompany: invoice.recipientCompany, recipientAddress: invoice.recipientAddress, introduction: invoice.introduction, terms: invoice.terms, closingNote: invoice.closingNote, signatoryName: invoice.signatoryName || settings.defaultSignatoryName, signatoryTitle: invoice.signatoryTitle || settings.defaultSignatoryTitle, signatureImageUrl: invoice.signatoryUserId ? urlTtdUser(invoice.signatoryUserId) : settings.signatureImageUrl, stampImageUrl: settings.stampImageUrl, items: invoice.items, subtotal: invoice.subtotal, ppn: invoice.tax, total: invoice.total, amountPaid: invoice.amountPaid, outstandingAmount: invoice.outstandingAmount, status: invoice.status, clientPoNumber: invoice.clientPoNumber ?? null }} />
                    <MenuAksi>
                    {invoice.status !== "Paid" ? <PenagihanDialog invoiceId={invoice.id} nomor={invoice.code} /> : null}
                    <GenerateDeliveryFromInvoiceButton invoiceId={invoice.id} />
                    <WhatsappReminderButton
                      invoice={{
                        id: invoice.id,
                        code: invoice.code,
                        clientName: invoice.clientName,
                        clientPhone: invoice.clientPhone,
                        total: invoice.total,
                        amountPaid: invoice.amountPaid,
                        outstandingAmount: invoice.outstandingAmount,
                        dueDate: invoice.dueDate,
                        status: invoice.status,
                        paymentMethod: invoice.paymentMethod,
                        recipientName: invoice.recipientName,
                      }}
                      company={{
                        name: settings.companyName ?? "PT. Manggala Utama Indonesia",
                        phone: settings.companyPhone,
                        email: settings.companyEmail,
                      }}
                    />
                    {invoice.amountPaid > 0 ? (
                      // Kwitansi 1 nomor per pembayaran: dicetak dari menu Pembayaran, bukan gabungan per tagihan.
                      <Link
                        href={`/payments?q=${encodeURIComponent(invoice.code)}`}
                        title="Kwitansi (per pembayaran)"
                      >
                        <Receipt className="size-4 text-emerald-600" /> Kwitansi
                      </Link>
                    ) : null}
                    <InvoiceRowActions row={invoice} clients={clients} />
                    </MenuAksi>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}

export function FilterablePaymentsTable({ payments, clients, invoices, settings, filters }: { payments: PaymentListItem[]; clients: ClientOption[]; invoices: InvoiceOption[]; settings: DocumentSettings; filters?: TableFilterState }) {
  const { query, setQuery, period, setPeriod, type, setType, page, setPage, pageSize, setPageSize, sort, setSort, klien, setKlien } = useFilterState(filters);
  const pilihanKlien = useMemo(() => opsiKlien(payments), [payments]);

  const filtered = useMemo(
    () => {
      const searched = payments.filter((payment) => {
        const matchesQuery = `${payment.code} ${payment.kodeLama ?? ""} ${payment.clientName} ${payment.invoiceCode} ${payment.invoiceKodeLama ?? ""} ${payment.paymentMethod ?? ""}`.toLowerCase().includes(query.toLowerCase());
        const matchesPeriod = isWithinPeriod(payment.date, period);
        const matchesType = type === "all" || (payment.paymentMethod ?? "").toLowerCase() === type.toLowerCase();
        return matchesQuery && matchesPeriod && matchesType && cocokKlien(payment, klien);
      });
      return [...searched].sort((a, b) => sort === "newest" ? b.id - a.id : a.id - b.id);
    },
    [payments, period, query, type, sort, klien],
  );

  const paged = paginate(filtered, page, pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <TableFilterBar
            value={query}
            onChange={setQuery}
            placeholder="Cari pembayaran..."
            periodValue={period}
            onPeriodChange={(value) => setPeriod(value as FilterPeriod)}
            typeValue={type}
            onTypeChange={setType}
            typeOptions={paymentMethodOptions}
            clientValue={klien}
            onClientChange={setKlien}
            clientOptions={pilihanKlien}
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "newest" | "oldest")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm w-full sm:w-36"
        >
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
        </select>
      </div>
      <div className="w-full overflow-x-auto pb-4 md:rounded-xl md:border">
        <Table className="min-w-[920px] xl:min-w-0">
          <TableHeader className="bg-slate-50 sticky top-0 z-10">
            <TableRow>
              <TableHead>No. kwitansi</TableHead>
              <TableHead>Klien</TableHead>
              <TableHead>Tagihan</TableHead>
              <TableHead>Cara bayar</TableHead>
              <TableHead>Ke akun</TableHead>
              <TableHead className="text-right">Jumlah</TableHead>
              <TableHead className="text-right">Tanggal</TableHead>
              <TableHead className="text-center">Kwitansi</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>{payment.code}</TableCell>
                <TableCell>{payment.clientName}</TableCell>
                <TableCell>{payment.invoiceCode}</TableCell>
                <TableCell>{labelCaraBayar(payment.paymentMethod)}</TableCell>
                <TableCell>{payment.paymentAccountCode ?? "-"}</TableCell>
                <TableCell className="text-right">{formatCurrency(payment.amount)}</TableCell>
                <TableCell className="text-right">{tgl(payment.date)}</TableCell>
                <TableCell className="text-center"><DownloadKwitansiButton payload={{ id: payment.code, client: payment.clientName, amount: payment.amount, description: `Pembayaran tagihan ${payment.invoiceCode}`, companyName: settings.companyName, companyEmail: settings.companyEmail, companyPhone: settings.companyPhone, companyAddress: settings.companyAddress, signatoryName: payment.signatoryName || settings.defaultSignatoryName, signatoryTitle: payment.signatoryTitle || settings.defaultSignatoryTitle, signatureImageUrl: payment.signatoryUserId ? urlTtdUser(payment.signatoryUserId) : settings.signatureImageUrl, stampImageUrl: settings.stampImageUrl }} /></TableCell>
                <TableCell className="text-right"><MenuAksi><PaymentRowActions row={payment} clients={clients} invoices={invoices} /></MenuAksi></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
