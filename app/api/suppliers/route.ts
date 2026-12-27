import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { ensure, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { bacaDataSupplier, cariSupplierBernama, getSuppliers } from "@/lib/supplier";

export async function GET() {
  try {
    await requireRole(["admin", "finance", "sales"]);
    return NextResponse.json(await getSuppliers());
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat supplier");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const data = bacaDataSupplier(await request.json());
    ensure(data.name, "Nama supplier wajib diisi");
    const kembar = await cariSupplierBernama(db, data.name);
    ensure(!kembar, `Supplier "${kembar?.name}" sudah ada di daftar`);
    const [baru] = await db.insert(suppliers).values({ ...data, createdAt: new Date() }).returning({ id: suppliers.id });
    await audit({ userId: user.id, action: "supplier.create", entity: "supplier", entityId: baru.id, payload: { name: data.name } });
    return NextResponse.json({ ok: true, id: baru.id });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan supplier");
  }
}
