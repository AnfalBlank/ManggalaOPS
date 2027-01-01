import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { transaksiKas } from "@/db/schema";
import { toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { cekInputTransaksiKas, daftarTransaksiKas, jurnalTransaksiKas } from "@/lib/transaksi-kas";
import { bacaBodyTransaksiKas } from "./body";

export async function GET() {
  try {
    await requireRole(["admin", "finance"]);
    return NextResponse.json(await daftarTransaksiKas());
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat transaksi kas");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const input = bacaBodyTransaksiKas(await request.json());
    await cekInputTransaksiKas(input);
    await pastikanPeriodeTerbuka(input.date);
    const rows = await db.insert(transaksiKas).values({ ...input, createdBy: user.id, createdAt: new Date() }).returning({ id: transaksiKas.id });
    const id = rows[0]?.id;
    if (!id) throw new Error("Gagal menyimpan transaksi kas");
    const journalId = await jurnalTransaksiKas(id);
    await audit({ userId: user.id, action: "cash.create", entity: "transaksi_kas", entityId: id, payload: { jenis: input.jenis, amount: input.amount, akun: input.accountCode } });
    return NextResponse.json({ ok: true, id, journalId });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan transaksi kas");
  }
}
