"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

// Tombol "⋯" berisi aksi tambahan di tiap baris tabel (Ubah, Hapus, Surat jalan, dll).
// Isinya tetap terpasang (cuma disembunyikan), jadi dialog yang dibuka dari sini gak ikut hilang
// begitu menunya tertutup. Posisinya fixed supaya gak kepotong wadah tabel yang bisa digeser.
export function MenuAksi({ children, label = "Aksi lainnya", className }: { children: ReactNode; label?: string; className?: string }) {
  const [buka, setBuka] = useState(false);
  const [posisi, setPosisi] = useState<{ top: number; left: number; keAtas: boolean }>({ top: 0, left: 0, keAtas: false });
  const tombol = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!buka || !tombol.current || !panel.current) return;
    const r = tombol.current.getBoundingClientRect();
    const tinggi = panel.current.offsetHeight;
    const lebar = panel.current.offsetWidth;
    const keAtas = r.bottom + tinggi + 8 > window.innerHeight && r.top - tinggi - 8 > 0;
    setPosisi({
      top: keAtas ? r.top - tinggi - 4 : r.bottom + 4,
      left: Math.max(8, Math.min(r.right - lebar, window.innerWidth - lebar - 8)),
      keAtas,
    });
  }, [buka]);

  useEffect(() => {
    if (!buka) return;
    const tutup = () => setBuka(false);
    const klikLuar = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || tombol.current?.contains(t)) return;
      setBuka(false);
    };
    const tombolKeyboard = (e: KeyboardEvent) => { if (e.key === "Escape") { setBuka(false); tombol.current?.focus(); } };
    document.addEventListener("pointerdown", klikLuar, true);
    document.addEventListener("keydown", tombolKeyboard);
    window.addEventListener("scroll", tutup, true);
    window.addEventListener("resize", tutup);
    return () => {
      document.removeEventListener("pointerdown", klikLuar, true);
      document.removeEventListener("keydown", tombolKeyboard);
      window.removeEventListener("scroll", tutup, true);
      window.removeEventListener("resize", tutup);
    };
  }, [buka]);

  return (
    <div className={cn("inline-flex", className)}>
      <button
        ref={tombol}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={buka}
        onClick={() => setBuka((b) => !b)}
        className={cn(
          "inline-flex size-9 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-primary/25 focus-visible:outline-none sm:size-8",
          buka && "bg-muted text-foreground",
        )}
      >
        <MoreHorizontal className="size-4" />
      </button>
      <div
        ref={panel}
        role="menu"
        // Klik salah satu aksi = menu ditutup; dialog yang dibukanya tetap jalan.
        onClickCapture={() => setTimeout(() => setBuka(false), 0)}
        style={{ top: posisi.top, left: posisi.left }}
        className={cn(
          "fixed z-50 flex min-w-48 flex-col gap-0.5 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg",
          // Semua tombol/link di dalamnya tampil sebagai baris menu.
          "[&>div]:flex [&>div]:flex-col [&>div]:items-stretch [&>div]:gap-0.5",
          "[&_button]:inline-flex [&_button]:items-center [&_button]:gap-2 [&_button]:text-left [&_button]:whitespace-nowrap [&_button:disabled]:opacity-50 [&_button]:h-9 [&_button]:w-full [&_button]:justify-start [&_button]:rounded-md [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2.5 [&_button]:text-sm [&_button]:font-normal [&_button]:shadow-none [&_button:hover]:bg-muted",
          "[&_a]:flex [&_a]:h-9 [&_a]:w-full [&_a]:items-center [&_a]:justify-start [&_a]:gap-2 [&_a]:rounded-md [&_a]:border-0 [&_a]:bg-transparent [&_a]:px-2.5 [&_a]:text-sm [&_a]:text-foreground [&_a:hover]:bg-muted",
          buka ? "visible opacity-100" : "invisible pointer-events-none opacity-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}
