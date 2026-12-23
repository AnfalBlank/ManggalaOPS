"use client";

// Preloader dari 21st.dev (@info-mdshakeeb/preloader), warnanya disesuaikan ke biru Manggala.
// Sapaan berganti-ganti, lalu layar naik ke atas dengan lengkungan SVG.
import { motion, type Variants } from "framer-motion";
import { useEffect, useState } from "react";

const KATA = ["Halo", "Hello", "Bonjour", "Ciao", "Olà", "やあ", "Hallå", "Guten tag", "Selamat datang"];

const LATAR = "#0b3a63"; // biru tua panel login

const muncul: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: 0.9, transition: { duration: 1, delay: 0.2 } },
};

const naik: Variants = {
  initial: { top: 0 },
  exit: { top: "-100vh", transition: { duration: 0.8, ease: [0.76, 0, 0.24, 1], delay: 0.2 } },
};

export default function Preloader({ onComplete }: { onComplete?: () => void }) {
  const [index, setIndex] = useState(0);
  const [ukuran, setUkuran] = useState({ width: 0, height: 0 });
  const [keluar, setKeluar] = useState(false);

  useEffect(() => {
    const ukur = () => setUkuran({ width: window.innerWidth, height: window.innerHeight });
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, []);

  useEffect(() => {
    if (index === KATA.length - 1) {
      const t1 = setTimeout(() => setKeluar(true), 1000);
      const t2 = setTimeout(() => onComplete?.(), 2000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    const t = setTimeout(() => setIndex((i) => i + 1), index === 0 ? 1000 : 150);
    return () => clearTimeout(t);
  }, [index, onComplete]);

  const { width: w, height: h } = ukuran;
  const jalurAwal = `M0 0 L${w} 0 L${w} ${h} Q${w / 2} ${h + 300} 0 ${h} L0 0`;
  const jalurAkhir = `M0 0 L${w} 0 L${w} ${h} Q${w / 2} ${h} 0 ${h} L0 0`;
  const lengkung: Variants = {
    initial: { d: jalurAwal, transition: { duration: 0.7, ease: [0.76, 0, 0.24, 1] } },
    exit: { d: jalurAkhir, transition: { duration: 0.7, ease: [0.76, 0, 0.24, 1], delay: 0.3 } },
  };

  return (
    <motion.div
      variants={naik}
      initial="initial"
      animate={keluar ? "exit" : "initial"}
      className="fixed inset-0 z-[9999] flex h-screen w-screen items-center justify-center"
      style={{ backgroundColor: LATAR }}
      role="status"
      aria-label="Memuat ManggalaOPS"
    >
      {w > 0 && (
        <>
          <motion.p
            variants={muncul}
            initial="initial"
            animate="enter"
            className="absolute z-10 flex items-center text-4xl font-medium text-white md:text-5xl lg:text-6xl"
          >
            <span className="mr-2.5 block h-2.5 w-2.5 rounded-full bg-[#23a7f6]" />
            {KATA[index]}
          </motion.p>
          <svg className="absolute top-0 h-[calc(100%+300px)] w-full" aria-hidden>
            <motion.path variants={lengkung} initial="initial" animate={keluar ? "exit" : "initial"} fill={LATAR} />
          </svg>
        </>
      )}
    </motion.div>
  );
}
