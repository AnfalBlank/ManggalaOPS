"use client";

import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { id as localeId } from "date-fns/locale";

import { isiNotifikasi, judulNotifikasi } from "@/lib/label-status";
import { tautanNotifikasi } from "@/lib/tautan-notifikasi";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type NotificationItem = { id: number; title: string; message?: string | null; type?: string | null; isRead?: boolean | null; createdAt?: string | null };

const MUAT_ULANG_MS = 60 * 1000; // cek notifikasi baru tiap menit

const warnaTitik: Record<string, string> = {
  info: "bg-blue-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-rose-500",
};

async function kirim(body: Record<string, unknown>) {
  await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
}

export function NotificationsMenu() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [buka, setBuka] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/notifications", { cache: "no-store" }).catch(() => null);
    if (!response?.ok) return;
    const payload = await response.json().catch(() => null);
    if (Array.isArray(payload)) setItems(payload);
  }, []);

  useEffect(() => {
    const awal = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, MUAT_ULANG_MS);
    const saatTerlihat = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      window.clearTimeout(awal);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [load]);

  const unreadCount = items.filter((item) => !item.isRead).length;

  const bukaNotifikasi = async (item: NotificationItem) => {
    if (!item.isRead) {
      setItems((lama) => lama.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      void kirim({ action: "mark-read", id: item.id });
    }
    const tujuan = tautanNotifikasi(item.title, item.message);
    if (tujuan) router.push(tujuan);
  };

  const tandaiSemua = async () => {
    setItems((lama) => lama.map((n) => ({ ...n, isRead: true })));
    await kirim({ action: "mark-all-read" });
    await load();
  };

  return (
    <DropdownMenu open={buka} onOpenChange={(b) => { setBuka(b); if (b) void load(); }}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
            className="text-muted-foreground hover:text-foreground transition-colors relative inline-flex items-center justify-center size-10 md:size-auto"
          >
            <Bell className="size-5" />
            {unreadCount > 0 ? (
              <span className="absolute top-1 right-1 md:-top-1 md:-right-1 min-w-4 h-4 px-1 rounded-full bg-destructive text-[10px] text-white flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </button>
        }
      />
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1rem))]">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between gap-2">
            <span>Notifikasi {unreadCount > 0 ? <span className="ml-1 text-xs font-normal text-muted-foreground">({unreadCount} baru)</span> : null}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <DropdownMenuItem disabled>Belum ada notifikasi</DropdownMenuItem>
          ) : items.slice(0, 8).map((item) => (
            <DropdownMenuItem key={item.id} className="items-start gap-2.5 py-2" onClick={() => void bukaNotifikasi(item)}>
              <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${item.isRead ? "bg-transparent" : (warnaTitik[item.type ?? "info"] ?? warnaTitik.info)}`} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={`text-sm ${item.isRead ? "text-muted-foreground" : "font-semibold"}`}>{judulNotifikasi(item.title)}</span>
                <span className="text-xs text-muted-foreground line-clamp-2">{isiNotifikasi(item.message)}</span>
                {item.createdAt ? (
                  <span className="text-[11px] text-muted-foreground/80">{formatDistanceToNow(new Date(item.createdAt), { addSuffix: true, locale: localeId })}</span>
                ) : null}
              </span>
            </DropdownMenuItem>
          ))}
        </div>
        <DropdownMenuSeparator />
        {unreadCount > 0 ? (
          <DropdownMenuItem onClick={() => void tandaiSemua()}>
            <CheckCheck className="size-4" /> Tandai semua sudah dibaca
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem render={<Link href="/notifications" />}>
          <Bell className="size-4" /> Lihat semua notifikasi
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
