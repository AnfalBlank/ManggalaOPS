"use client";

import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";

import { DialogTransaksiKas, type Akun } from "@/components/accounting/dialog-transaksi-kas";
import { rupiahPenuh } from "@/components/dashboard/angka";
import { Button } from "@/components/ui/button";
import { konfirmasi, toast } from "@/components/ui/notifikasi";
import { LABEL_JENIS_KAS, type JenisTransaksiKas } from "@/lib/transaksi-kas-pilihan";
import { cn } from "@/lib/utils";

type Baris = {
  id: number;
  date: string;
  jenis: string;
  accountCode: string;
  lawanAccountCode: string;
  amount: number;
  description: string;
  referenceCode: string | null;
  oleh: string | null;
};

export function DaftarTransaksiKas({ data, kasBank, semuaAkun, terkunciSampai }: { data: Baris[]; kasBank: Akun[]; semuaAkun: Akun[]; terkunciSampai: string | null }) {
  const router = useRouter();
  const nama = (code: string) => semuaAkun.find((a) => a.code === code)?.name ?? code;

  const hapus = async (b: Baris) => {
    if (!(await konfirmasi({ judul: "Hapus transaksi kas?", pesan: `${b.description} (${rupiahPenuh(b.amount)}) dan jurnalnya akan dihapus.`, teksYa: "Hapus" }))) return;
    const res = await fetch(`/api/transaksi-kas/${b.id}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(d.error ?? "Gagal menghapus");
    toast.success("Transaksi kas dihapus");
    router.refresh();
  };

  return (
    <section className="surface grid gap-3 p-4 md:p-5">
      <div>
        <h3 className="text-base font-semibold">Transaksi kas lain-lain</h3>
        <p className="text-sm text-muted-foreground">Biaya bank, bunga, pindah dana antar rekening, dan setor/tarik modal yang sudah dicatat.</p>
      </div>
      {data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Tanggal</th>
                <th className="px-3 py-2 font-medium">Keterangan</th>
                <th className="px-3 py-2 font-medium">Rekening</th>
                <th className="px-3 py-2 text-right font-medium">Nominal</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {data.map((b) => {
                const terkunci = terkunciSampai != null && b.date.slice(0, 7) <= terkunciSampai;
                const keluar = b.jenis !== "masuk";
                return (
                  <tr key={b.id} className="border-t">
                    <td className="px-3 py-2 whitespace-nowrap">{b.date}</td>
                    <td className="px-3 py-2">
                      <p>{b.description}</p>
                      <p className="text-xs text-muted-foreground">{LABEL_JENIS_KAS[b.jenis as JenisTransaksiKas] ?? b.jenis} · {nama(b.lawanAccountCode)}{b.oleh ? ` · ${b.oleh}` : ""}</p>
                    </td>
                    <td className="px-3 py-2">{nama(b.accountCode)}{b.jenis === "transfer" ? ` → ${nama(b.lawanAccountCode)}` : ""}</td>
                    <td className={cn("px-3 py-2 text-right font-medium tabular-nums", b.jenis === "transfer" ? "" : keluar ? "text-rose-700" : "text-emerald-700")}>{rupiahPenuh(b.jenis === "masuk" ? b.amount : -b.amount)}</td>
                    <td className="px-3 py-2">
                      {terkunci ? (
                        <span className="text-xs text-muted-foreground">Terkunci</span>
                      ) : (
                        <div className="flex justify-end gap-1">
                          <DialogTransaksiKas
                            kasBank={kasBank}
                            semuaAkun={semuaAkun}
                            transaksi={{ ...b, jenis: b.jenis as JenisTransaksiKas }}
                            tombol={<Button variant="ghost" size="icon" aria-label="Ubah"><Pencil className="size-4" /></Button>}
                          />
                          <Button variant="ghost" size="icon" aria-label="Hapus" className="text-destructive" onClick={() => void hapus(b)}><Trash2 className="size-4" /></Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
