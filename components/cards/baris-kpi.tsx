import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Deretan kartu angka. Di HP jadi satu baris yang bisa digeser ke samping (gak makan 2 layar),
// di tablet 2 kolom, di laptop sejajar sesuai jumlah kartu.
export function BarisKpi({ children, kolom = 4, className }: { children: ReactNode; kolom?: 3 | 4; className?: string }) {
  return (
    <div
      className={cn(
        "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 no-scrollbar",
        "[&>*]:w-[44vw] [&>*]:min-w-[10.5rem] [&>*]:max-w-[15rem] [&>*]:shrink-0 [&>*]:snap-start",
        "md:mx-0 md:grid md:gap-4 md:overflow-visible md:px-0 md:pb-0 md:[&>*]:w-auto md:[&>*]:max-w-none",
        kolom === 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
