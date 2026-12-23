"use client";

import { cva } from "class-variance-authority";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, FileImage, FileText, Loader2, X, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import type { KeadaanUnggah } from "@/lib/unggah";

// Kartu progres unggah file: nama, ukuran, persen, dan bar progres.
// Mengikuti ide "Progress Card" (21st.dev, @kavikatiyar), disesuaikan ke token warna CRM ini.

const kartu = cva("relative flex w-full items-center gap-3 overflow-hidden rounded-lg border bg-card p-3 text-sm", {
  variants: {
    status: {
      mengunggah: "border-border",
      selesai: "border-[#00b894]/40",
      gagal: "border-[#ec4647]/40 bg-[#fdecec]/40",
    },
  },
  defaultVariants: { status: "mengunggah" },
});

const isiBar = cva("h-full rounded-full", {
  variants: {
    status: {
      mengunggah: "bg-primary",
      selesai: "bg-[#00b894]",
      gagal: "bg-[#ec4647]",
    },
  },
});

export function ukuranFile(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProgressCard({
  keadaan,
  onBatal,
  onTutup,
  className,
}: {
  keadaan: KeadaanUnggah | null;
  onBatal?: () => void;
  onTutup?: () => void;
  className?: string;
}) {
  const kurangiGerak = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {keadaan ? (
        <motion.div
          key="kartu-unggah"
          initial={kurangiGerak ? { opacity: 0 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={cn(kartu({ status: keadaan.status }), className)}
          role="status"
          aria-live="polite"
        >
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-md",
              keadaan.status === "gagal" ? "bg-[#ec4647]/10 text-[#b42318]" : "bg-primary/10 text-primary",
            )}
          >
            {/\.(png|jpe?g|webp|gif)$/i.test(keadaan.namaFile) ? <FileImage className="size-4.5" /> : <FileText className="size-4.5" />}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate font-medium text-foreground" title={keadaan.namaFile}>{keadaan.namaFile}</span>
              <span className="shrink-0 tabular-nums text-xs font-semibold text-foreground">
                {keadaan.status === "gagal" ? "Gagal" : `${keadaan.progres}%`}
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={keadaan.progres}
              aria-label={`Unggah ${keadaan.namaFile}`}
            >
              <motion.div
                className={isiBar({ status: keadaan.status })}
                initial={false}
                animate={{ width: `${keadaan.status === "gagal" ? 100 : keadaan.progres}%` }}
                transition={kurangiGerak ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 24 }}
              />
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              {keadaan.status === "mengunggah" ? (
                <><Loader2 className="size-3 animate-spin" /> Mengunggah · {ukuranFile(keadaan.ukuran)}</>
              ) : keadaan.status === "selesai" ? (
                <><CheckCircle2 className="size-3 text-[#006c10]" /> <span className="text-[#006c10]">Terunggah</span> · {ukuranFile(keadaan.ukuran)}</>
              ) : (
                <><XCircle className="size-3 text-[#b42318]" /> <span className="truncate text-[#b42318]">{keadaan.pesan ?? "Unggah gagal"}</span></>
              )}
            </div>
          </div>

          {keadaan.status === "mengunggah" && onBatal ? (
            <button type="button" onClick={onBatal} aria-label="Batalkan unggahan" className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="size-4" />
            </button>
          ) : keadaan.status !== "mengunggah" && onTutup ? (
            <button type="button" onClick={onTutup} aria-label="Tutup" className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="size-4" />
            </button>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
