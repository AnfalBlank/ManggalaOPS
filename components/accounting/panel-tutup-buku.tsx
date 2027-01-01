"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, CircleDashed, Loader2, Lock, LockOpen } from "lucide-react";

import { EVENT_PILIH_TAB } from "@/components/accounting/tab-akuntansi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { konfirmasi, toast } from "@/components/ui/notifikasi";
import type { StatusTutupBuku } from "@/lib/tutup-buku";
import { cn } from "@/lib/utils";

type Riwayat = { periode: string; label: string; ditutupAt: string; oleh: string | null };

export function PanelTutupBuku({ periodeAwal, riwayat, admin }: { periodeAwal: string; riwayat: Riwayat[]; admin: boolean }) {
  const router = useRouter();
  const [periode, setPeriode] = useState(periodeAwal);
  const [status, setStatus] = useState<StatusTutupBuku | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [proses, setProses] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    let batal = false;
    fetch(`/api/pembukuan/tutup-buku?periode=${periode}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? "Gagal memuat");
        return d as StatusTutupBuku;
      })
      .then((d) => !batal && setStatus(d))
      .catch((e: Error) => !batal && toast.error(e.message))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [periode, versi]);

  const kirimAksi = async (aksi: "tutup" | "buka") => {
    if (aksi === "tutup") {
      const ya = await konfirmasi({
        judul: `Tutup buku ${status?.label}?`,
        pesan: "Setelah ditutup, semua transaksi bertanggal bulan ini dan sebelumnya tidak bisa ditambah, diubah, atau dihapus. Hanya admin yang bisa membuka kembali.",
        teksYa: "Tutup buku",
      });
      if (!ya) return;
    }
    setProses(true);
    try {
      const res = await fetch("/api/pembukuan/tutup-buku", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ periode, aksi, alasan }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Gagal");
      toast.success(aksi === "tutup" ? `Buku ${status?.label} ditutup` : `Buku ${status?.label} dibuka kembali`);
      setAlasan("");
      setMemuat(true);
      setVersi((v) => v + 1);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal");
    } finally {
      setProses(false);
    }
  };

  const bisaBuka = admin && status?.sudahDitutup && status.batas === periode;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <section className="surface grid content-start gap-4 p-4 md:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-base font-semibold">Tutup buku bulanan</h2>
            <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
              Setelah semua transaksi sebulan tercatat dan saldo rekening cocok, tutup bukunya. Bulan yang sudah ditutup terkunci supaya angkanya tidak berubah lagi.
            </p>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="periode-tutup" className="text-xs">Bulan</Label>
            <Input id="periode-tutup" type="month" value={periode} onChange={(e) => { if (/^\d{4}-\d{2}$/.test(e.target.value)) { setMemuat(true); setPeriode(e.target.value); } }} className="w-40" />
          </div>
        </div>

        {memuat || !status ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <>
            {status.sudahDitutup ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                <Lock className="size-4" /> Buku {status.label} sudah ditutup{status.batas && status.batas !== periode ? ` (terkunci karena buku sudah ditutup sampai ${riwayat.find((r) => r.periode === status.batas)?.label ?? status.batas})` : ""}.
              </div>
            ) : null}
            <ul className="grid gap-2">
              {status.syarat.map((s) => {
                const Ikon = s.ok ? CheckCircle2 : s.wajib ? CircleAlert : CircleDashed;
                return (
                  <li key={s.kode} className={cn("flex gap-3 rounded-lg border p-3", s.ok ? "border-emerald-200" : s.wajib ? "border-rose-200 bg-rose-50/40" : "border-amber-200 bg-amber-50/40")}>
                    <Ikon className={cn("mt-0.5 size-4 shrink-0", s.ok ? "text-emerald-600" : s.wajib ? "text-rose-600" : "text-amber-600")} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{s.label}{!s.wajib ? <span className="ml-1 text-xs font-normal text-muted-foreground">(saran)</span> : null}</p>
                      <p className="text-sm text-muted-foreground">{s.keterangan}</p>
                      {s.kode === "rekonsiliasi" && !s.ok ? (
                        <Button variant="link" size="sm" className="h-auto px-0" onClick={() => window.dispatchEvent(new CustomEvent(EVENT_PILIH_TAB, { detail: "rekonsiliasi" }))}>Buka rekonsiliasi bank</Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {!status.sudahDitutup ? (
              <Button className="justify-self-start gap-2" disabled={!status.bolehTutup || proses} onClick={() => kirimAksi("tutup")}>
                {proses ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />} Tutup buku {status.label}
              </Button>
            ) : null}
            {bisaBuka ? (
              <div className="grid gap-2 rounded-lg border border-dashed p-3">
                <Label htmlFor="alasan-buka">Buka kembali (khusus admin)</Label>
                <Input id="alasan-buka" value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Alasan, mis. koreksi biaya bank yang terlewat" />
                <Button variant="outline" className="justify-self-start gap-2" disabled={alasan.trim().length < 5 || proses} onClick={() => kirimAksi("buka")}>
                  <LockOpen className="size-4" /> Buka kembali {status.label}
                </Button>
                <p className="text-xs text-muted-foreground">Tercatat di log audit. Setelah koreksi, lakukan rekonsiliasi lalu tutup buku lagi.</p>
              </div>
            ) : null}
          </>
        )}
      </section>

      <aside className="surface grid content-start gap-3 p-4">
        <h3 className="text-sm font-semibold">Riwayat tutup buku</h3>
        {riwayat.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada bulan yang ditutup.</p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {riwayat.map((r) => (
              <li key={r.periode} className="flex items-start justify-between gap-2">
                <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => { setMemuat(true); setPeriode(r.periode); }}>
                  {r.label}
                </button>
                <span className="text-right text-xs text-muted-foreground">{r.ditutupAt}{r.oleh ? ` · ${r.oleh}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
