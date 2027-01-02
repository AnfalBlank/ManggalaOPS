import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { investasi, transaksiKas } from "@/db/schema";
import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";

// PATCH { nama?, persenBulanan?, status?, catatan?, clientId? } → ubah data investasi (uangnya diubah lewat transaksi kas).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const id = ensurePositiveInt((await params).id, "id");
    const lama = await db.query.investasi.findFirst({ where: eq(investasi.id, id) });
    ensure(lama, "Investasi tidak ditemukan");
    const body = await request.json();
    const ubah: Partial<typeof investasi.$inferInsert> = {};
    if (body.nama !== undefined) {
      ubah.nama = trimString(body.nama, 150);
      ensure(ubah.nama.length > 0, "Nama investasi wajib diisi");
    }
    if (body.persenBulanan !== undefined) {
      const persen = Number(String(body.persenBulanan).replace(",", "."));
      ensure(Number.isFinite(persen) && persen >= 0 && persen <= 100, "Persen return per bulan tidak valid");
      ubah.persenBulanan = persen;
    }
    if (body.status !== undefined) {
      ensure(["aktif", "selesai"].includes(body.status), "Status tidak valid");
      ubah.status = body.status;
    }
    if (body.catatan !== undefined) ubah.catatan = nullableTrim(body.catatan, 500);
    if (body.clientId !== undefined) ubah.clientId = Number(body.clientId) > 0 ? Number(body.clientId) : null;
    await db.update(investasi).set(ubah).where(eq(investasi.id, id));
    await audit({ userId: user.id, action: "investasi.update", entity: "investasi", entityId: id, payload: ubah });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan investasi");
  }
}

// DELETE → hanya bila belum ada transaksi uangnya (kalau sudah, hapus transaksinya dulu atau tandai selesai).
export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const id = ensurePositiveInt((await params).id, "id");
    const ada = await db.query.transaksiKas.findFirst({ where: eq(transaksiKas.investasiId, id) });
    ensure(!ada, "Investasi ini sudah punya transaksi uang. Hapus transaksinya dulu, atau tandai investasi selesai.");
    await db.delete(investasi).where(eq(investasi.id, id));
    await audit({ userId: user.id, action: "investasi.delete", entity: "investasi", entityId: id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menghapus investasi");
  }
}
