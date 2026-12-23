"use client";

import { useState, type ReactNode } from "react";

type Tab = { kode: string; label: string; isi: ReactNode };

// Halaman akuntansi dipecah per tab, biar gak scroll panjang. Tab aktif disimpan di URL (?tab=) tanpa muat ulang data.
export function TabAkuntansi({ tabs, awal }: { tabs: Tab[]; awal?: string }) {
  const [aktif, setAktif] = useState(tabs.some((t) => t.kode === awal) ? awal! : tabs[0].kode);

  const pilih = (kode: string) => {
    setAktif(kode);
    const url = new URL(window.location.href);
    if (kode === tabs[0].kode) url.searchParams.delete("tab");
    else url.searchParams.set("tab", kode);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="grid gap-5">
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div role="tablist" aria-label="Bagian akuntansi" className="inline-flex min-w-max gap-1 rounded-lg border bg-card p-1 shadow-[0_1px_2px_rgb(16_26_51/0.04)]">
          {tabs.map((t) => (
            <button
              key={t.kode}
              type="button"
              role="tab"
              id={`tab-${t.kode}`}
              aria-selected={aktif === t.kode}
              aria-controls={`panel-${t.kode}`}
              onClick={() => pilih(t.kode)}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${aktif === t.kode ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tabs.map((t) => (
        <div key={t.kode} role="tabpanel" id={`panel-${t.kode}`} aria-labelledby={`tab-${t.kode}`} hidden={aktif !== t.kode} className="grid gap-5">
          {t.isi}
        </div>
      ))}
    </div>
  );
}
