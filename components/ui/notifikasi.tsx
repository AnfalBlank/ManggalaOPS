"use client";

import { toast as sonner } from "sonner";

import { tampilkanHasil } from "@/components/ui/popup-global";

/**
 * Pengganti `toast` dari sonner. `toast.success` dan `toast.error` muncul sebagai modal animasi
 * berhasil/gagal di tengah layar; jenis lain (info, loading, dll.) tetap notifikasi kecil bawaan.
 */
export const toast = Object.assign((...args: Parameters<typeof sonner>) => sonner(...args), sonner, {
  success: (pesan: string) => tampilkanHasil("berhasil", String(pesan)),
  error: (pesan: string) => tampilkanHasil("gagal", String(pesan)),
});

export { konfirmasi, tanyaSimpan } from "@/components/ui/popup-global";
