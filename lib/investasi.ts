import { asc, desc, eq, isNotNull } from "drizzle-orm";

import { db } from "@/db";
import { clients, investasi, transaksiKas } from "@/db/schema";
import { ensure } from "@/lib/api-helpers";
import { daftarAkunKasBank } from "@/lib/kas-bank";
import { kunciTanggal } from "@/lib/masa-berlaku";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { jurnalTransaksiKas } from "@/lib/transaksi-kas";

// Investasi Manggala ke klien. Uang keluar/masuknya dicatat sebagai transaksi kas (investasi_id terisi):
// - pokok keluar / tambah pokok : keluar, lawan AKUN_INVESTASI (aset bertambah)
// - pengembalian pokok         : masuk,  lawan AKUN_INVESTASI (aset berkurang)
// - return bulanan              : masuk,  lawan AKUN_RETURN (pendapatan)

export const AKUN_INVESTASI = "1401";
export const AKUN_RETURN = "4004";

export type JenisGerakInvestasi = "pokok" | "tambah" | "kembali" | "return";

export const LABEL_GERAK: Record<JenisGerakInvestasi, string> = {
  pokok: "Dana investasi dikirim",
  tambah: "Tambah dana investasi",
  kembali: "Pengembalian pokok",
  return: "Return bulanan diterima",
};

export type GerakInvestasi = { id: number; tanggal: string; jenis: JenisGerakInvestasi; amount: number; accountCode: string; description: string };

export type RingkasanInvestasi = {
  id: number;
  clientId: number | null;
  clientName: string | null;
  clientContact: string | null;
  clientAddress: string | null;
  nama: string;
  pokokAwal: number;
  persenBulanan: number;
  tanggalMulai: string;
  status: string;
  catatan: string | null;
  sisaPokok: number;
  totalReturn: number;
  returnPerBulan: number;
  jumlahReturn: number;
  bulanJatuhTempo: number;
  kurangBulan: number;
  returnTerakhir: string | null;
  returnBulanIni: boolean;
  gerak: GerakInvestasi[];
};

/** Jumlah bulan penuh dari tanggal mulai sampai hari ini (jumlah return yang seharusnya sudah diterima). */
export function bulanBerjalan(mulai: string, hariIni: string) {
  const [y1, m1, d1] = mulai.split("-").map(Number);
  const [y2, m2, d2] = hariIni.split("-").map(Number);
  let bulan = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) bulan -= 1;
  return Math.max(0, bulan);
}

function jenisGerak(t: { jenis: string; lawanAccountCode: string }): JenisGerakInvestasi {
  if (t.lawanAccountCode === AKUN_RETURN) return "return";
  if (t.jenis === "masuk") return "kembali";
  return "pokok";
}

export async function daftarInvestasi(now = new Date()): Promise<RingkasanInvestasi[]> {
  const [rows, gerak] = await Promise.all([
    db
      .select({
        id: investasi.id,
        clientId: investasi.clientId,
        clientName: clients.name,
        clientContact: clients.contactPerson,
        clientAddress: clients.address,
        nama: investasi.nama,
        pokok: investasi.pokok,
        persenBulanan: investasi.persenBulanan,
        tanggalMulai: investasi.tanggalMulai,
        status: investasi.status,
        catatan: investasi.catatan,
      })
      .from(investasi)
      .leftJoin(clients, eq(clients.id, investasi.clientId))
      .orderBy(desc(investasi.id)),
    db
      .select({ id: transaksiKas.id, investasiId: transaksiKas.investasiId, date: transaksiKas.date, jenis: transaksiKas.jenis, lawanAccountCode: transaksiKas.lawanAccountCode, accountCode: transaksiKas.accountCode, amount: transaksiKas.amount, description: transaksiKas.description })
      .from(transaksiKas)
      .where(isNotNull(transaksiKas.investasiId))
      .orderBy(asc(transaksiKas.date), asc(transaksiKas.id)),
  ]);
  const hariIni = kunciTanggal(now);
  const bulanIni = hariIni.slice(0, 7);

  return rows.map((r) => {
    const milik = gerak.filter((g) => g.investasiId === r.id);
    const daftar: GerakInvestasi[] = milik.map((g) => ({ id: g.id, tanggal: kunciTanggal(g.date), jenis: jenisGerak(g), amount: g.amount, accountCode: g.accountCode, description: g.description }));
    const pertamaKeluar = daftar.find((g) => g.jenis === "pokok");
    for (const g of daftar) if (g.jenis === "pokok" && g !== pertamaKeluar) g.jenis = "tambah";
    const sisaPokok = daftar.reduce((s, g) => (g.jenis === "pokok" || g.jenis === "tambah" ? s + g.amount : g.jenis === "kembali" ? s - g.amount : s), 0);
    const returns = daftar.filter((g) => g.jenis === "return");
    const tanggalMulai = kunciTanggal(r.tanggalMulai);
    const bulanJatuhTempo = r.status === "aktif" ? bulanBerjalan(tanggalMulai, hariIni) : returns.length;
    return {
      id: r.id,
      clientId: r.clientId,
      clientName: r.clientName,
      clientContact: r.clientContact,
      clientAddress: r.clientAddress,
      nama: r.nama,
      pokokAwal: r.pokok,
      persenBulanan: r.persenBulanan,
      tanggalMulai,
      status: r.status,
      catatan: r.catatan,
      sisaPokok,
      totalReturn: returns.reduce((s, g) => s + g.amount, 0),
      returnPerBulan: Math.round((Math.max(sisaPokok, 0) * r.persenBulanan) / 100),
      jumlahReturn: returns.length,
      bulanJatuhTempo,
      kurangBulan: r.status === "aktif" ? Math.max(0, bulanJatuhTempo - returns.length) : 0,
      returnTerakhir: returns.at(-1)?.tanggal ?? null,
      returnBulanIni: returns.some((g) => g.tanggal.slice(0, 7) === bulanIni),
      gerak: daftar,
    };
  });
}

/** false kalau migrasi 0032 (tabel investasi / kolom investasi_id) belum dijalankan. */
export async function migrasiInvestasiSiap() {
  try {
    await db.select({ id: investasi.id }).from(investasi).limit(1);
    await db.select({ id: transaksiKas.investasiId }).from(transaksiKas).limit(1);
    return true;
  } catch (error) {
    if (/no such (table|column)/i.test(String(error instanceof Error ? `${error.message} ${(error as Error & { cause?: unknown }).cause ?? ""}` : error))) return false;
    throw error;
  }
}

async function cekRekening(accountCode: string) {
  ensure((await daftarAkunKasBank()).some((a) => a.code === accountCode), "Rekening kas/bank tidak dikenal");
}

async function simpanGerak(input: { investasiId: number; jenis: JenisGerakInvestasi; date: Date; accountCode: string; amount: number; description: string; userId: number }) {
  ensure(input.amount > 0, "Nominal harus lebih dari 0");
  await cekRekening(input.accountCode);
  await pastikanPeriodeTerbuka(input.date);
  const keluar = input.jenis === "pokok" || input.jenis === "tambah";
  const rows = await db
    .insert(transaksiKas)
    .values({
      date: input.date,
      jenis: keluar ? "keluar" : "masuk",
      accountCode: input.accountCode,
      lawanAccountCode: input.jenis === "return" ? AKUN_RETURN : AKUN_INVESTASI,
      amount: input.amount,
      description: input.description,
      investasiId: input.investasiId,
      createdBy: input.userId,
      createdAt: new Date(),
    })
    .returning({ id: transaksiKas.id });
  const id = rows[0]?.id;
  if (!id) throw new Error("Gagal menyimpan transaksi investasi");
  await jurnalTransaksiKas(id);
  return id;
}

export type InputInvestasiBaru = {
  clientId: number | null;
  nama: string;
  pokok: number;
  persenBulanan: number;
  tanggalMulai: Date;
  catatan: string | null;
  /** Rekening sumber dana. null = uang keluarnya tidak dicatat di sini (mis. sudah tercatat dengan cara lain). */
  accountCode: string | null;
};

export async function buatInvestasi(input: InputInvestasiBaru, userId: number) {
  ensure(input.nama.length > 0, "Nama investasi wajib diisi");
  ensure(input.pokok > 0, "Nilai pokok harus lebih dari 0");
  ensure(input.persenBulanan >= 0 && input.persenBulanan <= 100, "Persen return per bulan tidak valid");
  if (input.accountCode) {
    await cekRekening(input.accountCode);
    await pastikanPeriodeTerbuka(input.tanggalMulai);
  }
  const rows = await db
    .insert(investasi)
    .values({ clientId: input.clientId, nama: input.nama, pokok: input.pokok, persenBulanan: input.persenBulanan, tanggalMulai: input.tanggalMulai, catatan: input.catatan, status: "aktif", createdBy: userId, createdAt: new Date() })
    .returning({ id: investasi.id });
  const id = rows[0]?.id;
  if (!id) throw new Error("Gagal menyimpan investasi");
  if (input.accountCode) {
    await simpanGerak({ investasiId: id, jenis: "pokok", date: input.tanggalMulai, accountCode: input.accountCode, amount: input.pokok, description: `Investasi ke ${input.nama}`, userId });
  }
  return id;
}

export async function catatGerakInvestasi(investasiId: number, input: { jenis: JenisGerakInvestasi; date: Date; accountCode: string; amount: number; keterangan: string | null }, userId: number) {
  const inv = await db.query.investasi.findFirst({ where: eq(investasi.id, investasiId) });
  ensure(inv, "Investasi tidak ditemukan");
  ensure(["tambah", "kembali", "return"].includes(input.jenis), "Jenis transaksi tidak valid");
  const description = input.keterangan || `${LABEL_GERAK[input.jenis]}: ${inv.nama}`;
  return simpanGerak({ investasiId, jenis: input.jenis, date: input.date, accountCode: input.accountCode, amount: input.amount, description, userId });
}
