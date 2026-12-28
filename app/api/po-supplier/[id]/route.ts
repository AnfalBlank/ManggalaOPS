import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { supplierPoItems, supplierPos } from "@/db/schema";
import { ensure, ensurePositiveInt, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { bacaIsiPoSupplier, gantiStatusPoSupplier, ubahPoSupplier } from "@/lib/po-supplier";

type Ctx = { params: Promise<{ id: string }> };

// Ganti status (Terbitkan = "Dikirim ke supplier", Batal, Barang diterima semua, kembali ke Draft).
export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const supId = ensurePositiveInt((await params).id, "id");
    const body = await request.json();
    const status = String(body.status ?? "");
    await gantiStatusPoSupplier(supId, user.id, status);
    await audit({ userId: user.id, action: "supplier_po.status", entity: "supplier_po", entityId: supId, payload: { status } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal mengubah status");
  }
}

// Ubah isi PO supplier (nomor tetap).
export async function PUT(request: NextRequest, { params }: Ctx) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const supId = ensurePositiveInt((await params).id, "id");
    const isi = await bacaIsiPoSupplier(await request.json());
    const { total } = await ubahPoSupplier(supId, isi);
    await audit({ userId: user.id, action: "supplier_po.update", entity: "supplier_po", entityId: supId, payload: { supplierName: isi.supplierName, total } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal mengubah PO supplier");
  }
}

export async function DELETE(_: NextRequest, { params }: Ctx) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const supId = ensurePositiveInt((await params).id, "id");
    const sup = await db.query.supplierPos.findFirst({ where: eq(supplierPos.id, supId) });
    ensure(sup, "PO supplier tidak ditemukan");
    ensure(sup.status === "Draft", "Hanya PO supplier yang masih Draft yang bisa dihapus. Yang sudah terbit, batalkan saja.");
    await db.transaction(async (tx) => {
      await tx.delete(supplierPoItems).where(eq(supplierPoItems.supplierPoId, supId));
      await tx.delete(supplierPos).where(eq(supplierPos.id, supId));
    });
    await audit({ userId: user.id, action: "supplier_po.delete", entity: "supplier_po", entityId: supId, payload: { supplierName: sup.supplierName } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menghapus PO supplier");
  }
}
