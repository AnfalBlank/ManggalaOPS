"use client";

import { FileSpreadsheet, FileText } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { Button } from "@/components/ui/button";
import { tampilkanPdf } from "@/lib/dokumen-pdf";
import { kakiSurat, kopSurat, muatLogo, pitaAtas } from "@/lib/pdf-kop";

type LedgerEntry = { date: string; description: string; accountCode: string; debit: number; credit: number };
type TaxRow = { date: string; source: string; client: string; dpp: number; ppn: number; total: number; type: string };

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers.join(","), ...rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

// Kop seragam (lib/pdf-kop.ts) + judul laporan di tengah. Kembalikan y awal konten.
function drawDocumentHeader(doc: jsPDF, logo: string | null, title: string, subtitle: string) {
  const y = kopSurat(doc, {}, logo, { judul: title, keterangan: subtitle });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text(`Dibuat: ${new Date().toLocaleString("id-ID")}`, 196, y - 3, { align: "right" });
  doc.setTextColor(0);
  return y;
}

export function LedgerExportButton({ entries }: { entries: LedgerEntry[] }) {
  return (
    <Button variant="outline" className="gap-2" onClick={() => downloadCsv(`jurnal-${new Date().toISOString().slice(0, 10)}.csv`, ["Tanggal", "Keterangan", "Akun", "Debit", "Kredit"], entries.map((entry) => [entry.date, entry.description, entry.accountCode, entry.debit, entry.credit]))}>
      <FileSpreadsheet className="size-4" /> Unduh CSV jurnal
    </Button>
  );
}

export function TaxReportPdfButton({ rows, periodLabel }: { rows: TaxRow[]; periodLabel: string }) {
  return (
    <Button className="gap-2 bg-primary hover:bg-primary/90 text-white" onClick={async () => {
      const doc = new jsPDF("p", "mm", "a4");
      const totalDpp = rows.reduce((sum, row) => sum + row.dpp, 0);
      const totalPpn = rows.reduce((sum, row) => sum + row.ppn, 0);
      const totalGrand = rows.reduce((sum, row) => sum + row.total, 0);

      const awal = drawDocumentHeader(doc, await muatLogo(), "Laporan Pajak", `Periode ${periodLabel}`);

      autoTable(doc, {
        startY: awal,
        margin: { top: 18, bottom: 16 },
        head: [["Tanggal", "Sumber", "Jenis", "Klien", "DPP", "PPN", "Total"]],
        body: rows.map((row) => [row.date, row.source, row.type, row.client, row.dpp.toLocaleString("id-ID"), row.ppn.toLocaleString("id-ID"), row.total.toLocaleString("id-ID")]),
        foot: [["", "", "", "TOTAL", totalDpp.toLocaleString("id-ID"), totalPpn.toLocaleString("id-ID"), totalGrand.toLocaleString("id-ID")]],
        theme: "grid",
        headStyles: { fillColor: [19, 70, 122] },
        footStyles: { fillColor: [230, 238, 246], textColor: [0, 0, 0], fontStyle: "bold" },
        styles: { fontSize: 8.5 },
      });

      pitaAtas(doc);

      kakiSurat(doc, {});

      tampilkanPdf(doc, `laporan-pajak-${new Date().toISOString().slice(0, 10)}.pdf`);
    }}>
      <FileText className="size-4" /> Lihat PDF pajak
    </Button>
  );
}
