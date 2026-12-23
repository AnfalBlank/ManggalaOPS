"use client";

import { toast } from "@/components/ui/notifikasi";

import { Input } from "@/components/ui/input";
import { ProgressCard } from "@/components/ui/progress-card";
import { useUnggah } from "@/lib/unggah";

// Unggah gambar lampiran satu barang di penawaran, lengkap dengan kartu progres.
export function UnggahGambarBarang({ adaGambar, onSelesai }: { adaGambar: boolean; onSelesai: (url: string) => void }) {
  const { keadaan, mulai, batal, tutup, sibuk } = useUnggah();
  return (
    <div className="grid gap-2 sm:max-w-md">
      <div className="flex items-center gap-3">
        <Input
          type="file"
          accept="image/*"
          disabled={sibuk}
          className="w-full sm:max-w-xs"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const url = await mulai(f);
            if (url) onSelesai(url);
            else toast.error("Gambar belum keunggah. Coba pilih lagi.");
          }}
        />
        {adaGambar && !keadaan ? <span className="text-sm text-[#006c10]">Terunggah</span> : null}
      </div>
      <ProgressCard keadaan={keadaan} onBatal={batal} onTutup={tutup} />
    </div>
  );
}
