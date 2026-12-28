"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast, konfirmasi } from "@/components/ui/notifikasi";

import { Button } from "@/components/ui/button";
import type { Kop } from "@/lib/dokumen-pdf";

export type KopTtd = Kop & { defaultSignatoryName?: string | null; defaultSignatoryTitle?: string | null; signatureImageUrl?: string | null; stampImageUrl?: string | null };

async function kirim(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal");
  return data;
}

function useAksi() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const jalan = async (fn: () => Promise<unknown>, pesan: string) => {
    setLoading(true);
    try {
      await fn();
      toast.success(pesan);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal");
    } finally {
      setLoading(false);
    }
  };
  return { loading, jalan };
}

export function AksiPo({ id, ditutup, bisaDihapus }: { id: number; ditutup: boolean; bisaDihapus: boolean }) {
  const router = useRouter();
  const { loading, jalan } = useAksi();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        disabled={loading}
        onClick={async () => {
          const ya = await konfirmasi(
            ditutup
              ? { judul: "Buka lagi PO ini?", pesan: "PO kembali aktif dan bisa diproses lagi.", teksYa: "Ya, buka lagi" }
              : { judul: "Tutup PO ini?", pesan: "PO yang ditutup dianggap selesai walau ada tahap yang belum beres.", teksYa: "Ya, tutup PO" },
          );
          if (ya) jalan(() => kirim(`/api/po/${id}`, "PATCH", { closed: !ditutup }), ditutup ? "PO dibuka lagi" : "PO ditutup");
        }}
      >
        {ditutup ? "Buka lagi" : "Tutup PO"}
      </Button>
      {bisaDihapus ? (
        <Button
          variant="ghost"
          className="text-rose-600"
          disabled={loading}
          onClick={async () => {
            if (!(await konfirmasi({ judul: "Hapus PO ini?", pesan: "PO dihapus permanen. Penawarannya tetap berstatus diterima.", teksYa: "Ya, hapus", bahaya: true }))) return;
            try {
              await kirim(`/api/po/${id}`, "DELETE");
              toast.success("PO dihapus");
              router.push("/po");
              router.refresh();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Gagal");
            }
          }}
        >
          Hapus PO
        </Button>
      ) : null}
    </div>
  );
}
