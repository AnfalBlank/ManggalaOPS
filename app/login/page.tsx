import { Suspense } from "react";
import Image from "next/image";

import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-8 shadow-xl border">
        <div className="mb-8 text-center">
          <h1 className="flex justify-center mb-4">
            <Image
              src="/logo-lengkap.png"
              alt="PT. Manggala Utama Indonesia"
              width={1145}
              height={178}
              className="h-auto w-full max-w-md"
              priority
            />
          </h1>
          <p className="text-lg font-semibold text-primary">ManggalaOPS</p>
          <p className="text-sm text-slate-500 mt-3 leading-6 max-w-xl mx-auto">
            Pusat kendali operasional untuk mengelola client, penawaran, proyek, invoicing, surat jalan, keuangan, dan koordinasi internal PT. Manggala Utama Indonesia secara lebih rapi, cepat, dan terintegrasi. Silakan login menggunakan akun yang telah dibuat administrator.
          </p>
        </div>
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
