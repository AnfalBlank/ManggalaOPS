"use client";

import { Building2, FileSignature, FileText, Loader2, PackageCheck, Search, ShoppingCart, Truck, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { HasilCari, JenisHasil } from "@/lib/pencarian";
import { cn } from "@/lib/utils";

const GRUP: Record<JenisHasil, { label: string; ikon: typeof FileText }> = {
  tagihan: { label: "Tagihan", ikon: FileText },
  penawaran: { label: "Penawaran", ikon: FileSignature },
  po: { label: "PO klien", ikon: PackageCheck },
  "po-supplier": { label: "PO ke supplier", ikon: ShoppingCart },
  klien: { label: "Klien", ikon: Users },
  supplier: { label: "Supplier", ikon: Truck },
};
const URUTAN: JenisHasil[] = ["tagihan", "penawaran", "po", "po-supplier", "klien", "supplier"];

const HALAMAN = [
  { kata: ["beranda", "dashboard"], label: "Beranda", href: "/" },
  { kata: ["calon klien", "lead"], label: "Calon klien", href: "/leads" },
  { kata: ["klien", "client"], label: "Klien", href: "/clients" },
  { kata: ["penawaran", "quotation"], label: "Penawaran", href: "/quotations" },
  { kata: ["po klien", "purchase order"], label: "PO klien", href: "/po" },
  { kata: ["proyek", "project"], label: "Proyek", href: "/projects" },
  { kata: ["tagihan", "invoice"], label: "Tagihan", href: "/invoices" },
  { kata: ["pembayaran", "kwitansi", "payment"], label: "Pembayaran", href: "/payments" },
  { kata: ["surat jalan", "delivery"], label: "Surat jalan", href: "/delivery-orders" },
  { kata: ["supplier"], label: "Supplier", href: "/suppliers" },
  { kata: ["keuangan", "pengeluaran", "utang", "finance"], label: "Keuangan", href: "/finance" },
  { kata: ["akuntansi", "pajak", "efaktur", "coretax", "ppn"], label: "Akuntansi & pajak", href: "/accounting" },
  { kata: ["laporan", "report"], label: "Laporan", href: "/reports" },
  { kata: ["kalkulator"], label: "Kalkulator", href: "/calculator" },
  { kata: ["setelan", "settings", "npwp"], label: "Setelan", href: "/settings" },
];

const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

type Item = { kunci: string; label: string; keterangan: string; nilai: number | null; href: string; ikon: typeof FileText; grup: string };

export function KotakCari() {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<{ q: string; data: HasilCari[] } | null>(null);
  const [gagal, setGagal] = useState(false);
  const [aktif, setAktif] = useState(0);
  const daftar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBuka(true);
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  const kata = q.trim();
  useEffect(() => {
    if (kata.length < 2) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/cari?q=${encodeURIComponent(kata)}`, { signal: ctrl.signal, cache: "no-store" });
        if (!res.ok) throw new Error();
        const d = (await res.json()) as { q: string; hasil: HasilCari[] };
        setGagal(false);
        setHasil({ q: kata, data: d.hasil });
        setAktif(0);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setGagal(true);
      }
    }, 220);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [kata]);

  const memuat = kata.length >= 2 && hasil?.q !== kata && !gagal;

  const items: Item[] = useMemo(() => {
    const lower = kata.toLowerCase();
    const halaman = lower.length >= 2 ? HALAMAN.filter((h) => h.kata.some((k) => k.includes(lower) || lower.includes(k)) || h.label.toLowerCase().includes(lower)).slice(0, 3) : [];
    const data = hasil && kata.length >= 2 ? hasil.data : [];
    const dariData = URUTAN.flatMap((j) =>
      data.filter((h) => h.jenis === j).map((h) => ({ kunci: `${h.jenis}-${h.id}`, label: h.judul, keterangan: h.keterangan, nilai: h.nilai, href: h.href, ikon: GRUP[j].ikon, grup: GRUP[j].label })),
    );
    return [...halaman.map((h) => ({ kunci: `hal-${h.href}`, label: h.label, keterangan: "Buka halaman", nilai: null, href: h.href, ikon: Building2, grup: "Halaman" })), ...dariData];
  }, [hasil, kata]);

  const pilih = (item: Item | undefined) => {
    if (!item) return;
    setBuka(false);
    setQ("");
    setHasil(null);
    router.push(item.href);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAktif((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktif((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pilih(items[aktif]);
    }
  };

  useEffect(() => {
    daftar.current?.querySelector(`[data-indeks="${aktif}"]`)?.scrollIntoView({ block: "nearest" });
  }, [aktif]);

  return (
    <>
      {/* Desktop: kotak cari di topbar */}
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="hidden h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-3 text-left text-sm text-muted-foreground shadow-[0_1px_2px_rgb(16_26_51/0.04)] transition-colors hover:border-primary/40 md:flex md:max-w-md"
      >
        <Search className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">Cari nomor tagihan, klien, PO, nominal…</span>
        <kbd className="hidden shrink-0 rounded border bg-muted px-1.5 py-0.5 text-[11px] font-medium xl:inline">Ctrl K</kbd>
      </button>
      {/* HP: tombol ikon */}
      <button type="button" onClick={() => setBuka(true)} aria-label="Cari" className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground md:hidden">
        <Search className="size-5" />
      </button>

      <Dialog open={buka} onOpenChange={setBuka} disablePointerDismissal={false}>
        <DialogContent showCloseButton={false} className="top-[12svh] translate-y-0 gap-0 p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Cari</DialogTitle>
          <DialogDescription className="sr-only">Cari tagihan, penawaran, PO, klien, atau supplier berdasarkan nomor, nama, atau nominal.</DialogDescription>
          <div className="flex items-center gap-2 border-b px-4">
            {memuat ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" /> : <Search className="size-4 shrink-0 text-muted-foreground" />}
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKey}
              placeholder="Nomor tagihan, nama klien, PO, atau nominal (12.500.000 / 12,5jt)"
              aria-label="Kata kunci pencarian"
              role="combobox"
              aria-expanded={items.length > 0}
              aria-controls="hasil-cari"
              aria-activedescendant={items[aktif] ? `cari-${items[aktif].kunci}` : undefined}
              className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/80 sm:text-sm"
            />
            <button type="button" onClick={() => setBuka(false)} className="rounded border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Esc
            </button>
          </div>

          <div ref={daftar} id="hasil-cari" role="listbox" className="max-h-[60svh] overflow-y-auto p-2">
            {kata.length < 2 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Ketik minimal 2 huruf. Bisa nomor dokumen (0054/MUI/INV), nama klien, nomor PO klien, atau nominal.</p>
            ) : gagal ? (
              <p className="px-3 py-6 text-center text-sm text-rose-600">Pencarian gagal. Periksa koneksi, lalu coba lagi.</p>
            ) : items.length === 0 && !memuat ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Tidak ditemukan hasil untuk “{kata}”.</p>
            ) : (
              items.map((item, i) => {
                const Ikon = item.ikon;
                const grupBaru = i === 0 || items[i - 1].grup !== item.grup;
                return (
                  <div key={item.kunci}>
                    {grupBaru ? <div className="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{item.grup}</div> : null}
                    <button
                      type="button"
                      id={`cari-${item.kunci}`}
                      role="option"
                      aria-selected={i === aktif}
                      data-indeks={i}
                      onMouseMove={() => setAktif(i)}
                      onClick={() => pilih(item)}
                      className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", i === aktif ? "bg-primary/8 text-foreground" : "hover:bg-muted/60")}
                    >
                      <Ikon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{item.keterangan}</span>
                      </span>
                      {item.nilai != null ? <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{rupiah(item.nilai)}</span> : null}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
