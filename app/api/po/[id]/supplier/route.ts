import { NextRequest, NextResponse } from "next/server";

import { ensurePositiveInt, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { bacaIsiPoSupplier, buatPoSupplier } from "@/lib/po-supplier";

// PO keluar ke supplier untuk memenuhi PO klien.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const poId = ensurePositiveInt((await params).id, "id");
    const isi = await bacaIsiPoSupplier(await request.json(), poId);
    const { id, total } = await buatPoSupplier(isi, user.id);
    await audit({ userId: user.id, action: "supplier_po.create", entity: "supplier_po", entityId: id, payload: { clientPoId: poId, supplierName: isi.supplierName, total } });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return toErrorResponse(error, "Gagal membuat PO supplier");
  }
}
