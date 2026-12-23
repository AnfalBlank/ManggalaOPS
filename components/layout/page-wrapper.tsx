"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";

// Pindah halaman cukup fade tipis; gak ada geser-geser biar terasa cepat.
export function PageWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const kurangiGerak = useReducedMotion();

  return (
    <motion.div
      key={pathname}
      initial={kurangiGerak ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="relative min-w-0 h-full"
    >
      <div className="relative w-full p-4 md:p-6 xl:p-8 space-y-6 max-w-[1600px] mx-auto">{children}</div>
    </motion.div>
  );
}
