import { RoleGuard } from "@/components/auth/guard";
import { CreateExpenseDialog } from "@/components/forms/expense-dialogs";
import { FinanceOverview } from "@/components/finance/finance-overview";
import { PanelUtangSupplier } from "@/components/finance/panel-utang-supplier";
import { RingkasanKeuangan } from "@/components/finance/ringkasan-keuangan";
import { PageHeader } from "@/components/layout/page-header";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { FinanceExportButton } from "@/components/reports/finance-export-button";
import { ErrorState } from "@/components/ui/state";
import { getFinanceOverviewData } from "@/lib/admin-data";
import { labelKategori } from "@/lib/expense-categories";
import { labelStatus } from "@/lib/label-status";
import { bacaPeriode, getRingkasanKeuangan } from "@/lib/ringkasan-keuangan";
import { pesanError } from "@/lib/pesan-error";
import { getUtangSupplier } from "@/lib/utang-supplier";

export default async function FinancePage({ searchParams }: { searchParams?: Promise<{ q?: string; period?: string; type?: string; periode?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [data, ringkasan, utang] = await Promise.all([getFinanceOverviewData(), getRingkasanKeuangan(bacaPeriode(params.periode)), getUtangSupplier().catch(() => null)]);

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "finance"]}>
          <PageHeader
            title="Kas & pengeluaran"
            description="Uang masuk dari klien, uang keluar buat biaya, dan tagihan yang belum dibayar."
            actions={<>
              <FinanceExportButton rows={data.recentExpenses.map((expense) => ({ date: new Date(expense.date).toISOString().slice(0, 10), category: labelKategori(expense.category), description: expense.description, amount: expense.amount, status: labelStatus(expense.status) }))} />
              <CreateExpenseDialog paymentAccounts={data.paymentAccounts} projects={data.projects} poKlien={data.poKlien} poSupplier={data.poSupplier} suppliers={data.suppliers} />
            </>}
          />

          <RingkasanKeuangan data={ringkasan} />

          {utang ? (
            <PanelUtangSupplier data={utang} dialog={{ paymentAccounts: data.paymentAccounts, projects: data.projects, poKlien: data.poKlien, poSupplier: data.poSupplier, suppliers: data.suppliers }} />
          ) : null}

          <FinanceOverview
            recentExpenses={data.recentExpenses}
            paymentAccounts={data.paymentAccounts}
            projects={data.projects}
            poKlien={data.poKlien}
            poSupplier={data.poSupplier}
            suppliers={data.suppliers}
            filters={{ initialQuery: params.q, initialPeriod: (params.period as "all" | "30d" | "month" | "year") ?? "all", initialType: params.type ?? "all" }}
          />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat halaman Keuangan" description={pesanError(error, "Ada error saat memuat data keuangan.")} />
      </PageWrapper>
    );
  }
}
