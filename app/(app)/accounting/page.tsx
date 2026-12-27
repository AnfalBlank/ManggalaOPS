import { RoleGuard } from "@/components/auth/guard";
import { AccountingDetailedReports } from "@/components/accounting/accounting-detailed-reports";
import { ExecutiveFinancialReport } from "@/components/accounting/executive-financial-report";
import { AccountingFinancialReport } from "@/components/accounting/accounting-financial-report";
import { AccountingOverview } from "@/components/accounting/accounting-overview";
import { AccountingTaxReport } from "@/components/accounting/accounting-tax-report";
import { EksporCoretax } from "@/components/accounting/ekspor-coretax";
import { OpeningBalancePanel } from "@/components/accounting/opening-balance-panel";
import { TabAkuntansi } from "@/components/accounting/tab-akuntansi";
import { PageHeader } from "@/components/layout/page-header";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { ErrorState } from "@/components/ui/state";
import { getAccountingOverviewData } from "@/lib/admin-data";
import { buildFinancialSummary } from "@/lib/accounting-summary";
import { getAccountMapping } from "@/lib/account-mapping";
import { getExpenses, getInvoices } from "@/lib/data";
import { getOpeningBalance } from "@/lib/opening-balance";
import { pesanError } from "@/lib/pesan-error";

export default async function AccountingPage({ searchParams }: { searchParams?: Promise<{ q?: string; period?: string; type?: string; tab?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [data, invoices, expenses, openingBalance, mapping] = await Promise.all([getAccountingOverviewData(), getInvoices(), getExpenses(), getOpeningBalance(), getAccountMapping()]);

    const taxRows = [
      ...invoices.map((invoice) => ({ date: invoice.date ?? "", source: invoice.code, client: invoice.clientName, dpp: invoice.subtotal, ppn: invoice.tax, total: invoice.total, type: "PPN Keluaran" as const })),
      ...expenses
        .filter((expense) => (expense.taxAmount ?? 0) > 0)
        .map((expense) => ({ date: expense.date ?? "", source: `EXP-${String(expense.id).padStart(4, "0")}`, client: expense.description, dpp: expense.baseAmount ?? expense.amount, ppn: expense.taxAmount ?? 0, total: expense.amount, type: "PPN Masukan" as const })),
    ].filter((row) => row.date);

    const financialSummary = buildFinancialSummary(data.accounts, mapping);

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "finance"]}>
          <PageHeader title="Akuntansi" description="Saldo awal, laporan keuangan, daftar akun, jurnal, dan laporan pajak." />

          <TabAkuntansi
            awal={params.tab ?? (params.q || params.period || params.type ? "jurnal" : undefined)}
            tabs={[
              {
                kode: "ringkasan",
                label: "Ringkasan",
                isi: (
                  <>
                    <ExecutiveFinancialReport />
                    <AccountingFinancialReport summary={financialSummary} periodLabel="sampai hari ini" />
                  </>
                ),
              },
              {
                kode: "jurnal",
                label: "Jurnal & akun",
                isi: (
                  <AccountingOverview
                    accounts={data.accounts}
                    nomorTagihan={Object.fromEntries(invoices.map((inv) => [String(inv.id), inv.code]))}
                    entries={data.entries as { id: number; date: Date; description: string; accountCode: string; debit: number | null; credit: number | null }[]}
                    filters={{ initialQuery: params.q, initialPeriod: (params.period as "all" | "30d" | "month" | "year") ?? "all", initialType: params.type ?? "all" }}
                  />
                ),
              },
              { kode: "rinci", label: "Laporan rinci", isi: <AccountingDetailedReports accounts={data.accounts} /> },
              { kode: "pajak", label: "Pajak (PPN)", isi: (<><AccountingTaxReport rows={taxRows} /><EksporCoretax /></>) },
              { kode: "saldo-awal", label: "Saldo awal", isi: <OpeningBalancePanel initial={openingBalance} mapping={mapping} /> },
            ]}
          />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat akuntansi" description={pesanError(error, "Ada error saat memuat data akuntansi.")} />
      </PageWrapper>
    );
  }
}
