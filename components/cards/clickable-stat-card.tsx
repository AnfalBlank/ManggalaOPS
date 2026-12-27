"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Kartu angka yang bisa diklik (dipakai di banyak halaman). Gayanya sama dengan kartu di Beranda.
export function ClickableStatCard({
  href,
  title,
  value,
  hint,
  icon,
  accentClassName = "bg-primary/[0.07] text-primary",
  featured = false,
}: {
  href: string;
  title: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
  accentClassName?: string;
  featured?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex h-full min-w-0 flex-col gap-2 rounded-xl border bg-card p-3 shadow-[0_1px_2px_rgb(16_26_51/0.04)] outline-none transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-[0_4px_16px_-4px_rgb(29_78_216/0.18)] focus-visible:ring-3 focus-visible:ring-primary/25 sm:p-4",
        featured && "border-primary/30 bg-primary/[0.04]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-xs font-medium sm:text-sm", featured ? "text-primary" : "text-muted-foreground")}>{title}</span>
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg [&>svg]:size-4", accentClassName)}>{icon}</span>
      </div>
      <div className={cn("text-[15px] leading-tight font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-2xl", featured ? "text-primary" : "text-foreground")}>{value}</div>
      {hint ? <p className="mt-auto hidden text-xs text-muted-foreground sm:block">{hint}</p> : null}
    </Link>
  );
}
