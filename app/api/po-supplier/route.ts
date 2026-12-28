import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { bacaIsiPoSupplier, buatPoSupplier } from "@/lib/po-supplier";

// PO supplier baru dari halaman PO ke supplier. PO klien boleh dipilih atau dikosongkan (stok / keperluan kantor).
export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const isi = await bacaIsiPoSupplier(await request.json());
    const { id, total } = await buatPoSupplier(isi, user.id);
    await audit({ userId: user.id, action: "supplier_po.create", entity: "supplier_po", entityId: id, payload: { clientPoId: isi.clientPoId, supplierName: isi.supplierName, total } });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return toErrorResponse(error, "Gagal membuat PO supplier");
  }
}
