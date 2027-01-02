import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { transaksiKas } from "@/db/schema";
import { ensure, ensurePositiveInt, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { AKUN_INVESTASI, sinkronStatusInvestasi } from "@/lib/investasi";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { cekInputTransaksiKas, hapusJurnalTransaksiKas, jurnalTransaksiKas } from "@/lib/transaksi-kas";
import { bacaBodyTransaksiKas } from "../body";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const id = ensurePositiveInt((await params).id, "id");
    const lama = await db.query.transaksiKas.findFirst({ where: eq(transaksiKas.id, id) });
    ensure(lama, "Transaksi kas tidak ditemukan");
    const input = bacaBodyTransaksiKas(await request.json());
    await cekInputTransaksiKas(input);
    await pastikanPeriodeTerbuka(lama.date, input.date);
    await db.update(transaksiKas).set(input).where(eq(transaksiKas.id, id));
    await jurnalTransaksiKas(id);
    if (lama.investasiId) await sinkronStatusInvestasi(lama.investasiId, { bukaLagi: lama.lawanAccountCode === AKUN_INVESTASI });
    await audit({ userId: user.id, action: "cash.update", entity: "transaksi_kas", entityId: id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan transaksi kas");
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const id = ensurePositiveInt((await params).id, "id");
    const lama = await db.query.transaksiKas.findFirst({ where: eq(transaksiKas.id, id) });
    ensure(lama, "Transaksi kas tidak ditemukan");
    await pastikanPeriodeTerbuka(lama.date);
    await hapusJurnalTransaksiKas(id);
    await db.delete(transaksiKas).where(eq(transaksiKas.id, id));
    if (lama.investasiId) await sinkronStatusInvestasi(lama.investasiId, { bukaLagi: lama.jenis === "masuk" && lama.lawanAccountCode === AKUN_INVESTASI });
    await audit({ userId: user.id, action: "cash.delete", entity: "transaksi_kas", entityId: id, payload: { amount: lama.amount, description: lama.description } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menghapus transaksi kas");
  }
}
