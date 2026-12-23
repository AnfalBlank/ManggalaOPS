"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { CoreSpinLoader } from "@/components/ui/core-spin-loader";

const MINIMAL_MS = 500; // tampil minimal 1/2 detik
const BATAS_MS = 25000; // jaga-jaga kalau halaman gagal dimuat, loader gak nyangkut selamanya

// Loader tiap pindah halaman: muncul begitu link diklik (atau tombol back/forward),
// hilang setelah halaman tujuan selesai dimuat, minimal 0,5 detik.
// Halaman ini gak punya loading.tsx, jadi alamat baru baru berganti setelah datanya selesai diambil server.
export function LoaderPindahHalaman() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const alamat = `${pathname}?${searchParams.toString()}`;
  const [aktif, setAktif] = useState(false);
  const mulai = useRef(0);
  // Alamat halaman yang sedang tampil menurut React. Gak pakai window.location: pas tombol Back,
  // alamat browser sudah berganti duluan padahal halamannya belum.
  const alamatTampil = useRef(alamat);
  const alamatAwal = useRef(alamat);
  const alamatTujuan = useRef(alamat);
  useEffect(() => { alamatTampil.current = alamat; }, [alamat]);

  useEffect(() => {
    const kunciAlamat = (url: URL) => `${url.pathname}?${new URLSearchParams(url.search).toString()}`;
    const mulaiLoader = (tujuan: URL) => {
      mulai.current = Date.now();
      alamatAwal.current = alamatTampil.current;
      alamatTujuan.current = kunciAlamat(tujuan);
      setAktif(true);
    };

    const klik = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const tujuan = new URL(a.href, window.location.href);
      if (tujuan.origin !== window.location.origin) return;
      if (/\.[a-z0-9]+$/i.test(tujuan.pathname)) return; // file (PDF, gambar), bukan halaman
      const sekarang = new URL(window.location.href);
      if (tujuan.pathname === sekarang.pathname && tujuan.search === sekarang.search) return; // halaman yang sama / cuma #anchor
      mulaiLoader(tujuan);
    };

    // Back/forward: halaman yang sudah tersimpan bisa langsung tampil sebelum ini jalan, makanya dicek juga alamat tujuannya.
    const mundurMaju = () => mulaiLoader(new URL(window.location.href));

    document.addEventListener("click", klik, true);
    window.addEventListener("popstate", mundurMaju);
    return () => {
      document.removeEventListener("click", klik, true);
      window.removeEventListener("popstate", mundurMaju);
    };
  }, []);

  // Alamat berganti = halaman baru sudah tampil. Tunggu sisa waktu minimal, lalu sembunyikan.
  useEffect(() => {
    if (!aktif) return;
    const sudahPindah = alamat !== alamatAwal.current || alamat === alamatTujuan.current;
    const sisa = sudahPindah ? Math.max(0, MINIMAL_MS - (Date.now() - mulai.current)) : BATAS_MS;
    const t = setTimeout(() => setAktif(false), sisa);
    return () => clearTimeout(t);
  }, [aktif, alamat]);

  if (!aktif) return null;
  return (
    <div className="animate-in fade-in fixed inset-0 z-[80] grid place-items-center bg-background/80 backdrop-blur-[2px] duration-200" aria-busy="true">
      <CoreSpinLoader />
    </div>
  );
}
