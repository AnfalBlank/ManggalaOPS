import { ReportsCenter, type LaporanData } from "@/components/reports/reports-center";
import { getExpenses, getInvoices, getLeads, getPayments, getProjects } from "@/lib/data";
import { getFinanceOverviewData } from "@/lib/admin-data";
import { getDataLaba } from "@/lib/laba-rugi-data";
import { labelKategori } from "@/lib/expense-categories";
import { labelStatus } from "@/lib/label-status";
import { getCurrentUser } from "@/lib/session-auth";
import { getAppSettings } from "@/lib/settings";

function tgl(value: string | Date | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

export default async function ReportsPage() {
  const user = await getCurrentUser();
  const lihatUang = ["admin", "finance"].includes(user?.role ?? "");

  const [finance, leads, invoices, payments, projects, laba, expenses, settings] = await Promise.all([
    lihatUang ? getFinanceOverviewData() : null,
    lihatUang ? getLeads() : [],
    lihatUang ? getInvoices() : [],
    lihatUang ? getPayments() : [],
    getProjects(),
    lihatUang ? getDataLaba() : null,
    lihatUang ? getExpenses() : [],
    getAppSettings(),
  ]);

  const laporan: LaporanData[] = [];

  if (lihatUang && finance) {
    laporan.push({
      id: "pengeluaran",
      rows: finance.recentExpenses.map((expense) => ({
        Tanggal: tgl(expense.date),
        Kategori: labelKategori(expense.category),
        Keterangan: expense.description,
        Supplier: expense.supplierName ?? "",
        Nominal: expense.amount,
        Status: labelStatus(expense.status),
      })).sort((a, b) => a.Tanggal.localeCompare(b.Tanggal)),
      kunciTanggal: "Tanggal",
      kunciNilai: "Nominal",
      labelNilai: "Total pengeluaran",
      filterKunci: "Kategori",
      kolomUang: ["Nominal"],
    });

    laporan.push({
      id: "penjualan",
      rows: [
        ...leads.map((lead) => ({ Tanggal: tgl(lead.createdAt), Jenis: "Calon klien", Nomor: lead.code, Klien: lead.clientName, Status: labelStatus(lead.status), Nilai: lead.estimatedValue })),
        ...invoices.map((invoice) => ({ Tanggal: tgl(invoice.date), Jenis: "Tagihan", Nomor: invoice.code, Klien: invoice.clientName, Status: labelStatus(invoice.status), Nilai: invoice.total })),
        ...payments.map((payment) => ({ Tanggal: tgl(payment.date), Jenis: "Pembayaran", Nomor: payment.code, Klien: payment.clientName, Status: payment.paymentMethod ?? "", Nilai: payment.amount })),
      ].sort((a, b) => a.Tanggal.localeCompare(b.Tanggal)),
      kunciTanggal: "Tanggal",
      kunciNilai: "Nilai",
      filterNilai: { kunci: "Jenis", nilai: "Tagihan" },
      labelNilai: "Nilai tagihan terbit",
      filterKunci: "Jenis",
      filterKunci2: "Status",
      kolomUang: ["Nilai"],
    });
  }

  laporan.push({
    id: "proyek",
    rows: projects.map((project) => ({
      Mulai: tgl(project.startDate),
      Tenggat: tgl(project.deadline),
      Nomor: project.code,
      Proyek: project.name,
      Klien: project.clientName,
      Status: labelStatus(project.status),
      Nilai: project.value,
      "Progres (%)": project.progress,
    })),
    kunciTanggal: "Mulai",
    kunciTanggalCadangan: "Tenggat",
    kunciNilai: "Nilai",
    labelNilai: "Nilai proyek",
    filterKunci: "Status",
    kolomUang: ["Nilai"],
    kolomAngka: ["Progres (%)"],
  });

  if (lihatUang) {
    laporan.push({
      id: "pajak",
      // PPN keluaran (dari tagihan) dan PPN masukan (dari belanja yang ada fakturnya) dalam satu laporan.
      rows: [
        ...invoices
          .filter((invoice) => (invoice.tax ?? 0) > 0)
          .map((invoice) => ({ Tanggal: tgl(invoice.date), Jenis: "PPN keluaran", Nomor: invoice.code, Klien: invoice.clientName, Keterangan: "Tagihan", DPP: invoice.subtotal, PPN: invoice.tax, Total: invoice.total })),
        ...expenses
          .filter((expense) => (expense.taxAmount ?? 0) > 0)
          .map((expense) => ({ Tanggal: tgl(expense.date), Jenis: "PPN masukan", Nomor: `EXP-${String(expense.id).padStart(4, "0")}`, Klien: "", Keterangan: expense.description, DPP: expense.baseAmount ?? expense.amount, PPN: expense.taxAmount ?? 0, Total: expense.amount })),
      ].sort((a, b) => a.Tanggal.localeCompare(b.Tanggal)),
      kunciTanggal: "Tanggal",
      kunciNilai: "PPN",
      labelNilai: "PPN kurang bayar",
      rincianPpn: true,
      filterKunci: "Jenis",
      kolomUang: ["DPP", "PPN", "Total"],
    });
  }

  const kop = { companyName: settings.companyName, companyEmail: settings.companyEmail, companyPhone: settings.companyPhone, companyAddress: settings.companyAddress };

  return <ReportsCenter laporan={laporan} laba={laba} kop={kop} />;
}
