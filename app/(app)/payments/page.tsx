import { Banknote, ShieldCheck } from "lucide-react";

import { ClickableStatCard } from "@/components/cards/clickable-stat-card";
import { RecordPaymentDialog } from "@/components/forms/crud-dialogs";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { FilterablePaymentsTable } from "@/components/tables/filterable-lists";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { getInvoices, getPayments } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { getClientOptions, getInvoiceOptions, getPaymentAccountOptions } from "@/lib/options";
import { getAppSettings } from "@/lib/settings";
import { BarisKpi } from "@/components/cards/baris-kpi";
import { pesanError } from "@/lib/pesan-error";

export default async function PaymentsPage({ searchParams }: { searchParams?: Promise<{ q?: string; period?: string; type?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [payments, clients, settings, invoiceRows, paymentAccounts, unpaidInvoices] = await Promise.all([
      getPayments(),
      getClientOptions(),
      getAppSettings(),
      getInvoices(),
      getPaymentAccountOptions(),
      // Form catat pembayaran butuh tagihan yang belum lunas + total/terbayar/sisa-nya.
      getInvoiceOptions(),
    ]);
    // Semua tagihan (termasuk yang lunas) tetap dipakai di tabel, buat ubah pembayaran lama.
    const invoices = invoiceRows.map((invoice) => ({ id: invoice.id, code: invoice.code, clientId: invoice.clientId, clientName: invoice.clientName }));
    const totalPayments = payments.length;
    const totalValueReceived = payments.reduce((acc, curr) => acc + curr.amount, 0);

    return (
      <PageWrapper>
        <PageHeader title="Pembayaran masuk" description={<>Catat uang yang masuk dari klien dan cetak kwitansinya.</>} actions={<RecordPaymentDialog clients={clients} invoices={unpaidInvoices} paymentAccounts={paymentAccounts} />} />

        <BarisKpi kolom={3} className="mb-6">
          <ClickableStatCard href="/payments" title="Jumlah pembayaran" value={totalPayments} hint="Lihat semua pembayaran" icon={<Banknote className="size-5" />} accentClassName="bg-emerald-50 text-emerald-600" />
          <div className="md:col-span-2">
            <ClickableStatCard href="/payments?period=month" title="Total uang diterima" value={formatCurrency(totalValueReceived)} hint="Semua waktu (klik: bulan ini)" icon={<ShieldCheck className="size-5" />} accentClassName="bg-blue-50 text-blue-600" />
          </div>
        </BarisKpi>

        <div className="surface p-4 md:p-5">
          {payments.length === 0 ? (
            <EmptyState
              title="Belum ada pembayaran"
              description="Belum ada pembayaran yang dicatat. Begitu pembayaran dicatat, datanya muncul di sini."
            />
          ) : (
            <FilterablePaymentsTable payments={payments} clients={clients} invoices={invoices} settings={{ companyName: settings.companyName, companyEmail: settings.companyEmail, companyPhone: settings.companyPhone, companyAddress: settings.companyAddress, defaultSignatoryName: settings.defaultSignatoryName, defaultSignatoryTitle: settings.defaultSignatoryTitle, signatureImageUrl: settings.signatureImageUrl, stampImageUrl: settings.stampImageUrl }} filters={{ initialQuery: params.q, initialPeriod: (params.period as "all" | "30d" | "month" | "year") ?? "all", initialType: params.type ?? "all" }} />
          )}
        </div>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Gagal memuat pembayaran"
          description={pesanError(error, "Ada error saat membaca data pembayaran.")}
        />
      </PageWrapper>
    );
  }
}
