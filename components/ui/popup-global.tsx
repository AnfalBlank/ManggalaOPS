"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/* ------------------------------------------------------------------ *
 * Modal di tengah layar untuk:
 *  - konfirmasi sebelum simpan / hapus / ubah  -> konfirmasi({...})
 *  - hasil berhasil / gagal                    -> tampilkanHasil(jenis, pesan)
 * Dipasang sekali di layout lewat <PopupGlobal />.
 * ------------------------------------------------------------------ */

export type OpsiKonfirmasi = {
  judul: string;
  pesan?: string;
  teksYa?: string;
  teksBatal?: string;
  /** Aksi berbahaya (hapus, batalkan): tombol & ikon merah. */
  bahaya?: boolean;
  /** Kalau diisi, modal tetap terbuka (tombol berputar) sampai aksi selesai. Gagal -> modal gagal. */
  aksi?: () => Promise<unknown> | unknown;
};

type Isi =
  | ({ jenis: "konfirmasi"; selesai: (ya: boolean) => void } & OpsiKonfirmasi)
  | { jenis: "berhasil" | "gagal"; pesan: string };

type Keadaan = { id: number; isi: Isi; buka: boolean } | null;

let keadaan: Keadaan = null;
let nomor = 0;
const pendengar = new Set<() => void>();
const umumkan = () => pendengar.forEach((f) => f());
const atur = (k: Keadaan) => {
  keadaan = k;
  umumkan();
};

function tutup() {
  if (!keadaan) return;
  if (keadaan.isi.jenis === "konfirmasi") keadaan.isi.selesai(false);
  atur({ ...keadaan, buka: false });
}

/** Tanya dulu sebelum lanjut. Hasil `true` kalau pengguna menekan tombol ya. */
export function konfirmasi(opsi: OpsiKonfirmasi): Promise<boolean> {
  return new Promise((resolve) => {
    if (keadaan?.isi.jenis === "konfirmasi" && keadaan.buka) keadaan.isi.selesai(false);
    let sudah = false;
    const selesai = (ya: boolean) => {
      if (sudah) return;
      sudah = true;
      resolve(ya);
    };
    atur({ id: ++nomor, buka: true, isi: { jenis: "konfirmasi", selesai, ...opsi } });
  });
}

/** Konfirmasi standar sebelum menyimpan. */
export const tanyaSimpan = (judul: string, pesan = "Pastikan data sudah benar sebelum disimpan.", teksYa = "Ya, simpan") =>
  konfirmasi({ judul, pesan, teksYa });

/** Modal hasil di tengah layar. Berhasil hilang sendiri; gagal menunggu ditutup. */
export function tampilkanHasil(jenis: "berhasil" | "gagal", pesan: string) {
  if (keadaan?.isi.jenis === "konfirmasi" && keadaan.buka) keadaan.isi.selesai(false);
  atur({ id: ++nomor, buka: true, isi: { jenis, pesan } });
}

const WARNA = {
  berhasil: { utama: "#10b981", muda: "#ecfdf5", teks: "#047857", judul: "Berhasil" },
  gagal: { utama: "#f04438", muda: "#fef3f2", teks: "#b42318", judul: "Gagal" },
  tanya: { utama: "#1d4ed8", muda: "#eff6ff", teks: "#1d4ed8", judul: "" },
  bahaya: { utama: "#f04438", muda: "#fef3f2", teks: "#b42318", judul: "" },
} as const;

const LAMA_BERHASIL = 2200;

function Ikon({ jenis, diam }: { jenis: keyof typeof WARNA; diam: boolean }) {
  const w = WARNA[jenis];
  const garis = (delay: number, durasi = 0.32) => ({
    initial: { pathLength: diam ? 1 : 0 },
    animate: { pathLength: 1 },
    transition: { duration: diam ? 0 : durasi, delay: diam ? 0 : delay, ease: "easeOut" as const },
  });
  const sapuan = { fill: "none", stroke: "#fff", strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <div className="relative mx-auto grid size-16 place-items-center">
      {diam || jenis === "tanya" || jenis === "bahaya" ? null : (
        <motion.span
          className="absolute inset-0 rounded-full"
          style={{ backgroundColor: w.utama }}
          initial={{ scale: 0.7, opacity: 0.35 }}
          animate={{ scale: 1.7, opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
        />
      )}
      <motion.svg
        viewBox="0 0 64 64"
        className="relative size-16"
        initial={{ scale: diam ? 1 : 0.3, rotate: diam || jenis !== "gagal" ? 0 : -25 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 17 }}
        aria-hidden
      >
        <circle cx="32" cy="32" r="32" fill={w.muda} />
        <circle cx="32" cy="32" r="24" fill={w.utama} />
        {jenis === "berhasil" ? <motion.path d="M21 33l7.5 7.5L43.5 25" {...sapuan} {...garis(0.2, 0.4)} /> : null}
        {jenis === "gagal" ? (
          <>
            <motion.path d="M23.5 23.5l17 17" {...sapuan} {...garis(0.2, 0.22)} />
            <motion.path d="M40.5 23.5l-17 17" {...sapuan} {...garis(0.4, 0.22)} />
          </>
        ) : null}
        {jenis === "tanya" ? (
          <>
            <motion.path d="M26.5 26a5.5 5.5 0 1 1 7.6 5.1c-1.3.6-2.1 1.8-2.1 3.2v1.2" {...sapuan} {...garis(0.15, 0.45)} />
            <motion.circle cx="32" cy="42.5" r="1.9" fill="#fff" initial={{ scale: diam ? 1 : 0 }} animate={{ scale: 1 }} transition={{ delay: diam ? 0 : 0.55 }} />
          </>
        ) : null}
        {jenis === "bahaya" ? (
          <>
            <motion.path d="M32 21v13" {...sapuan} {...garis(0.15, 0.3)} />
            <motion.circle cx="32" cy="42" r="1.9" fill="#fff" initial={{ scale: diam ? 1 : 0 }} animate={{ scale: 1 }} transition={{ delay: diam ? 0 : 0.45 }} />
          </>
        ) : null}
      </motion.svg>
    </div>
  );
}

function IsiKonfirmasi({ isi }: { isi: Extract<Isi, { jenis: "konfirmasi" }> }) {
  const diam = !!useReducedMotion();
  const [jalan, setJalan] = useState(false);
  const jenis = isi.bahaya ? "bahaya" : "tanya";

  const ya = async () => {
    if (jalan) return;
    if (!isi.aksi) {
      isi.selesai(true);
      if (keadaan) atur({ ...keadaan, buka: false });
      return;
    }
    setJalan(true);
    try {
      await isi.aksi();
      isi.selesai(true);
      // Aksi biasanya memanggil toast.success sendiri (modal berganti jadi "Berhasil"); kalau tidak, tutup.
      if (keadaan?.isi === isi) atur({ ...keadaan, buka: false });
    } catch (error) {
      isi.selesai(false);
      tampilkanHasil("gagal", error instanceof Error && error.message ? error.message : "Aksi gagal. Coba lagi.");
    }
  };

  return (
    <>
      <Ikon jenis={jenis} diam={diam} />
      <div className="mt-4 text-center">
        <DialogPrimitive.Title className="text-lg font-semibold text-foreground">{isi.judul}</DialogPrimitive.Title>
        {isi.pesan ? <DialogPrimitive.Description className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">{isi.pesan}</DialogPrimitive.Description> : null}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <Button variant="outline" size="lg" disabled={jalan} onClick={tutup}>
          {isi.teksBatal ?? "Batal"}
        </Button>
        <Button size="lg" className={isi.bahaya ? "bg-[#d92d20] text-white hover:bg-[#b42318]" : undefined} disabled={jalan} onClick={ya} autoFocus={!isi.bahaya}>
          {jalan ? <Loader2 className="size-4 animate-spin" /> : null}
          {isi.teksYa ?? "Ya, lanjutkan"}
        </Button>
      </div>
    </>
  );
}

function IsiHasil({ isi, id }: { isi: Extract<Isi, { jenis: "berhasil" | "gagal" }>; id: number }) {
  const diam = !!useReducedMotion();
  const w = WARNA[isi.jenis];
  useEffect(() => {
    if (isi.jenis !== "berhasil") return;
    const t = setTimeout(() => {
      if (keadaan?.id === id) atur({ ...keadaan, buka: false });
    }, LAMA_BERHASIL);
    return () => clearTimeout(t);
  }, [isi.jenis, id]);

  return (
    <>
      <Ikon jenis={isi.jenis} diam={diam} />
      <div className="mt-4 text-center">
        <DialogPrimitive.Title className="text-lg font-semibold" style={{ color: w.teks }}>{w.judul}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-foreground break-words">{isi.pesan}</DialogPrimitive.Description>
      </div>
      <Button size="lg" variant={isi.jenis === "gagal" ? "outline" : "default"} className="mt-6 w-full" onClick={tutup} autoFocus>
        {isi.jenis === "gagal" ? "Tutup" : "Oke"}
      </Button>
      {isi.jenis === "berhasil" && !diam && keadaan?.id === id && keadaan.buka ? (
        <motion.span
          className="absolute inset-x-0 bottom-0 h-1 origin-left"
          style={{ backgroundColor: w.utama }}
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: LAMA_BERHASIL / 1000, ease: "linear" }}
        />
      ) : null}
    </>
  );
}

export function PopupGlobal() {
  const k = useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => keadaan,
    () => null,
  );
  const diam = !!useReducedMotion();
  // Keadaan gak pernah dikosongkan (cuma `buka: false`), jadi isinya tetap tampil selama animasi tutup.
  const tampil = k;

  return (
    <DialogPrimitive.Root open={!!k?.buka} onOpenChange={(o) => { if (!o) tutup(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[100] bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <DialogPrimitive.Popup
          className="fixed left-1/2 top-1/2 z-[101] w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
        >
          {tampil ? (
            <motion.div
              key={tampil.id}
              className="relative overflow-hidden rounded-2xl border bg-popover px-6 pb-6 pt-7 text-popover-foreground shadow-2xl shadow-black/20"
              initial={diam ? false : { opacity: 0, scale: 0.85, y: 12 }}
              animate={
                diam
                  ? undefined
                  : tampil.isi.jenis === "gagal"
                    ? { opacity: 1, scale: 1, y: 0, x: [0, -9, 9, -6, 6, -2, 0] }
                    : { opacity: 1, scale: 1, y: 0 }
              }
              transition={{ type: "spring", stiffness: 360, damping: 24, x: { duration: 0.5, delay: 0.45 } }}
            >
              {tampil.isi.jenis === "konfirmasi" ? <IsiKonfirmasi isi={tampil.isi} /> : <IsiHasil isi={tampil.isi} id={tampil.id} />}
            </motion.div>
          ) : null}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
