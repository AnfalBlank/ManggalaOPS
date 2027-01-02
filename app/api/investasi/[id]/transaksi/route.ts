import { NextRequest, NextResponse } from "next/server";

import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { catatGerakInvestasi, type JenisGerakInvestasi } from "@/lib/investasi";
import { parseMoneyInput } from "@/lib/money";
import { tanggalTransaksiDariForm } from "@/lib/tanggal-lokal";

// POST { jenis: 'return'|'kembali'|'tambah', date, accountCode, amount, keterangan? }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const investasiId = ensurePositiveInt((await params).id, "id");
    const body = await request.json();
    const date = tanggalTransaksiDariForm(body.date);
    ensure(date, "Tanggal tidak valid");
    ensure(date.getTime() <= Date.now() + 60_000, "Tanggal tidak boleh di masa depan");
    const jenis = trimString(body.jenis, 20) as JenisGerakInvestasi;
    const amount = parseMoneyInput(body.amount);
    const { id, status } = await catatGerakInvestasi(investasiId, { jenis, date, accountCode: trimString(body.accountCode, 20), amount, keterangan: nullableTrim(body.keterangan, 300) }, user.id);
    await audit({ userId: user.id, action: `investasi.${jenis}`, entity: "investasi", entityId: investasiId, payload: { transaksiKasId: id, amount, status } });
    return NextResponse.json({ ok: true, id, status });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan transaksi investasi");
  }
}
