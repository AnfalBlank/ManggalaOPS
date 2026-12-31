"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/notifikasi";

import { Button } from "@/components/ui/button";
import type { OpsiLaporanPdf } from "@/lib/laporan-pdf";

type ReportRow = Record<string, string | number | null | undefined>;

function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function toCsv(rows: ReportRow[]) {
  if (rows.length === 0) return "Tidak ada data\n";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function toPlainReport(title: string, rows: ReportRow[], filter?: string[]) {
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const lines = [title, ...(filter?.length ? [`Filter: ${filter.join(" | ")}`] : []), "", `Dibuat: ${new Date().toLocaleString("id-ID")}`, ""];
  if (!rows.length) return [...lines, "Tidak ada data"].join("\n");
  lines.push(headers.join(" | "));
  lines.push("-".repeat(80));
  rows.forEach((row) => lines.push(headers.map((header) => String(row[header] ?? "")).join(" | ")));
  return lines.join("\n");
}

// Tombol unduh: PDF (utama, ikut periode & filter), CSV, dan teks.
export function ExportReportButtons({
  title,
  rows,
  filenamePrefix,
  pdf,
}: {
  title: string;
  rows: ReportRow[];
  filenamePrefix: string;
  pdf?: Omit<OpsiLaporanPdf, "rows" | "namaFile">;
}) {
  const [membuat, setMembuat] = useState(false);

  const unduhPdf = async () => {
    if (!pdf) return;
    setMembuat(true);
    try {
      const { unduhLaporanPdf } = await import("@/lib/laporan-pdf");
      await unduhLaporanPdf({ ...pdf, rows, namaFile: filenamePrefix });
    } catch {
      toast.error("PDF gagal dibuat, coba lagi.");
    } finally {
      setMembuat(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {pdf ? (
        <Button className="flex-1 gap-2" disabled={membuat} onClick={unduhPdf}>
          {membuat ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />} Unduh PDF
        </Button>
      ) : null}
      <Button variant="outline" className="flex-1 gap-2" onClick={() => downloadBlob(`${filenamePrefix}.csv`, toCsv(rows), "text/csv;charset=utf-8")}>
        <FileSpreadsheet className="size-4" /> CSV
      </Button>
      <Button variant="outline" className="gap-2" onClick={() => downloadBlob(`${filenamePrefix}.txt`, toPlainReport(title, rows, pdf?.filter), "text/plain;charset=utf-8")}>
        <FileText className="size-4" /> Teks
      </Button>
    </div>
  );
}
