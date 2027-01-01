import type { ReactNode } from "react";

import { PanduanModul } from "@/components/layout/panduan-modul";

// Header halaman yang sama di semua menu: judul + keterangan di kiri, tombol aksi di kanan (di HP turun ke bawah, selebar layar).
export function PageHeader({ title, description, actions, above }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; above?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 max-w-3xl">
        {above ? <div className="mb-1 text-sm text-muted-foreground">{above}</div> : null}
        <h1 className="page-title break-words">{title}</h1>
        {description ? <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{description}</p> : null}
        <div className="mt-1.5"><PanduanModul varian="tautan" /></div>
      </div>
      {actions ? <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center max-sm:[&>*]:w-full">{actions}</div> : null}
    </header>
  );
}
