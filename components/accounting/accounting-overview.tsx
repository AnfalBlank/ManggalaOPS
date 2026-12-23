"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { BookOpen, ReceiptText, Scale } from "lucide-react";

import { LedgerExportButton } from "@/components/accounting/accounting-export-buttons";

import { ClickableStatCard } from "@/components/cards/clickable-stat-card";
import { TableFilterBar } from "@/components/filters/table-filter-bar";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { labelJurnal, labelTipeAkun } from "@/lib/accounting-summary";
import { formatCurrency } from "@/lib/format";
import { isWithinPeriod, type FilterPeriod } from "@/lib/view-filters";

const accountTypeOptions = [
  { label: "Semua akun", value: "all" },
  { label: "Aset", value: "Asset" },
  { label: "Kewajiban", value: "Liability" },
  { label: "Modal", value: "Equity" },
  { label: "Pendapatan", value: "Revenue" },
  { label: "Beban", value: "Expense" },
];

type AccountRow = { code: string; name: string; type: string; balance: number };
type JournalEntryRow = { id: number; date: Date; description: string; accountCode: string; accountName?: string | null; debit: number | null; credit: number | null };

export function AccountingOverview({
  accounts,
  entries,
  nomorTagihan,
  filters,
}: {
  accounts: AccountRow[];
  entries: JournalEntryRow[];
  nomorTagihan?: Record<string, string>;
  filters?: { initialQuery?: string; initialPeriod?: FilterPeriod; initialType?: string };
}) {
  const [query, setQuery] = useState(filters?.initialQuery ?? "");
  const [period, setPeriod] = useState<FilterPeriod>(filters?.initialPeriod ?? "all");
  const [type, setType] = useState(filters?.initialType ?? "all");

  useEffect(() => {
    setQuery(filters?.initialQuery ?? "");
    setPeriod(filters?.initialPeriod ?? "all");
    setType(filters?.initialType ?? "all");
  }, [filters?.initialPeriod, filters?.initialQuery, filters?.initialType]);

  const filteredAccounts = useMemo(
    () => accounts.filter((account) => {
      const matchesQuery = `${account.code} ${account.name} ${account.type} ${labelTipeAkun(account.type)}`.toLowerCase().includes(query.toLowerCase());
      const matchesType = type === "all" || account.type === type;
      return matchesQuery && matchesType;
    }),
    [accounts, query, type],
  );

  const filteredEntries = useMemo(
    () => entries.filter((entry) => {
      const matchesQuery = `${entry.description} ${labelJurnal(entry.description, nomorTagihan)} ${entry.accountCode} ${entry.accountName ?? ""}`.toLowerCase().includes(query.toLowerCase());
      const matchesPeriod = isWithinPeriod(entry.date, period);
      return matchesQuery && matchesPeriod;
    }),
    [entries, period, query],
  );

  const grouped = filteredEntries.reduce<Record<string, JournalEntryRow[]>>((acc, entry) => {
    const key = String(entry.id);
    acc[key] ??= [];
    acc[key].push(entry);
    return acc;
  }, {});

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ClickableStatCard href="/accounting" title="Daftar akun" value={accounts.length} hint="Lihat semua akun" icon={<BookOpen className="size-5" />} accentClassName="bg-primary/10 text-primary" />
        <ClickableStatCard href="/accounting?period=month" title="Jurnal umum" value={Object.keys(grouped).length} hint="Jurnal sesuai filter (klik: bulan ini)" icon={<ReceiptText className="size-5" />} accentClassName="bg-primary/10 text-primary" />
        <ClickableStatCard href="/accounting?type=Revenue" title="Akun pendapatan" value={accounts.filter((account) => account.type === "Revenue").length} hint="Lihat akun pendapatan" icon={<Scale className="size-5" />} accentClassName="bg-primary/10 text-primary" />
      </div>

      <div>
        <TableFilterBar
          value={query}
          onChange={setQuery}
          placeholder="Cari akun atau jurnal..."
          periodValue={period}
          onPeriodChange={(value) => setPeriod(value as FilterPeriod)}
          typeValue={type}
          onTypeChange={setType}
          typeOptions={accountTypeOptions}
        />
      </div>

      <div className="grid xl:grid-cols-3 gap-5">
        <div className="xl:col-span-1 surface p-4 md:p-5 flex flex-col h-full">
          <h2 className="text-lg font-semibold tracking-tight text-foreground flex items-center gap-2 mb-4"><BookOpen className="size-5 text-primary" /> Daftar akun</h2>
          <div className="overflow-y-auto pr-2" style={{ maxHeight: "500px" }}>
            <div className="flex flex-col gap-3">
              {filteredAccounts.map((account) => (
                <div key={account.code} className="p-3 rounded-lg border border-border/50 hover:bg-muted/60 transition-colors flex justify-between items-center group">
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-primary">{account.code} - {account.name}</span>
                    <span className="text-xs text-muted-foreground">{labelTipeAkun(account.type)}</span>
                  </div>
                  <div className="text-right"><span className="text-sm font-medium text-foreground">{formatCurrency(account.balance ?? 0)}</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Card className="xl:col-span-2 p-4 md:p-5">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h2 className="text-lg font-semibold tracking-tight text-foreground">Jurnal umum</h2><LedgerExportButton entries={filteredEntries.map((entry) => ({ date: format(new Date(entry.date), "yyyy-MM-dd"), description: labelJurnal(entry.description, nomorTagihan), accountCode: `${entry.accountCode} - ${entry.accountName ?? '-'}`, debit: entry.debit ?? 0, credit: entry.credit ?? 0 }))} /></div>
            <div className="w-full max-h-[640px] overflow-auto rounded-lg border">
              <Table className="min-w-[600px]">
                <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-sm">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[100px] ">Tanggal</TableHead>
                    <TableHead className=" text-left">Akun</TableHead>
                    <TableHead className="text-right ">Debit</TableHead>
                    <TableHead className="text-right ">Kredit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(grouped).map(([journalId, journalEntries]) => (
                    <Fragment key={`journal-group-${journalId}`}>
                      <TableRow className="bg-muted/10 border-b-0 hover:bg-muted/10">
                        <TableCell colSpan={4} className="py-2 text-xs font-medium text-muted-foreground bg-muted/20">JRN-{journalId} - {labelJurnal(journalEntries[0]?.description, nomorTagihan)}</TableCell>
                      </TableRow>
                      {journalEntries.map((entry, index) => (
                        <TableRow key={`${journalId}-${index}`} className="border-b-0 hover:bg-transparent">
                          <TableCell className="py-2 align-top text-xs text-muted-foreground w-[100px] max-xl:empty:hidden">{index === 0 ? format(new Date(entry.date), "dd/MM/yy") : ""}</TableCell>
                          <TableCell className="py-2 text-sm">{entry.accountCode} - {entry.accountName ?? '-'}</TableCell>
                          <TableCell className="text-right py-2 font-medium max-xl:empty:hidden">{entry.debit ? formatCurrency(entry.debit) : ""}</TableCell>
                          <TableCell className="text-right py-2 font-medium max-xl:empty:hidden">{entry.credit ? formatCurrency(entry.credit) : ""}</TableCell>
                        </TableRow>
                      ))}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
