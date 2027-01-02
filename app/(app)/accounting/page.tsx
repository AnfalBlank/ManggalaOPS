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
import { PanelArusKas } from "@/components/accounting/panel-arus-kas";
import { PanelRekonsiliasi } from "@/components/accounting/panel-rekonsiliasi";
import { PanelTutupBuku } from "@/components/accounting/panel-tutup-buku";
import { DaftarTransaksiKas } from "@/components/accounting/daftar-transaksi-kas";
import { getFinanceOverviewData } from "@/lib/admin-data";
import { hitungArusKas, periodeSekarang } from "@/lib/arus-kas";
import { daftarAkunKasBank, semuaAkun } from "@/lib/kas-bank";
import { getClientOptions, getInvoiceOptions, getPaymentAccountOptions } from "@/lib/options";
import { batasTutupBuku, daftarPeriodeTertutup, geserPeriode, labelPeriode } from "@/lib/periode-kunci";
import { migrasiPembukuanSiap } from "@/lib/rekonsiliasi";
import { getCurrentUser } from "@/lib/session-auth";
import { daftarTransaksiKas } from "@/lib/transaksi-kas";
import { daftarInvestasi, migrasiInvestasiSiap } from "@/lib/investasi";
import { getAppSettings } from "@/lib/settings";
import { PanelInvestasi } from "@/components/accounting/panel-investasi";
import { riwayatTutupBuku } from "@/lib/tutup-buku";
import { keTanggalLokal } from "@/lib/tanggal-lokal";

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

    // Pembukuan bulanan (0031): rekonsiliasi bank, arus kas, tutup buku.
    const sekarang = periodeSekarang();
    const bulanLalu = geserPeriode(sekarang, -1);
    const [siap, siapInvestasi] = await Promise.all([migrasiPembukuanSiap(), migrasiInvestasiSiap()]);
    const [kasBank, akunSemua, clients, invoiceOpsi, akunBayar, keuangan, arus, riwayat, batas, tertutup, user, transaksiKas] = await Promise.all([
      daftarAkunKasBank(),
      semuaAkun(),
      getClientOptions(),
      getInvoiceOptions(),
      getPaymentAccountOptions(),
      getFinanceOverviewData(),
      hitungArusKas(sekarang, 12),
      riwayatTutupBuku(),
      batasTutupBuku(),
      daftarPeriodeTertutup(),
      getCurrentUser(),
      siap && siapInvestasi ? daftarTransaksiKas(100) : Promise.resolve([]),
    ]);
    const [investasi, setelan] = await Promise.all([siapInvestasi ? daftarInvestasi() : Promise.resolve([]), getAppSettings()]);
    const pesanMigrasi = siap ? null : (
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        Tabel pembukuan baru belum dibuat di database (migrasi 0031). Rekonsiliasi, transaksi kas lain, dan tutup buku belum bisa disimpan sampai migrasi dijalankan.
      </p>
    );

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "finance"]}>
          <PageHeader title="Akuntansi" description="Rekonsiliasi bank, arus kas bulanan, tutup buku, jurnal, laporan keuangan, dan pajak." />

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
                kode: "rekonsiliasi",
                label: "Rekonsiliasi bank",
                isi: (
                  <>
                    {pesanMigrasi}
                    <PanelRekonsiliasi
                      periodeAwal={bulanLalu}
                      kasBank={kasBank}
                      semuaAkun={akunSemua}
                      terkunciSampai={batas}
                      pembayaran={{ clients, invoices: invoiceOpsi, paymentAccounts: akunBayar }}
                      pengeluaran={{ paymentAccounts: keuangan.paymentAccounts, projects: keuangan.projects, poKlien: keuangan.poKlien, poSupplier: keuangan.poSupplier, suppliers: keuangan.suppliers }}
                    />
                    <DaftarTransaksiKas
                      data={transaksiKas.map((t) => ({ ...t, date: keTanggalLokal(t.date) }))}
                      kasBank={kasBank}
                      semuaAkun={akunSemua}
                      terkunciSampai={batas}
                    />
                  </>
                ),
              },
              {
                kode: "investasi",
                label: "Investasi ke klien",
                isi: (
                  <PanelInvestasi
                    data={investasi}
                    siap={siapInvestasi}
                    kasBank={kasBank}
                    klien={clients.map((c) => ({ id: c.id, name: c.name }))}
                    terkunciSampai={batas}
                    dokumen={{ companyName: setelan.companyName, companyEmail: setelan.companyEmail, companyPhone: setelan.companyPhone, companyAddress: setelan.companyAddress, defaultSignatoryName: setelan.defaultSignatoryName, defaultSignatoryTitle: setelan.defaultSignatoryTitle, signatureImageUrl: setelan.signatureImageUrl, stampImageUrl: setelan.stampImageUrl }}
                  />
                ),
              },
              { kode: "arus-kas", label: "Arus kas bulanan", isi: <PanelArusKas bulan={arus.bulan} kesehatan={arus.kesehatan} tertutup={[...tertutup]} /> },
              {
                kode: "tutup-buku",
                label: "Tutup buku",
                isi: (
                  <>
                    {pesanMigrasi}
                    <PanelTutupBuku
                      periodeAwal={batas ? geserPeriode(batas, 1) : bulanLalu}
                      admin={user?.role === "admin"}
                      riwayat={riwayat.map((r) => ({ periode: r.periode, label: labelPeriode(r.periode), ditutupAt: keTanggalLokal(r.ditutupAt), oleh: r.oleh }))}
                    />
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
