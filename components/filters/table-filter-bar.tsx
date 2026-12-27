"use client";

import { useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FilterOption = {
  label: string;
  value: string;
};

export { cocokKlien, opsiKlien, type BarisKlien } from "@/lib/filter-klien";

type TableFilterBarProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  periodValue?: string;
  onPeriodChange?: (value: string) => void;
  periodOptions?: FilterOption[];
  typeValue?: string;
  onTypeChange?: (value: string) => void;
  typeOptions?: FilterOption[];
  customStart?: string;
  customEnd?: string;
  onCustomRangeChange?: (range: { start: string; end: string }) => void;
  clientValue?: string;
  onClientChange?: (value: string) => void;
  clientOptions?: FilterOption[];
};

const defaultPeriodOptions: FilterOption[] = [
  { label: "Semua periode", value: "all" },
  { label: "30 hari terakhir", value: "30d" },
  { label: "Bulan ini", value: "month" },
  { label: "Tahun ini", value: "year" },
  { label: "Pilih tanggal sendiri", value: "custom" },
];

export function TableFilterBar({
  value,
  onChange,
  placeholder,
  periodValue,
  onPeriodChange,
  periodOptions = defaultPeriodOptions,
  typeValue,
  onTypeChange,
  typeOptions = [],
  customStart = "",
  customEnd = "",
  onCustomRangeChange,
  clientValue,
  onClientChange,
  clientOptions = [],
}: TableFilterBarProps) {
  // Tombol "Reset" muncul begitu ada filter yang gak di posisi bawaan.
  const adaFilter =
    value.trim() !== "" ||
    (!!onPeriodChange && (periodValue ?? "all") !== "all") ||
    (!!onTypeChange && (typeValue ?? "all") !== "all") ||
    (!!onClientChange && (clientValue ?? "all") !== "all");
  const jumlahFilter =
    (onPeriodChange && (periodValue ?? "all") !== "all" ? 1 : 0) +
    (onTypeChange && (typeValue ?? "all") !== "all" ? 1 : 0) +
    (onClientChange && (clientValue ?? "all") !== "all" ? 1 : 0);
  const punyaFilter = !!onPeriodChange || (!!onTypeChange && typeOptions.length > 0) || (!!onClientChange && clientOptions.length > 1);
  // HP: filter dilipat di balik tombol "Filter" biar data langsung kelihatan di layar pertama.
  const [bukaFilter, setBukaFilter] = useState(false);
  const reset = () => {
    onChange("");
    onPeriodChange?.("all");
    onTypeChange?.("all");
    onClientChange?.("all");
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex w-full items-center gap-2 xl:max-w-sm">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-10 bg-card pr-9 pl-9 md:h-9"
          />
          {value ? (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Hapus pencarian"
              className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
          {punyaFilter ? (
            <button
              type="button"
              onClick={() => setBukaFilter((b) => !b)}
              aria-expanded={bukaFilter}
              className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium sm:hidden ${bukaFilter || jumlahFilter > 0 ? "border-primary/40 bg-primary/[0.06] text-primary" : "bg-card text-foreground"}`}
            >
              <SlidersHorizontal className="size-4" /> Filter
              {jumlahFilter > 0 ? <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">{jumlahFilter}</span> : null}
            </button>
          ) : null}
        </div>

        {/* HP: bertumpuk, dibuka lewat tombol Filter. Tablet: filter sejajar rata lebar. Laptop lebar: satu baris dengan kolom cari. */}
        <div className={`${bukaFilter ? "grid" : "hidden"} grid-cols-1 gap-2 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] xl:flex xl:flex-wrap xl:items-center xl:justify-end`}>
          {adaFilter ? (
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-primary hover:bg-primary/[0.06] md:h-9 sm:order-last"
            >
              <RotateCcw className="size-3.5" /> Reset filter
            </button>
          ) : null}
          {onClientChange && clientOptions.length > 1 ? (
            <Select value={clientValue ?? "all"} onValueChange={(next) => onClientChange(next ?? "all")}>
              <SelectTrigger aria-label="Filter klien" className="w-full xl:w-[220px] bg-card data-[size=default]:h-10 md:data-[size=default]:h-9">
                <SelectValue placeholder="Semua klien">
                  {(v: string) => <span className="truncate">{clientOptions.find((o) => o.value === v)?.label ?? "Semua klien"}</span>}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {clientOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {onPeriodChange ? (
            <Select value={periodValue ?? "all"} onValueChange={(next) => onPeriodChange(next ?? "all")}>
              <SelectTrigger className="w-full xl:w-[180px] bg-card data-[size=default]:h-10 md:data-[size=default]:h-9">
                <SelectValue placeholder="Pilih periode">{(v: string) => periodOptions.find((o) => o.value === v)?.label ?? v}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {periodOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {onTypeChange && typeOptions.length > 0 ? (
            <Select value={typeValue ?? "all"} onValueChange={(next) => onTypeChange(next ?? "all")}>
              <SelectTrigger className="w-full xl:w-[180px] bg-card data-[size=default]:h-10 md:data-[size=default]:h-9">
                <SelectValue placeholder="Pilih jenis">{(v: string) => typeOptions.find((o) => o.value === v)?.label ?? v}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
      </div>

      {periodValue === "custom" && onCustomRangeChange ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 rounded-lg bg-muted/30 p-3 border">
          <span className="text-xs font-medium text-muted-foreground">Dari tanggal sampai</span>
          <div className="flex flex-1 flex-col sm:flex-row gap-2">
            <Input
              type="date"
              value={customStart}
              onChange={(e) => onCustomRangeChange({ start: e.target.value, end: customEnd })}
              className="sm:max-w-[180px]"
              placeholder="Mulai"
            />
            <span className="hidden sm:inline self-center text-muted-foreground">—</span>
            <Input
              type="date"
              value={customEnd}
              onChange={(e) => onCustomRangeChange({ start: customStart, end: e.target.value })}
              className="sm:max-w-[180px]"
              placeholder="Akhir"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
