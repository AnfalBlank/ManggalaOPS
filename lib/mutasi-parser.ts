// Pembaca mutasi rekening koran yang ditempel (copy dari internet banking) atau file CSV.
// Tanpa dependensi server, jadi dipakai di browser (pratinjau) dan di server (validasi).
// Kolom dikenali dari judulnya: tanggal, keterangan, debit/kredit (atau satu kolom nominal dengan tanda / DB-CR), saldo.

export type BarisMutasi = { date: string; description: string; amount: number; balance: number | null };
export type HasilBacaMutasi = { baris: BarisMutasi[]; dilewati: number; catatan: string[] };

const BULAN: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Tanggal → "YYYY-MM-DD". Format dd/mm/yyyy, dd-mm-yy, yyyy-mm-dd, "05 Des 2026", dd/mm (tahun dari `tahunBawaan`). */
export function bacaTanggal(teks: string, tahunBawaan: number): string | null {
  const t = teks.trim().replace(/^'/, "");
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return cekTanggal(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/);
  if (m) {
    let y = m[3] ? +m[3] : tahunBawaan;
    if (y < 100) y += 2000;
    return cekTanggal(y, +m[2], +m[1]);
  }
  m = t.match(/^(\d{1,2})[\s-]+([A-Za-z]{3})[A-Za-z]*[\s-]+(\d{2,4})/);
  if (m) {
    const bulan = BULAN[m[2].toLowerCase()];
    let y = +m[3];
    if (y < 100) y += 2000;
    return bulan ? cekTanggal(y, bulan, +m[1]) : null;
  }
  return null;
}

function cekTanggal(y: number, m: number, d: number) {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** "1.500.000,00" / "1,500,000.00" / "-250000" / "1,500,000.00 CR" → angka (tanda dari DB/CR kalau ada). */
export function bacaAngka(teks: string): number | null {
  let t = teks.trim().replace(/^'/, "").replace(/\s+/g, " ");
  if (!t || t === "-") return null;
  let tanda = 1;
  if (/\b(db|d|dr|debit|debet)\b\.?$/i.test(t)) tanda = -1;
  t = t.replace(/\b(cr|c|kr|db|d|dr|debit|debet|kredit|credit)\b\.?$/i, "").trim();
  if (/^\(.*\)$/.test(t)) {
    tanda = -1;
    t = t.slice(1, -1);
  }
  t = t.replace(/rp\.?/i, "").replace(/\s/g, "");
  if (t.startsWith("-")) {
    tanda = -tanda;
    t = t.slice(1);
  } else if (t.startsWith("+")) t = t.slice(1);
  if (!/^[\d.,]+$/.test(t)) return null;
  const titik = t.lastIndexOf(".");
  const koma = t.lastIndexOf(",");
  if (titik >= 0 && koma >= 0) {
    t = koma > titik ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  } else if (koma >= 0) {
    // "1,500,000" (pemisah ribuan) vs "1500,50" (desimal)
    t = /,\d{3}(,|$)/.test(t) && !/,\d{1,2}$/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
  } else if (titik >= 0) {
    t = /\.\d{3}(\.|$)/.test(t) && !/\.\d{1,2}$/.test(t) ? t.replace(/\./g, "") : t;
  }
  const n = Number(t);
  return Number.isFinite(n) ? tanda * n : null;
}

function pisahBaris(baris: string, pemisah: string): string[] {
  if (pemisah === "\t") return baris.split("\t");
  const hasil: string[] = [];
  let isi = "";
  let kutip = false;
  for (let i = 0; i < baris.length; i++) {
    const c = baris[i];
    if (c === '"') {
      if (kutip && baris[i + 1] === '"') {
        isi += '"';
        i++;
      } else kutip = !kutip;
    } else if (c === pemisah && !kutip) {
      hasil.push(isi);
      isi = "";
    } else isi += c;
  }
  hasil.push(isi);
  return hasil;
}

type Kolom = { tanggal: number; keterangan: number[]; debit: number; kredit: number; nominal: number; saldo: number; dbcr: number };

function cariKolom(judul: string[]): Kolom | null {
  const j = judul.map((x) => x.trim().toLowerCase());
  const idx = (pola: RegExp, kecuali: number[] = []) => j.findIndex((x, i) => pola.test(x) && !kecuali.includes(i));
  const tanggal = idx(/^(tgl|tanggal|date|trans(action)?\.? ?date|posting date|tanggal transaksi)/);
  if (tanggal < 0) return null;
  const keterangan = j.map((x, i) => (/(keterangan|deskripsi|description|uraian|remark|berita|transaction code|reference|referensi)/.test(x) ? i : -1)).filter((i) => i >= 0 && i !== tanggal);
  const debit = idx(/^(debit|debet|db|mutasi debet|mutasi debit|keluar|withdrawal)/);
  const kredit = idx(/^(kredit|credit|cr|mutasi kredit|masuk|deposit)/);
  const saldo = idx(/^(saldo|balance|saldo akhir|running balance)/);
  const nominal = idx(/^(jumlah|nominal|amount|mutasi|nilai)/);
  const dbcr = idx(/^(db\/cr|d\/k|dk|cr\/db|jenis|type)$/);
  if (debit < 0 && kredit < 0 && nominal < 0) return null;
  return { tanggal, keterangan, debit, kredit, nominal, saldo, dbcr };
}

/** Baca teks mutasi. `tahunBawaan` dipakai kalau tanggal di mutasi tanpa tahun. */
export function bacaMutasi(teks: string, tahunBawaan: number): HasilBacaMutasi {
  const semua = teks.replace(/\r/g, "").split("\n").filter((b) => b.trim().length > 0);
  const catatan: string[] = [];
  if (semua.length === 0) return { baris: [], dilewati: 0, catatan: ["Teks mutasi kosong."] };
  const pemisah = ["\t", ";", ","].map((p) => ({ p, n: semua.slice(0, 20).reduce((s, b) => s + (b.split(p).length - 1), 0) })).sort((a, b) => b.n - a.n)[0].p;

  let kolom: Kolom | null = null;
  let mulai = 0;
  for (let i = 0; i < Math.min(semua.length, 30); i++) {
    const k = cariKolom(pisahBaris(semua[i], pemisah));
    if (k) {
      kolom = k;
      mulai = i + 1;
      break;
    }
  }
  if (!kolom) {
    return { baris: [], dilewati: semua.length, catatan: ["Judul kolom tidak dikenali. Pastikan baris pertama berisi judul seperti: Tanggal, Keterangan, Debit, Kredit, Saldo."] };
  }

  const baris: BarisMutasi[] = [];
  let dilewati = 0;
  for (const mentah of semua.slice(mulai)) {
    const sel = pisahBaris(mentah, pemisah);
    const date = bacaTanggal(sel[kolom.tanggal] ?? "", tahunBawaan);
    if (!date) {
      dilewati++;
      continue;
    }
    let amount: number | null = null;
    if (kolom.debit >= 0 || kolom.kredit >= 0) {
      const d = kolom.debit >= 0 ? Math.abs(bacaAngka(sel[kolom.debit] ?? "") ?? 0) : 0;
      const k = kolom.kredit >= 0 ? Math.abs(bacaAngka(sel[kolom.kredit] ?? "") ?? 0) : 0;
      amount = k - d;
    } else {
      amount = bacaAngka(sel[kolom.nominal] ?? "");
      const jenis = kolom.dbcr >= 0 ? (sel[kolom.dbcr] ?? "").trim().toLowerCase() : "";
      if (amount != null && jenis) amount = /^(d|db|dr|debit|debet|k?eluar)/.test(jenis) ? -Math.abs(amount) : Math.abs(amount);
    }
    if (amount == null || Math.abs(amount) < 0.005) {
      dilewati++;
      continue;
    }
    const description = kolom.keterangan.map((i) => (sel[i] ?? "").trim()).filter(Boolean).join(" · ").slice(0, 300) || "(tanpa keterangan)";
    const balance = kolom.saldo >= 0 ? bacaAngka(sel[kolom.saldo] ?? "") : null;
    baris.push({ date, description, amount: Math.round(amount * 100) / 100, balance });
  }
  if (dilewati > 0) catatan.push(`${dilewati} baris dilewati (bukan baris transaksi, misalnya saldo awal/akhir atau baris kosong).`);
  return { baris, dilewati, catatan };
}
