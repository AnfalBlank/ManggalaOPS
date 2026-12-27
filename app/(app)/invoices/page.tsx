import { AlertCircle, Banknote, FileCheck, Landmark } from "lucide-react";

import { ClickableStatCard } from "@/components/cards/clickable-stat-card";
import { InvoiceDialog } from "@/components/forms/invoice-dialogs";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { FilterableInvoicesTable } from "@/components/tables/filterable-lists";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { getInvoices } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { getClientOptions } from "@/lib/options";
import { getClientPoList } from "@/lib/po";
import { canAccessPath } from "@/lib/role-access";
import { getCurrentUser } from "@/lib/session-auth";
import type { AppRole } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import type { InvoiceListItem } from "@/lib/types";
import { BarisKpi } from "@/components/cards/baris-kpi";
import { pesanError } from "@/lib/pesan-error";
import { getRingkasanPenagihan } from "@/lib/penagihan";

export default async function InvoicesPage({ searchParams }: { searchParams?: Promise<{ q?: string; period?: string; type?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [invoiceRows, clients, settings, poList, user] = await Promise.all([getInvoices(), getClientOptions(), getAppSettings(), getClientPoList(), getCurrentUser()]);
    const role = (user?.role ?? null) as AppRole | null;
    const tautan = { penawaran: canAccessPath(role, "/quotations"), po: canAccessPath(role, "/po") };
    // PO klien yang masih ada sisa nilai belum ditagih: tagihannya sebaiknya dibikin dari halaman PO.
    const poTerbuka = poList
      .filter((po) => !po.selesai && !po.closedAt && (po.value <= 0 || po.ditagih < po.value - 1))
      .map((po) => ({ id: po.id, poNumber: po.poNumber, clientId: po.clientId }));
    // Ringkasan penagihan (janji bayar, termin berikutnya) untuk badge di daftar. Gagal = daftar tetap tampil tanpa badge.
    const belumLunas = invoiceRows.filter((r) => r.status !== "Paid");
    const ringkasan = await getRingkasanPenagihan(belumLunas.map((r) => r.id), new Map(belumLunas.map((r) => [r.id, r.amountPaid]))).catch(() => new Map());
    const invoices = (invoiceRows as InvoiceListItem[]).map((r) => (ringkasan.has(r.id) ? { ...r, penagihan: ringkasan.get(r.id) } : r));
    const totalInvoices = invoices.length;
    const totalValue = invoices.reduce((acc, curr) => acc + curr.total, 0);
    const totalPaid = invoices.reduce((acc, curr) => acc + curr.amountPaid, 0);
    const unpaidValue = invoices.reduce((acc, curr) => acc + curr.outstandingAmount, 0);

    return (
      <PageWrapper>
        <PageHeader title="Tagihan" description={<>Buat tagihan ke klien dan pantau mana yang belum dibayar.</>} actions={<InvoiceDialog clients={clients} poTerbuka={poTerbuka} />} />

        <BarisKpi kolom={4} className="mb-6">
          <ClickableStatCard href="/invoices" title="Jumlah tagihan" value={totalInvoices} hint="Lihat semua tagihan" icon={<FileCheck className="size-5" />} accentClassName="bg-blue-50 text-blue-600" />
          <ClickableStatCard href="/invoices?period=year" title="Nilai tagihan terbit" value={formatCurrency(totalValue)} hint="Semua tagihan (klik: tahun ini)" icon={<Landmark className="size-5" />} accentClassName="bg-sky-50 text-sky-600" />
          <ClickableStatCard href="/invoices?type=Paid" title="Sudah dibayar" value={formatCurrency(totalPaid)} hint="Lihat tagihan lunas" icon={<Banknote className="size-5" />} accentClassName="bg-emerald-50 text-emerald-600" />
          <ClickableStatCard href="/finance" title="Belum dibayar" value={formatCurrency(unpaidValue)} hint="Lihat daftar piutang" icon={<AlertCircle className="size-5" />} accentClassName="bg-rose-50 text-rose-600" />
        </BarisKpi>

        <div className="surface p-4 md:p-5">
          {invoices.length === 0 ? (
            <EmptyState
              title="Belum ada tagihan"
              description="Belum ada tagihan yang dibuat. Begitu tagihan dibuat, datanya muncul di sini."
            />
          ) : (
            <FilterableInvoicesTable invoices={invoices} clients={clients} tautan={tautan} settings={{ companyName: settings.companyName, companyEmail: settings.companyEmail, companyPhone: settings.companyPhone, companyAddress: settings.companyAddress, defaultSignatoryName: settings.defaultSignatoryName, defaultSignatoryTitle: settings.defaultSignatoryTitle, signatureImageUrl: settings.signatureImageUrl, stampImageUrl: settings.stampImageUrl }} filters={{ initialQuery: params.q, initialPeriod: (params.period as "all" | "30d" | "month" | "year") ?? "all", initialType: params.type ?? "all" }} />
          )}
        </div>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Gagal memuat tagihan"
          description={pesanError(error, "Ada error saat membaca data tagihan.")}
        />
      </PageWrapper>
    );
  }
}
