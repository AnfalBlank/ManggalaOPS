"use client";

import { cloneElement, type MouseEvent, type ReactElement } from "react";

import { konfirmasi } from "@/components/ui/popup-global";

type ConfirmDialogProps = {
  trigger: ReactElement<{ onClick?: (e: MouseEvent) => void }>;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "destructive" | "default";
  onConfirm: () => Promise<void> | void;
};

/**
 * Tombol yang minta konfirmasi dulu lewat modal tengah layar (lihat popup-global).
 * Modal tetap terbuka dengan tombol berputar selama `onConfirm` jalan; kalau gagal, muncul modal "Gagal".
 *
 *   <ConfirmDialog
 *     trigger={<Button variant="outline">Hapus</Button>}
 *     title="Hapus tagihan ini?"
 *     description="Data akan dihapus permanen."
 *     variant="destructive"
 *     onConfirm={async () => { ... }}
 *   />
 */
export function ConfirmDialog({
  trigger,
  title = "Lanjutkan aksi ini?",
  description,
  confirmText = "Ya, lanjutkan",
  cancelText = "Batal",
  variant = "default",
  onConfirm,
}: ConfirmDialogProps) {
  return cloneElement(trigger, {
    onClick: (e: MouseEvent) => {
      trigger.props.onClick?.(e);
      if (e.defaultPrevented) return;
      void konfirmasi({
        judul: title,
        pesan: description,
        teksYa: variant === "destructive" && confirmText === "Hapus" ? "Ya, hapus" : confirmText,
        teksBatal: cancelText,
        bahaya: variant === "destructive",
        aksi: onConfirm,
      });
    },
  });
}
