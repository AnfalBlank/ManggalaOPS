import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { PopupGlobal } from "@/components/ui/popup-global";

// Plus Jakarta Sans: huruf yang dirancang buat identitas kota Jakarta, angkanya jelas buat nominal rupiah.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PT. Manggala Utama Indonesia - ERP",
  description: "Enterprise Resource Planning for PT. Manggala Utama Indonesia",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground overflow-hidden">
        <TooltipProvider>
          {children}
          <Toaster position="top-center" richColors />
          <PopupGlobal />
        </TooltipProvider>
      </body>
    </html>
  );
}
