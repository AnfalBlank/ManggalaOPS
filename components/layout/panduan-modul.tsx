"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpenText, CircleHelp, Lightbulb, ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cariPanduan, DAFTAR_PANDUAN, type Panduan } from "@/lib/panduan";
import { cn } from "@/lib/utils";

// Tombol "Panduan" di setiap modul: membuka penjelasan fungsi modul, langkah pemakaian, dan jawaban
// untuk hal yang sering membingungkan. Isi panduan dipilih otomatis dari alamat halaman.

function IsiPanduan({ p }: { p: Panduan }) {
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><BookOpenText className="size-4 text-primary" /> Fungsi modul</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{p.fungsi}</p>
        {p.peran ? <p className="mt-1.5 text-xs text-muted-foreground">Bisa dipakai: {p.peran}</p> : null}
      </section>
      {p.bagian.map((b) => (
        <section key={b.judul}>
          <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><ListChecks className="size-4 text-primary" /> {b.judul}</h3>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-foreground/60">
            {b.langkah.map((l, i) => <li key={i}>{l}</li>)}
          </ol>
        </section>
      ))}
      {p.tanyaJawab.length ? (
        <section>
          <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="size-4 text-amber-500" /> Kalau bingung</h3>
          <div className="flex flex-col gap-2">
            {p.tanyaJawab.map((t) => (
              <details key={t.tanya} className="group rounded-lg border bg-muted/30 px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium marker:text-muted-foreground">{t.tanya}</summary>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t.jawab}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function PanduanModul({ varian = "topbar" }: { varian?: "topbar" | "tautan" }) {
  const pathname = usePathname();
  const [buka, setBuka] = useState(false);
  const [pilihan, setPilihan] = useState<string | null>(null);
  const halaman = cariPanduan(pathname);
  const p = (pilihan && DAFTAR_PANDUAN.find((x) => x.kunci === pilihan)) || halaman;
  if (!halaman) return null;

  const bukaPanduan = () => {
    setPilihan(null);
    setBuka(true);
  };

  return (
    <>
      {varian === "topbar" ? (
        <Button variant="ghost" size="sm" onClick={bukaPanduan} className="gap-1.5 text-muted-foreground hover:text-foreground" title="Cara pakai modul ini">
          <CircleHelp className="size-4" />
          <span className="hidden sm:inline">Panduan</span>
        </Button>
      ) : (
        <button type="button" onClick={bukaPanduan} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <CircleHelp className="size-3.5" /> Cara pakai modul ini
        </button>
      )}
      <Sheet open={buka} onOpenChange={setBuka}>
        <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
          <SheetHeader className="border-b pr-12">
            <SheetTitle>Panduan: {p?.judul}</SheetTitle>
            <SheetDescription>{p?.ringkas}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{p ? <IsiPanduan p={p} /> : null}</div>
          <div className="border-t px-4 py-3">
            <label htmlFor="panduan-lain" className="mb-1 block text-xs text-muted-foreground">Lihat panduan modul lain</label>
            <select
              id="panduan-lain"
              value={p?.kunci ?? ""}
              onChange={(e) => setPilihan(e.target.value)}
              className={cn("h-9 w-full rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/30")}
            >
              {DAFTAR_PANDUAN.map((x) => (
                <option key={x.kunci} value={x.kunci}>{x.judul}</option>
              ))}
            </select>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
