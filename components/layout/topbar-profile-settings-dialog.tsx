"use client";

import { useEffect, useState } from "react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type UserProfil = { name: string; email: string; role: string; avatarUrl?: string | null; jobTitle?: string | null };

// Perkecil gambar TTD di browser (maks 600×240, PNG supaya latar transparan tetap) sebelum disimpan sebagai data URL.
function perkecilTtd(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error("Pilih gambar PNG, JPG, atau WEBP"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, 600 / img.width, 240 / img.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * skala));
      canvas.height = Math.max(1, Math.round(img.height * skala));
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gambar tidak bisa dibaca"));
    };
    img.src = url;
  });
}

export function TopbarProfileSettingsDialog({ open, onOpenChange, user }: { open: boolean; onOpenChange: (open: boolean) => void; user?: UserProfil }) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? "");
  const [password, setPassword] = useState("");
  // undefined = belum dimuat / tidak diubah; null = tidak ada atau dihapus.
  const [ttd, setTtd] = useState<string | null | undefined>(undefined);
  const [ttdDiubah, setTtdDiubah] = useState(false);

  useEffect(() => {
    if (!open) return;
    let aktif = true;
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (!aktif || !p) return;
        setJobTitle(p.jobTitle ?? "");
        setTtd(p.signatureImage ?? null);
        setTtdDiubah(false);
      })
      .catch(() => null);
    return () => {
      aktif = false;
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Profil saya</DialogTitle>
          <DialogDescription>Ubah nama, jabatan, tanda tangan, foto, email, dan password Anda.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2"><Label>Nama</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="grid gap-2"><Label>Jabatan</Label><Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Contoh: Manager Marketing" /></div>
          </div>
          <div className="grid gap-2">
            <Label>Tanda tangan</Label>
            <p className="-mt-1 text-xs text-muted-foreground">Dipakai di PDF tagihan kalau Anda dipilih sebagai penanda tangan. PNG latar transparan paling rapi.</p>
            <div className="flex flex-wrap items-center gap-3">
              {ttd ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ttd} alt="Tanda tangan" className="h-16 max-w-48 rounded border bg-white object-contain p-1" />
              ) : (
                <span className="text-xs italic text-muted-foreground">{ttd === undefined ? "Memuat…" : "Belum ada tanda tangan"}</span>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="text-xs"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    setTtd(await perkecilTtd(file));
                    setTtdDiubah(true);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Gambar tidak bisa dipakai");
                  }
                }}
              />
              {ttd ? <Button type="button" variant="outline" size="sm" onClick={() => { setTtd(null); setTtdDiubah(true); }}>Hapus</Button> : null}
            </div>
          </div>
          <div className="grid gap-2"><Label>Email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="grid gap-2"><Label>Link foto profil</Label><Input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://... atau data:image/..." /></div>
          <div className="grid gap-2"><Label>Password baru</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Kosongin kalau tidak diganti" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={async () => {
            if (!(await tanyaSimpan("Simpan perubahan profil?"))) return;
            const response = await fetch('/api/profile', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, email, avatarUrl, jobTitle, password, ...(ttdDiubah ? { signatureImage: ttd ?? null } : {}) }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
              toast.error(payload.error ?? 'Gagal menyimpan profil');
              return;
            }
            toast.success('Profil disimpan');
            setPassword('');
            onOpenChange(false);
            window.location.reload();
          }}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
