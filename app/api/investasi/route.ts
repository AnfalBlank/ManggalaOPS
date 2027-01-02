import { NextRequest, NextResponse } from "next/server";

import { ensure, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { buatInvestasi, daftarInvestasi } from "@/lib/investasi";
import { parseMoneyInput } from "@/lib/money";
import { tanggalTransaksiDariForm } from "@/lib/tanggal-lokal";

export async function GET() {
  try {
    await requireRole(["admin", "finance"]);
    return NextResponse.json(await daftarInvestasi());
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat investasi");
  }
}

// POST { clientId?, nama, pokok, persenBulanan, tanggalMulai, accountCode?, catatan? }
export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const body = await request.json();
    const tanggalMulai = tanggalTransaksiDariForm(body.tanggalMulai);
    ensure(tanggalMulai, "Tanggal mulai tidak valid");
    ensure(tanggalMulai.getTime() <= Date.now() + 60_000, "Tanggal mulai tidak boleh di masa depan");
    const persen = Number(String(body.persenBulanan ?? "").replace(",", "."));
    ensure(Number.isFinite(persen), "Persen return per bulan tidak valid");
    const clientId = Number(body.clientId) > 0 ? Number(body.clientId) : null;
    const input = {
      clientId,
      nama: trimString(body.nama, 150),
      pokok: parseMoneyInput(body.pokok),
      persenBulanan: persen,
      tanggalMulai,
      catatan: nullableTrim(body.catatan, 500),
      accountCode: nullableTrim(body.accountCode, 20),
    };
    const id = await buatInvestasi(input, user.id);
    await audit({ userId: user.id, action: "investasi.create", entity: "investasi", entityId: id, payload: { nama: input.nama, pokok: input.pokok, persen: input.persenBulanan } });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan investasi");
  }
}
