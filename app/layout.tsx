import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { PopupGlobal } from "@/components/ui/popup-global";
import { DaftarServiceWorker } from "@/components/pwa/daftar-service-worker";
import { PreloaderAwal, SKRIP_PRELOADER } from "@/components/layout/preloader-awal";
import { LoaderPindahHalaman } from "@/components/layout/loader-pindah-halaman";

// Plus Jakarta Sans: huruf yang dirancang buat identitas kota Jakarta, angkanya jelas buat nominal rupiah.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PT. Manggala Utama Indonesia - ERP",
  description: "Enterprise Resource Planning for PT. Manggala Utama Indonesia",
  applicationName: "ManggalaOPS",
  // Dipasang di layar utama iPhone/iPad: buka layar penuh, nama di bawah ikon "ManggalaOPS".
  appleWebApp: { capable: true, title: "ManggalaOPS", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Preloader cuma sekali per buka aplikasi: kalau sudah, disembunyikan sebelum layar sempat kedip. */}
        <script dangerouslySetInnerHTML={{ __html: SKRIP_PRELOADER }} />
      </head>
      <body className="min-h-full bg-background text-foreground overflow-hidden">
        <TooltipProvider>
          {children}
          <Toaster position="top-center" richColors />
          <PopupGlobal />
          <DaftarServiceWorker />
          <PreloaderAwal />
          <Suspense fallback={null}>
            <LoaderPindahHalaman />
          </Suspense>
        </TooltipProvider>
      </body>
    </html>
  );
}
