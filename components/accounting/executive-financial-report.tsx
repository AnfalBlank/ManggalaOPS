"use client";

import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/format";
import { tampilkanPdf } from "@/lib/dokumen-pdf";
import { kakiSurat, kopSurat, muatLogo, pitaAtas } from "@/lib/pdf-kop";
import { awalBulanLokal, hariIniLokal } from "@/lib/tanggal-lokal";

type AccountRow = { code: string; name: string; type: string; balance: number };

// Kop seragam (lib/pdf-kop.ts) + judul laporan di tengah. Kembalikan y awal konten.
function drawHeader(doc: jsPDF, logo: string | null, title: string, subtitle: string) {
  return kopSurat(doc, {}, logo, { judul: title, keterangan: subtitle });
}

function formatPeriodLabel(startDate: string, endDate: string) {
  const end = new Date(`${endDate}T00:00:00`);
  return `Periode Tutup Buku: ${end.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}`;
}

type DataLaporan = { kunci: string; period: AccountRow[]; cutoff: AccountRow[] };

// Angka baru ditampilkan setelah data periode yang dipilih selesai diambil. Dulu sempat tampil angka sepanjang masa
// berlabel "periode ini" selama beberapa detik, jadi bisa salah baca.
export function ExecutiveFinancialReport() {
  const [startDate, setStartDate] = useState(awalBulanLokal);
  const [endDate, setEndDate] = useState(hariIniLokal);
  const [data, setData] = useState<DataLaporan | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const kunci = `${startDate}|${endDate}`;
  const memuat = data?.kunci !== kunci && gagal !== kunci;
  const periodAccounts = useMemo(() => (data?.kunci === kunci ? data.period : []), [data, kunci]);
  const cutoffAccounts = useMemo(() => (data?.kunci === kunci ? data.cutoff : []), [data, kunci]);

  useEffect(() => {
    if (!startDate || !endDate) return;
    const batal = new AbortController();
    fetch(`/api/accounting/executive-report?startDate=${startDate}&endDate=${endDate}`, { signal: batal.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error())))
      .then((payload) => setData({ kunci: `${startDate}|${endDate}`, period: payload.periodAccounts ?? [], cutoff: payload.cutoffAccounts ?? [] }))
      .catch((error) => { if (!batal.signal.aborted && error?.name !== "AbortError") setGagal(`${startDate}|${endDate}`); });
    return () => batal.abort();
  }, [startDate, endDate]);

  const incomeStatement = useMemo(() => {
    const revenues = periodAccounts.filter((account) => account.type === "Revenue").map((account) => ({ ...account, value: Math.abs(account.balance) }));
    const expenses = periodAccounts.filter((account) => account.type === "Expense").map((account) => ({ ...account, value: Math.abs(account.balance) }));
    const totalRevenue = revenues.reduce((sum, account) => sum + account.value, 0);
    const totalExpense = expenses.reduce((sum, account) => sum + account.value, 0);
    return { revenues, expenses, totalRevenue, totalExpense, netIncome: totalRevenue - totalExpense };
  }, [periodAccounts]);

  const balanceSheet = useMemo(() => {
    const currentAssets = cutoffAccounts.filter((account) => account.type === "Asset" && /Kas|Bank|Piutang|Persediaan/i.test(account.name)).map((account) => ({ ...account, value: account.balance }));
    const fixedAssets = cutoffAccounts.filter((account) => account.type === "Asset" && !/Kas|Bank|Piutang|Persediaan/i.test(account.name)).map((account) => ({ ...account, value: account.balance }));
    const liabilities = cutoffAccounts.filter((account) => account.type === "Liability").map((account) => ({ ...account, value: Math.abs(account.balance) }));
    const equity = cutoffAccounts.filter((account) => account.type === "Equity").map((account) => ({ ...account, value: Math.abs(account.balance) }));
    const totalAssets = [...currentAssets, ...fixedAssets].reduce((sum, account) => sum + account.value, 0);
    const totalLiabilities = liabilities.reduce((sum, account) => sum + account.value, 0);
    const retainedEarnings = incomeStatement.netIncome;
    const totalEquity = equity.reduce((sum, account) => sum + account.value, 0) + retainedEarnings;
    return { currentAssets, fixedAssets, liabilities, equity, totalAssets, totalLiabilities, retainedEarnings, totalEquity };
  }, [cutoffAccounts, incomeStatement.netIncome]);

  const exportPdf = async () => {
    const doc = new jsPDF("p", "mm", "a4");
    const awal = drawHeader(doc, await muatLogo(), "Laporan Keuangan Eksekutif", formatPeriodLabel(startDate, endDate));

    autoTable(doc, {
      startY: awal,
      theme: "grid",
      body: [["A. LAPORAN LABA RUGI", ""]],
      styles: { fontStyle: "bold", fillColor: [255, 255, 255], textColor: [0, 0, 0] },
      columnStyles: { 1: { halign: "right" } },
    });
    autoTable(doc, {
      startY: (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY,
      head: [["PENDAPATAN", ""]],
      body: [
        ...incomeStatement.revenues.map((row) => [row.name, formatCurrency(row.value)]),
        ["Total Pendapatan", formatCurrency(incomeStatement.totalRevenue)],
        ["BEBAN OPERASIONAL & HPP", ""],
        ...incomeStatement.expenses.map((row) => [row.name, `(${formatCurrency(row.value)})`]),
        ["Total Beban", `(${formatCurrency(incomeStatement.totalExpense)})`],
        ["LABA BERSIH PERIODE INI", formatCurrency(incomeStatement.netIncome)],
      ],
      theme: "grid",
      headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0] },
      bodyStyles: { textColor: [0, 0, 0] },
      alternateRowStyles: { fillColor: [252, 252, 252] },
      didParseCell: (data) => {
        const text = String(data.cell.raw ?? "");
        if (text.includes("LABA BERSIH PERIODE INI")) {
          data.cell.styles.textColor = [34, 139, 34];
          data.cell.styles.fontStyle = "bold";
        }
        if (text === "PENDAPATAN" || text === "BEBAN OPERASIONAL & HPP") {
          data.cell.styles.fontStyle = "bold";
        }
      },
      columnStyles: { 1: { halign: "right" } },
    });

    autoTable(doc, {
      startY: ((doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 100) + 8,
      theme: "grid",
      body: [["B. NERACA", ""]],
      styles: { fontStyle: "bold", fillColor: [255, 255, 255], textColor: [0, 0, 0] },
      columnStyles: { 1: { halign: "right" } },
    });
    autoTable(doc, {
      startY: (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY,
      head: [["I. ASET (HARTA)", ""]],
      body: [
        ["Aset Lancar", ""],
        ...balanceSheet.currentAssets.map((row) => [row.name, formatCurrency(row.value)]),
        ["Aset Tetap", ""],
        ...balanceSheet.fixedAssets.map((row) => [row.name, formatCurrency(row.value)]),
        ["TOTAL ASET", formatCurrency(balanceSheet.totalAssets)],
        ["II. KEWAJIBAN & EKUITAS (PASIVA)", ""],
        ["Kewajiban (Hutang)", ""],
        ...balanceSheet.liabilities.map((row) => [row.name, formatCurrency(row.value)]),
        ["Ekuitas (Modal Pemilik)", ""],
        ...balanceSheet.equity.map((row) => [row.name, formatCurrency(row.value)]),
        ["Laba periode berjalan", formatCurrency(balanceSheet.retainedEarnings)],
        ["TOTAL KEWAJIBAN & EKUITAS", formatCurrency(balanceSheet.totalLiabilities + balanceSheet.totalEquity)],
      ],
      theme: "grid",
      headStyles: { fillColor: [214, 230, 245], textColor: [0, 0, 0] },
      alternateRowStyles: { fillColor: [252, 252, 252] },
      didParseCell: (data) => {
        const text = String(data.cell.raw ?? "");
        if (text === "II. KEWAJIBAN & EKUITAS (PASIVA)") {
          data.cell.styles.fillColor = [255, 243, 205];
          data.cell.styles.fontStyle = "bold";
        }
        if (["Aset Lancar", "Aset Tetap", "Kewajiban (Hutang)", "Ekuitas (Modal Pemilik)"].includes(text)) {
          data.cell.styles.fontStyle = "bold";
        }
        if (["TOTAL ASET", "TOTAL KEWAJIBAN & EKUITAS"].includes(text)) {
          data.cell.styles.fontStyle = "bold";
        }
      },
      columnStyles: { 1: { halign: "right" } },
    });
    pitaAtas(doc);
    kakiSurat(doc, {});
    tampilkanPdf(doc, `laporan-keuangan-eksekutif-${endDate}.pdf`);
  };

  const periodLabel = formatPeriodLabel(startDate, endDate);

  return (
    <div className="surface p-4 md:p-5 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-semibold tracking-tight text-foreground">Laporan Keuangan Eksekutif PT. Manggala Utama Indonesia</h2>
          <p className="text-sm text-muted-foreground">{periodLabel}</p>
        </div>
        <Button className="gap-2" disabled={memuat || gagal === kunci} onClick={exportPdf}><FileText className="size-4" /> Lihat PDF</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Periode mulai</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
        <div className="space-y-2"><Label>Periode akhir / tutup buku</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
      </div>

      {gagal === kunci ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">Laporan periode ini tidak dapat dimuat. Periksa koneksi, lalu ganti tanggal atau muat ulang halaman.</p>
      ) : memuat ? (
        <p className="text-sm text-muted-foreground" role="status">Menghitung laporan periode ini…</p>
      ) : null}

      <div className={memuat ? "pointer-events-none select-none opacity-40 blur-[1px] transition" : "transition"} aria-busy={memuat}>
      <Card>
        <CardContent className="p-0 overflow-hidden">
          <div className="p-4 font-bold text-lg">A. LAPORAN LABA RUGI</div>
          <table className="w-full text-sm border-t">
            <tbody>
              <tr className="bg-muted/40 font-semibold"><td className="border px-3 py-2">PENDAPATAN</td><td className="border px-3 py-2 text-right"></td></tr>
              {incomeStatement.revenues.map((row) => <tr key={row.code}><td className="border px-3 py-2">{row.name}</td><td className="border px-3 py-2 text-right">{formatCurrency(row.value)}</td></tr>)}
              <tr className="font-semibold"><td className="border px-3 py-2">Total Pendapatan</td><td className="border px-3 py-2 text-right">{formatCurrency(incomeStatement.totalRevenue)}</td></tr>
              <tr className="bg-muted/40 font-semibold"><td className="border px-3 py-2">BEBAN OPERASIONAL &amp; HPP</td><td className="border px-3 py-2 text-right"></td></tr>
              {incomeStatement.expenses.map((row) => <tr key={row.code}><td className="border px-3 py-2">{row.name}</td><td className="border px-3 py-2 text-right">({formatCurrency(row.value)})</td></tr>)}
              <tr className="font-semibold"><td className="border px-3 py-2">Total Beban</td><td className="border px-3 py-2 text-right">({formatCurrency(incomeStatement.totalExpense)})</td></tr>
              <tr className="font-bold text-green-600"><td className="border px-3 py-2">LABA BERSIH PERIODE INI</td><td className="border px-3 py-2 text-right">{formatCurrency(incomeStatement.netIncome)}</td></tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-hidden">
          <div className="p-4 font-bold text-lg">B. NERACA</div>
          <table className="w-full text-sm border-t">
            <tbody>
              <tr className="bg-blue-100 font-semibold"><td className="border px-3 py-2">I. ASET (HARTA)</td><td className="border px-3 py-2 text-right"></td></tr>
              <tr className="font-semibold"><td className="border px-3 py-2">Aset Lancar</td><td className="border px-3 py-2 text-right"></td></tr>
              {balanceSheet.currentAssets.map((row) => <tr key={row.code}><td className="border px-3 py-2">{row.name}</td><td className="border px-3 py-2 text-right">{formatCurrency(row.value)}</td></tr>)}
              <tr className="font-semibold"><td className="border px-3 py-2">Aset Tetap</td><td className="border px-3 py-2 text-right"></td></tr>
              {balanceSheet.fixedAssets.map((row) => <tr key={row.code}><td className="border px-3 py-2">{row.name}</td><td className="border px-3 py-2 text-right">{formatCurrency(row.value)}</td></tr>)}
              <tr className="font-bold"><td className="border px-3 py-2">TOTAL ASET</td><td className="border px-3 py-2 text-right">{formatCurrency(balanceSheet.totalAssets)}</td></tr>
              <tr className="bg-amber-100 font-semibold"><td className="border px-3 py-2">II. KEWAJIBAN &amp; EKUITAS (PASIVA)</td><td className="border px-3 py-2 text-right"></td></tr>
              <tr className="font-semibold"><td className="border px-3 py-2">Kewajiban (Hutang)</td><td className="border px-3 py-2 text-right"></td></tr>
              {balanceSheet.liabilities.map((row) => <tr key={row.code}><td className="border px-3 py-2">{row.name}</td><td className="border px-3 py-2 text-right">{formatCurrency(row.value)}</td></tr>)}
              <tr className="font-semibold"><td className="border px-3 py-2">Ekuitas (Modal Pemilik)</td><td className="border px-3 py-2 text-right"></td></tr>
              {balanceSheet.equity.map((row) => <tr key={row.code}><td className="border px-3 py-2">{row.name}</td><td className="border px-3 py-2 text-right">{formatCurrency(row.value)}</td></tr>)}
              <tr><td className="border px-3 py-2">Laba periode berjalan</td><td className="border px-3 py-2 text-right">{formatCurrency(balanceSheet.retainedEarnings)}</td></tr>
              <tr className="font-bold"><td className="border px-3 py-2">TOTAL KEWAJIBAN &amp; EKUITAS</td><td className="border px-3 py-2 text-right">{formatCurrency(balanceSheet.totalLiabilities + balanceSheet.totalEquity)}</td></tr>
            </tbody>
          </table>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
