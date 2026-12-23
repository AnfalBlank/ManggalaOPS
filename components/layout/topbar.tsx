"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LABEL_JABATAN } from "@/lib/label-status";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";

const roleLabels = LABEL_JABATAN;

const SEARCH_TARGETS = [
  { keyword: "po klien", path: "/po" },
  { keyword: "surat jalan", path: "/delivery-orders" },
  { keyword: "calon klien", path: "/leads" },
  { keyword: "klien", path: "/clients" },
  { keyword: "proyek", path: "/projects" },
  { keyword: "penawaran", path: "/quotations" },
  { keyword: "tagihan", path: "/invoices" },
  { keyword: "pembayaran", path: "/payments" },
  { keyword: "pengeluaran", path: "/finance" },
  { keyword: "keuangan", path: "/finance" },
  { keyword: "akuntansi", path: "/accounting" },
  { keyword: "laporan", path: "/reports" },
  { keyword: "kalkulator", path: "/calculator" },
  { keyword: "pengguna", path: "/users" },
  { keyword: "setelan", path: "/settings" },
  { keyword: "lead", path: "/leads" },
  { keyword: "client", path: "/clients" },
  { keyword: "project", path: "/projects" },
  { keyword: "quotation", path: "/quotations" },
  { keyword: "quote", path: "/quotations" },
  { keyword: "invoice", path: "/invoices" },
  { keyword: "payment", path: "/payments" },
  { keyword: "kwitansi", path: "/payments" },
  { keyword: "po klien", path: "/po" },
  { keyword: "purchase order", path: "/po" },
  { keyword: "supplier", path: "/suppliers" },
  { keyword: "surat jalan", path: "/delivery-orders" },
  { keyword: "delivery", path: "/delivery-orders" },
  { keyword: "expense", path: "/finance" },
  { keyword: "finance", path: "/finance" },
  { keyword: "accounting", path: "/accounting" },
  { keyword: "report", path: "/reports" },
  { keyword: "calculator", path: "/calculator" },
  { keyword: "user", path: "/users" },
  { keyword: "settings", path: "/settings" },
];

export function Topbar({ user }: { user?: { name: string; email: string; role: string; avatarUrl?: string } }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const kotakCari = useRef<HTMLInputElement>(null);
  const [hariIni, setHariIni] = useState("");

  useEffect(() => {
    setHariIni(new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
    // Ctrl+K / Cmd+K langsung ke kotak cari.
    const tekan = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        kotakCari.current?.focus();
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;

    const lower = value.toLowerCase();
    // Match keyword to known module page; fallback to clients with query.
    const match = SEARCH_TARGETS.find((target) => lower.includes(target.keyword));
    if (match) {
      // Strip the keyword from query so only the actual search term goes through.
      const term = lower.replace(match.keyword, "").trim();
      const url = term ? `${match.path}?q=${encodeURIComponent(term)}` : match.path;
      router.push(url);
    } else {
      // Default: search clients by name.
      router.push(`/clients?q=${encodeURIComponent(value)}`);
    }
    setQuery("");
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center gap-2 overflow-x-hidden border-b bg-background/85 px-3 backdrop-blur md:px-4">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" title="Buka/tutup menu (Ctrl+B)" />
      <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
      <form onSubmit={handleSearch} role="search" className="hidden min-w-0 flex-1 lg:flex lg:max-w-md">
        <label className="flex h-9 w-full items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground shadow-[0_1px_2px_rgb(16_26_51/0.04)] transition-colors focus-within:border-primary/50 focus-within:ring-3 focus-within:ring-primary/10">
          <Search className="size-4 shrink-0" />
          <input
            ref={kotakCari}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari klien, tagihan, proyek..."
            aria-label="Cari"
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground/80"
          />
          <kbd className="hidden shrink-0 rounded border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground xl:inline">Ctrl K</kbd>
        </label>
      </form>

      <div className="ml-auto flex items-center gap-2 md:gap-3">
        <span className="hidden text-sm text-muted-foreground xl:inline">{hariIni}</span>
        <NotificationsMenu />
        {user ? (
          <div className="hidden text-right md:block">
            <div className="text-sm font-semibold leading-tight">{user.name}</div>
            <div className="text-xs text-muted-foreground">{roleLabels[user.role] ?? user.role}</div>
          </div>
        ) : null}
        <ProfileMenu user={user} />
      </div>
    </header>
  );
}