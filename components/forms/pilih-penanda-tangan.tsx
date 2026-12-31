"use client";

import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Penanda tangan dokumen dipilih dari daftar user. Jabatan & tanda tangan diambil dari profil masing-masing
// (menu Profil saya). Dipakai di form tagihan, penawaran, surat jalan, dan kwitansi.

export type PenandaTangan = { id: number; name: string; jobTitle: string | null; role: string; adaTtd: boolean };

type Awal = { userId?: number | null; name?: string | null; title?: string | null };

export function usePenandaTangan(open: boolean, awal: Awal = {}) {
  const [userId, setUserId] = useState(awal.userId ? String(awal.userId) : "");
  const [name, setName] = useState(awal.name ?? "");
  const [title, setTitle] = useState(awal.title ?? "");
  const [daftar, setDaftar] = useState<PenandaTangan[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let aktif = true;
    fetch("/api/penanda-tangan")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: PenandaTangan[]) => {
        if (aktif) setDaftar(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (aktif) setDaftar([]);
      });
    return () => {
      aktif = false;
    };
  }, [open]);

  // Dokumen lama (belum punya user id) / nama bawaan Setelan: cocokkan dari nama.
  const idPenanda = userId || String(daftar?.find((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase())?.id ?? "");
  const terpilih = daftar?.find((p) => String(p.id) === idPenanda) ?? null;

  const pilih = (id: string | null) => {
    const p = daftar?.find((x) => String(x.id) === id);
    if (!p) return;
    setUserId(String(p.id));
    setName(p.name);
    if (p.jobTitle) setTitle(p.jobTitle);
  };

  /** Ganti nama/jabatan dari sumber lain (Setelan, tagihan asal) tanpa memilih user tertentu. */
  const isiBawaan = (n?: string | null, t?: string | null) => {
    setUserId("");
    if (n) setName(n);
    if (t) setTitle(t);
  };

  return {
    daftar,
    terpilih,
    idPenanda,
    name,
    title,
    setName,
    setTitle,
    pilih,
    isiBawaan,
    /** Field yang dikirim ke API. Server mengambil ulang nama & jabatan dari profil user kalau id ada. */
    nilaiKirim: { signatoryUserId: idPenanda ? Number(idPenanda) : null, signatoryName: name, signatoryTitle: title },
  };
}

export function KolomPenandaTangan({ p, label = "Penanda tangan", className = "md:col-span-2" }: { p: ReturnType<typeof usePenandaTangan>; label?: string; className?: string }) {
  if (!p.daftar || p.daftar.length === 0) {
    // Daftar belum termuat / gagal: isian manual sebagai cadangan.
    return (
      <>
        <div className="grid gap-2"><Label>Nama penanda tangan</Label><Input value={p.name} onChange={(e) => p.setName(e.target.value)} placeholder={p.daftar === null ? "Memuat daftar…" : ""} /></div>
        <div className="grid gap-2"><Label>Jabatan penanda tangan</Label><Input value={p.title} onChange={(e) => p.setTitle(e.target.value)} /></div>
      </>
    );
  }
  const t = p.terpilih;
  return (
    <div className={`grid gap-2 ${className}`}>
      <Label>{label}</Label>
      <Select value={p.idPenanda} onValueChange={p.pilih}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Pilih orang">{t ? `${t.name}${t.jobTitle ? ` · ${t.jobTitle}` : ""}` : p.name || "Pilih orang"}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {p.daftar.map((u) => (
            <SelectItem key={u.id} value={String(u.id)}>
              {u.name}{u.jobTitle ? ` · ${u.jobTitle}` : " · jabatan belum diisi"}{u.adaTtd ? "" : " · belum ada TTD"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {t ? (
        <p className="text-xs text-muted-foreground">
          Jabatan di PDF: <span className="font-medium text-foreground">{t.jobTitle || p.title || "-"}</span>
          {" · "}
          {t.adaTtd ? <span className="text-emerald-700">tanda tangan ikut tercetak</span> : <span className="text-amber-700">belum upload tanda tangan (isi di menu Profil saya)</span>}
        </p>
      ) : (
        <p className="text-xs text-amber-700">{p.name ? `"${p.name}" belum terdaftar sebagai user. ` : ""}Pilih orang yang menandatangani supaya jabatan & tanda tangannya ikut tercetak.</p>
      )}
    </div>
  );
}
