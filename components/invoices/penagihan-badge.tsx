import { CalendarClock, ListChecks, MessageSquareText } from "lucide-react";

import type { RingkasanPenagihan } from "@/lib/penagihan";
import { cn } from "@/lib/utils";

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tglPendek = (kunci: string) => `${Number(kunci.slice(8, 10))} ${BULAN[Number(kunci.slice(5, 7)) - 1]}`;

// Info penagihan kecil di bawah status tagihan: janji bayar, termin berikutnya, jumlah catatan.
export function PenagihanBadge({ ringkasan, lunas }: { ringkasan?: RingkasanPenagihan; lunas?: boolean }) {
  if (!ringkasan || lunas) return null;
  const { janjiBayar, terminBerikut, jumlahCatatan } = ringkasan;
  if (!janjiBayar && !terminBerikut && !jumlahCatatan) return null;
  return (
    <div className="mt-1.5 flex flex-col items-center gap-1 text-[11px] font-medium">
      {terminBerikut ? (
        <span
          className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 ring-1", terminBerikut.telat ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-sky-50 text-sky-700 ring-sky-200")}
          title={`${terminBerikut.label}: sisa Rp ${Math.round(terminBerikut.sisa).toLocaleString("id-ID")}`}
        >
          <ListChecks className="size-3" /> Termin {terminBerikut.ke}/{terminBerikut.dari} · {tglPendek(terminBerikut.dueDate)}
        </span>
      ) : null}
      {janjiBayar ? (
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 ring-1", janjiBayar.telat ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-amber-50 text-amber-700 ring-amber-200")}>
          <CalendarClock className="size-3" /> {janjiBayar.telat ? "Janji lewat" : "Janji bayar"} {tglPendek(janjiBayar.tanggal)}
        </span>
      ) : jumlahCatatan ? (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <MessageSquareText className="size-3" /> {jumlahCatatan} catatan
        </span>
      ) : null}
    </div>
  );
}
