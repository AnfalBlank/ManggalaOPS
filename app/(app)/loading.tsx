import { Skeleton } from "@/components/ui/skeleton";

// Kerangka halaman yang langsung tampil begitu menu diklik, sambil data dari server diambil.
// Bentuknya mengikuti pola halaman daftar: judul, kartu angka, lalu tabel.
export default function MemuatHalaman() {
  return (
    <div className="relative mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6 xl:p-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat halaman…</span>
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44 md:h-8 md:w-56" />
          <Skeleton className="h-4 w-64 max-w-[70vw] md:w-96" />
        </div>
        <Skeleton className="hidden h-9 w-36 rounded-lg sm:block" />
      </div>

      <div className="flex gap-3 overflow-hidden md:grid md:grid-cols-4 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="surface min-w-[11rem] flex-1 space-y-3 p-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>

      <div className="surface space-y-4 p-4 md:p-5">
        <div className="flex gap-3">
          <Skeleton className="h-9 flex-1 md:max-w-xs" />
          <Skeleton className="h-9 w-24 md:w-40" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-t pt-3">
              <Skeleton className="h-4 w-28 md:w-40" />
              <Skeleton className="hidden h-4 flex-1 md:block" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
