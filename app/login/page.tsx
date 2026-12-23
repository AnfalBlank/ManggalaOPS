import { Suspense } from "react";
import Image from "next/image";

import { LoginForm } from "@/components/auth/login-form";
import { PetunjukPasang } from "@/components/pwa/petunjuk-pasang";

const MODUL = ["Klien & penawaran", "Proyek & PO", "Tagihan & pembayaran", "Surat jalan", "Keuangan & pajak"];

export default function LoginPage() {
  return (
    <div className="h-svh overflow-y-auto bg-[#f3f7fb]">
      <div className="mx-auto grid min-h-svh w-full max-w-6xl lg:grid-cols-[1.05fr_1fr] lg:gap-0 lg:p-6">
        {/* Panel brand: cuma tampil di layar lebar (iPad landscape, laptop). */}
        <section className="relative hidden overflow-hidden rounded-l-3xl bg-[#0b3a63] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <Image
            src="/logo-ikon.png"
            alt=""
            width={552}
            height={769}
            aria-hidden
            className="pointer-events-none absolute -right-20 -bottom-16 h-[78%] w-auto opacity-[0.06] brightness-0 invert"
          />
          <div className="relative flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-white shadow-sm">
              <Image src="/logo-ikon.png" alt="" width={552} height={769} className="h-8 w-auto" priority />
            </span>
            <div className="leading-tight">
              <p className="text-base font-semibold">ManggalaOPS</p>
              <p className="text-sm text-sky-100/80">PT. Manggala Utama Indonesia</p>
            </div>
          </div>

          <div className="relative max-w-md space-y-5">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-balance">
              Semua urusan kantor, dari penawaran sampai laporan pajak, di satu tempat.
            </h2>
            <ul className="flex flex-wrap gap-2">
              {MODUL.map((modul) => (
                <li key={modul} className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-sm text-sky-50">
                  {modul}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-sm text-sky-100/70">© {new Date().getFullYear()} PT. Manggala Utama Indonesia</p>
        </section>

        {/* Form masuk */}
        <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:rounded-r-3xl lg:bg-white lg:px-14 lg:shadow-[0_1px_3px_rgba(11,58,99,0.08)]">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 lg:hidden">
              <Image src="/logo-lengkap.png" alt="PT. Manggala Utama Indonesia" width={1145} height={178} className="h-auto w-full max-w-[18rem]" priority />
            </div>

            <div className="mb-7 space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Masuk ke ManggalaOPS</h1>
              <p className="text-sm leading-6 text-slate-500">Pakai email dan password yang dibuatkan admin.</p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 lg:border-0 lg:p-0 lg:shadow-none">
              <Suspense fallback={null}>
                <LoginForm />
              </Suspense>
            </div>

            <p className="mt-6 text-center text-xs leading-5 text-slate-400">
              Lupa password? Hubungi admin untuk dibuatkan password baru.
            </p>

            <PetunjukPasang />

            <p className="mt-8 text-center text-xs text-slate-400 lg:hidden">© {new Date().getFullYear()} PT. Manggala Utama Indonesia</p>
          </div>
        </section>
      </div>
    </div>
  );
}
