"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Filter klien di daftar PO. Disimpan di alamat (?klien=), jadi bisa dibagikan & tetap waktu ganti tab.
export function FilterKlienPo({ pilihan, nilai }: { pilihan: { value: string; label: string }[]; nilai: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  if (pilihan.length <= 1) return null;
  return (
    <Select
      value={nilai}
      onValueChange={(next) => {
        const baru = new URLSearchParams(params.toString());
        if (!next || next === "all") baru.delete("klien");
        else baru.set("klien", next);
        const qs = baru.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname);
      }}
    >
      <SelectTrigger aria-label="Filter klien" className="w-full sm:w-[240px]">
        <SelectValue placeholder="Semua klien">{(v: string) => <span className="truncate">{pilihan.find((o) => o.value === v)?.label ?? "Semua klien"}</span>}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {pilihan.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
