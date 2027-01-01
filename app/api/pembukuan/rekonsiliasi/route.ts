import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { rekonsiliasiBank } from "@/db/schema";
import { ensure, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { daftarAkunKasBank } from "@/lib/kas-bank";
import { parseMoneyInput } from "@/lib/money";
import { batasTutupBuku, labelPeriode, periodeTerkunci, periodeValid } from "@/lib/periode-kunci";
import { detailRekonsiliasi, ringkasanRekonsiliasi } from "@/lib/rekonsiliasi";

// GET ?periode=YYYY-MM[&akun=1002] → ringkasan semua akun (+ detail satu akun kalau diminta).
export async function GET(request: NextRequest) {
  try {
    await requireRole(["admin", "finance"]);
    const periode = request.nextUrl.searchParams.get("periode");
    ensure(periodeValid(periode), "Periode tidak valid");
    const akun = request.nextUrl.searchParams.get("akun");
    const [ringkasan, detail] = await Promise.all([ringkasanRekonsiliasi(periode), akun ? detailRekonsiliasi(akun, periode) : Promise.resolve(null)]);
    return NextResponse.json({ ringkasan, detail });
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat rekonsiliasi");
  }
}

// POST { periode, accountCode, saldoBank, catatan } → simpan saldo akhir rekening koran.
export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const body = await request.json();
    const periode = trimString(body.periode, 7);
    ensure(periodeValid(periode), "Periode tidak valid");
    const accountCode = trimString(body.accountCode, 20);
    ensure((await daftarAkunKasBank()).some((a) => a.code === accountCode), "Akun kas/bank tidak dikenal");
    const batas = await batasTutupBuku();
    ensure(!periodeTerkunci(periode, batas), `Buku ${labelPeriode(periode)} sudah ditutup; saldo rekonsiliasinya tidak bisa diubah.`);
    const kosong = body.saldoBank === "" || body.saldoBank == null;
    if (kosong) {
      await db.delete(rekonsiliasiBank).where(sql`${rekonsiliasiBank.accountCode} = ${accountCode} and ${rekonsiliasiBank.periode} = ${periode}`);
      return NextResponse.json({ ok: true });
    }
    const teks = String(body.saldoBank).trim();
    const negatif = teks.startsWith("-");
    const saldoBank = (negatif ? -1 : 1) * parseMoneyInput(negatif ? teks.slice(1) : teks);
    ensure(Number.isFinite(saldoBank), "Saldo rekening tidak valid");
    const nilai = { accountCode, periode, saldoBank, catatan: nullableTrim(body.catatan, 500), updatedBy: user.id, updatedAt: new Date() };
    await db.insert(rekonsiliasiBank).values(nilai).onConflictDoUpdate({ target: [rekonsiliasiBank.accountCode, rekonsiliasiBank.periode], set: { saldoBank, catatan: nilai.catatan, updatedBy: user.id, updatedAt: nilai.updatedAt } });
    await audit({ userId: user.id, action: "rekonsiliasi.saldo", entity: "rekonsiliasi_bank", entityId: `${accountCode}:${periode}`, payload: { saldoBank } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan saldo rekening");
  }
}
