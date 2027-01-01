import { NextRequest, NextResponse } from "next/server";

import { ensure, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { daftarAkunKasBank } from "@/lib/kas-bank";
import { batasTutupBuku, labelPeriode, periodeTerkunci } from "@/lib/periode-kunci";
import { bacaAngka, bacaTanggal, type BarisMutasi } from "@/lib/mutasi-parser";
import { cocokkanOtomatis, simpanMutasi } from "@/lib/rekonsiliasi";

// POST { accountCode, baris: [{date, description, amount, balance}] } → simpan mutasi rekening + cocokkan otomatis.
// POST { accountCode, cocokkanSaja: true } → hanya jalankan pencocokan otomatis.
export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const body = await request.json();
    const accountCode = trimString(body.accountCode, 20);
    ensure((await daftarAkunKasBank()).some((a) => a.code === accountCode), "Akun kas/bank tidak dikenal");
    if (body.cocokkanSaja === true) {
      const dicocokkan = await cocokkanOtomatis(accountCode);
      return NextResponse.json({ ok: true, dicocokkan });
    }
    ensure(Array.isArray(body.baris) && body.baris.length > 0, "Tidak ada baris mutasi yang dikirim");
    ensure(body.baris.length <= 2000, "Maksimal 2.000 baris sekali impor");
    const tahun = new Date().getFullYear();
    const baris: BarisMutasi[] = [];
    for (const b of body.baris as Record<string, unknown>[]) {
      const date = bacaTanggal(String(b.date ?? ""), tahun);
      const amount = typeof b.amount === "number" ? b.amount : bacaAngka(String(b.amount ?? ""));
      ensure(date && amount != null && Number.isFinite(amount) && amount !== 0, "Ada baris mutasi yang tanggal/nominalnya tidak valid");
      const balance = b.balance == null || b.balance === "" ? null : typeof b.balance === "number" ? b.balance : bacaAngka(String(b.balance));
      baris.push({ date, description: trimString(b.description, 300) || "(tanpa keterangan)", amount, balance });
    }
    const batas = await batasTutupBuku();
    const terkunci = baris.filter((b) => periodeTerkunci(b.date.slice(0, 7), batas));
    ensure(terkunci.length === 0, `${terkunci.length} baris mutasi bertanggal di bulan yang sudah ditutup buku${batas ? ` (sampai ${labelPeriode(batas)})` : ""}. Hapus baris itu dari teks yang ditempel.`);
    const hasil = await simpanMutasi(accountCode, baris, user.id);
    const dicocokkan = await cocokkanOtomatis(accountCode);
    await audit({ userId: user.id, action: "mutasi.import", entity: "mutasi_bank", entityId: accountCode, payload: { ...hasil, dicocokkan } });
    return NextResponse.json({ ok: true, ...hasil, dicocokkan });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan mutasi rekening");
  }
}
