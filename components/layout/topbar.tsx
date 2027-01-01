"use client";

import { useEffect, useState } from "react";

import { LABEL_JABATAN } from "@/lib/label-status";
import { KotakCari } from "@/components/layout/kotak-cari";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { PanduanModul } from "@/components/layout/panduan-modul";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";

const roleLabels = LABEL_JABATAN;

export function Topbar({ user }: { user?: { name: string; email: string; role: string; avatarUrl?: string } }) {
  const [hariIni, setHariIni] = useState("");

  useEffect(() => {
    setHariIni(new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center gap-2 overflow-x-hidden border-b bg-background/85 px-3 backdrop-blur md:px-4">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" title="Buka/tutup menu (Ctrl+B)" />
      <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
      <KotakCari />

      <div className="ml-auto flex items-center gap-2 md:gap-3">
        <span className="hidden text-sm text-muted-foreground xl:inline">{hariIni}</span>
        <PanduanModul />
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