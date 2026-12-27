import Link from "next/link";
import { CalendarClock } from "lucide-react";

import type { JanjiBayarItem } from "@/lib/penagihan";
import { cn } from "@/lib/utils";

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (k: string) => `${Number(k.slice(8, 10))} ${BULAN[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;

// Janji bayar dari catatan penagihan: yang sudah lewat tampil merah di atas, lalu yang paling dekat.
export function PanelJanjiBayar({ data }: { data: JanjiBayarItem[] }) {
  if (data.length === 0) return null;
  const lewat = data.filter((d) => d.telat).length;
  return (
    <section className="surface p-4 md:p-5" aria-labelledby="judul-janji-bayar">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 id="judul-janji-bayar" className="font-semibold">Janji bayar klien</h2>
          <p className="text-sm text-muted-foreground">
            {lewat > 0 ? `${lewat} janji sudah lewat dan belum dibayar. Hubungi lagi kliennya.` : "Janji bayar terdekat dari catatan penagihan."}
          </p>
        </div>
        <CalendarClock className="size-5 shrink-0 text-amber-600" aria-hidden />
      </div>
      <ul className="divide-y">
        {data.map((j) => (
          <li key={j.invoiceId}>
            <Link href={`/invoices?q=${encodeURIComponent(j.nomor)}`} className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-muted/60">
              <span className={cn("w-24 shrink-0 rounded-md px-2 py-1 text-center text-xs font-semibold ring-1", j.telat ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-amber-50 text-amber-700 ring-amber-200")}>
                {j.telat ? "Lewat · " : ""}{tgl(j.tanggal).replace(/ \d{4}$/, "")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{j.clientName}</span>
                <span className="block truncate text-xs text-muted-foreground">{j.nomor} · {j.catatan}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">Rp {Math.round(j.sisa).toLocaleString("id-ID")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
