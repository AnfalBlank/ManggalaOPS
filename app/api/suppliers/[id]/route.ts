import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { ensure, ensurePositiveInt, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { bacaDataSupplier, cariSupplierBernama, supplierDipakai } from "@/lib/supplier";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const supplierId = ensurePositiveInt((await params).id, "id");
    const ada = await db.query.suppliers.findFirst({ where: eq(suppliers.id, supplierId) });
    ensure(ada, "Supplier tidak ditemukan");
    const data = bacaDataSupplier(await request.json());
    ensure(data.name, "Nama supplier wajib diisi");
    const kembar = await cariSupplierBernama(db, data.name, supplierId);
    ensure(!kembar, `Supplier "${kembar?.name}" sudah ada di daftar`);
    await db.update(suppliers).set(data).where(eq(suppliers.id, supplierId));
    await audit({ userId: user.id, action: "supplier.update", entity: "supplier", entityId: supplierId, payload: { name: data.name } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan supplier");
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const supplierId = ensurePositiveInt((await params).id, "id");
    ensure(!(await supplierDipakai(supplierId)), "Supplier ini sudah dipakai di PO supplier atau belanja, jadi tidak bisa dihapus");
    await db.delete(suppliers).where(eq(suppliers.id, supplierId));
    await audit({ userId: user.id, action: "supplier.delete", entity: "supplier", entityId: supplierId });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal menghapus supplier");
  }
}
