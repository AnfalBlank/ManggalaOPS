"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  BookOpen,
  Building2,
  Calculator,
  ClipboardCheck,
  FileSignature,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LineChart,
  PieChart,
  Settings,
  ShieldCheck,
  Store,
  Truck,
  UserCog,
  UserPlus,
  Wallet, ShoppingCart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import type { AppRole } from "@/lib/auth";
import { canAccessPath } from "@/lib/role-access";

type Menu = { title: string; url: string; icon: typeof LayoutDashboard };

// Menu diurutkan sesuai alur kerja: jualan -> kerjain PO -> nagih & catat uang.
const kelompokMenu: { label: string | null; items: Menu[] }[] = [
  { label: null, items: [{ title: "Beranda", url: "/", icon: LayoutDashboard }] },
  {
    label: "Penjualan",
    items: [
      { title: "Klien", url: "/clients", icon: Building2 },
      { title: "Calon klien", url: "/leads", icon: UserPlus },
      { title: "Penawaran", url: "/quotations", icon: FileSignature },
      { title: "Kalkulator untung", url: "/calculator", icon: Calculator },
    ],
  },
  {
    label: "Operasional",
    items: [
      { title: "PO klien", url: "/po", icon: ClipboardCheck },
      { title: "PO ke supplier", url: "/po-supplier", icon: ShoppingCart },
      { title: "Surat jalan", url: "/delivery-orders", icon: Truck },
      { title: "Supplier", url: "/suppliers", icon: Store },
      { title: "Proyek", url: "/projects", icon: FolderKanban },
    ],
  },
  {
    label: "Keuangan",
    items: [
      { title: "Tagihan", url: "/invoices", icon: FileText },
      { title: "Pembayaran masuk", url: "/payments", icon: Wallet },
      { title: "Kas & pengeluaran", url: "/finance", icon: LineChart },
      { title: "Akuntansi", url: "/accounting", icon: BookOpen },
      { title: "Laporan", url: "/reports", icon: PieChart },
    ],
  },
  {
    label: "Sistem",
    items: [
      { title: "Pengguna", url: "/users", icon: UserCog },
      { title: "Log aktivitas", url: "/audit-log", icon: ShieldCheck },
      { title: "Setelan", url: "/settings", icon: Settings },
    ],
  },
];

function aktif(pathname: string, url: string) {
  return url === "/" ? pathname === "/" : pathname === url || pathname.startsWith(url + "/");
}

function getInitials(name?: string) {
  if (!name) return "MU";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return (first + last).toUpperCase() || "MU";
}

export function AppSidebar({ role = "admin", user }: { role?: string; user?: { name: string; email: string } }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  // HP & tablet: sidebar berupa laci. Begitu menu diklik, laci langsung ditutup biar halaman tujuannya kelihatan.
  const tutupLaci = () => { if (isMobile) setOpenMobile(false); };
  // Cadangan: halaman sudah berganti (link lain, tombol Back, dll) = laci ikut ditutup.
  useEffect(() => { setOpenMobile(false); }, [pathname, setOpenMobile]);
  const jabatan = (role ?? "admin") as AppRole;
  const kelompok = kelompokMenu
    .map((k) => ({ ...k, items: k.items.filter((item) => canAccessPath(jabatan, item.url)) }))
    .filter((k) => k.items.length > 0);

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <div className="flex h-full w-full flex-col bg-sidebar text-sidebar-foreground">
        <SidebarHeader className="px-3 pt-5 pb-4">
          <Link href="/" onClick={tutupLaci} className="flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
            <Image src="/logo-ikon.png" alt="" width={552} height={769} priority className="h-11 w-auto shrink-0 group-data-[collapsible=icon]:h-8" />
            <div className="flex min-w-0 flex-col leading-none group-data-[collapsible=icon]:hidden">
              <span className="text-[16px] font-black tracking-[0.02em] text-[#23a7f6]">PT. MANGGALA</span>
              <span className="mt-1 text-[11.5px] font-extrabold tracking-[0.04em] text-[#23a7f6]">UTAMA INDONESIA</span>
            </div>
          </Link>
        </SidebarHeader>

        <SidebarContent className="no-scrollbar gap-1 pb-4">
          {kelompok.map((k) => (
            <SidebarGroup key={k.label ?? "utama"} className="py-1">
              {k.label ? (
                <SidebarGroupLabel className="h-7 px-3 text-[11px] font-semibold text-[#7d8bab]">{k.label}</SidebarGroupLabel>
              ) : null}
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {k.items.map((item) => {
                    const isActive = aktif(pathname, item.url);
                    return (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton
                          render={<Link href={item.url} />}
                          onClick={tutupLaci}
                          tooltip={item.title}
                          isActive={isActive}
                          className={`relative h-9 gap-3 rounded-lg px-3 text-[13.5px] transition-colors ${
                            isActive
                              ? "bg-white/[0.09] font-semibold text-white hover:bg-white/[0.12] hover:text-white data-active:bg-white/[0.09] data-active:text-white"
                              : "text-[#b6c1d6] hover:bg-white/[0.05] hover:text-white"
                          }`}
                        >
                          {isActive ? (
                            <span aria-hidden className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#5aa9f5] group-data-[collapsible=icon]:hidden" />
                          ) : null}
                          <item.icon className={`size-[18px] shrink-0 ${isActive ? "text-[#5aa9f5]" : "text-[#7d8bab]"}`} />
                          <span className="truncate">{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-3">
          <div className="flex items-center gap-3 rounded-lg p-1.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#1d4ed8] text-xs font-bold text-white ring-2 ring-white/10">
              {getInitials(user?.name)}
            </div>
            <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-semibold text-white">{user?.name ?? "Manggala Ops"}</span>
              <span className="truncate text-xs text-[#7d8bab]">{user?.email ?? "ops@manggala-utama.id"}</span>
            </div>
          </div>
        </SidebarFooter>
      </div>
    </Sidebar>
  );
}
