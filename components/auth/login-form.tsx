"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Clock, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { catatAktivitas } from "@/components/auth/logout-otomatis";
import { toast } from "@/components/ui/notifikasi";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/";
  const keluarKarenaDiam = searchParams.get("keluar") === "diam";
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lihatPassword, setLihatPassword] = useState(false);
  const [salah, setSalah] = useState<string | null>(null);

  const disabled = loading || !email.trim() || password.length < 1;

  return (
    <form
      className="space-y-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setSalah(null);
        try {
          setLoading(true);
          const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            setSalah(payload.error ?? "Email atau password salah");
            return;
          }
          catatAktivitas();
          toast.success(`Masuk sebagai ${payload.user?.name ?? "user"}`);
          router.push(next.startsWith("/") ? next : "/");
          router.refresh();
        } catch {
          setSalah("Tidak bisa terhubung ke server. Cek internet lalu coba lagi.");
        } finally {
          setLoading(false);
        }
      }}
    >
      {keluarKarenaDiam ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800" role="status">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Anda keluar otomatis karena 30 menit tidak ada aktivitas. Silakan masuk lagi.</span>
        </div>
      ) : null}
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder="nama@email.com"
            required
            className="h-11 pl-9"
            value={email}
            onChange={(event) => { setEmail(event.target.value); setSalah(null); }}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input
            id="password"
            type={lihatPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Password"
            required
            minLength={8}
            className="h-11 pr-11 pl-9"
            value={password}
            onChange={(event) => { setPassword(event.target.value); setSalah(null); }}
          />
          <button
            type="button"
            className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={lihatPassword ? "Sembunyikan password" : "Tampilkan password"}
            aria-pressed={lihatPassword}
            onClick={() => setLihatPassword((v) => !v)}
          >
            {lihatPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      {salah ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {salah}
        </p>
      ) : null}

      <Button type="submit" className="h-11 w-full gap-2 text-base" disabled={disabled}>
        {loading ? <><Loader2 className="size-4 animate-spin" /> Memeriksa…</> : "Masuk"}
      </Button>
    </form>
  );
}
