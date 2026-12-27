import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { clientPoItems, clientPos, supplierPoItems, supplierPos } from "@/db/schema";
import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { parseMoneyInput } from "@/lib/money";
import { computeOutputTax, normalizeTaxPercent } from "@/lib/output-tax";
import { ambilNomor } from "@/lib/nomor-dokumen";
import { pastikanSupplier } from "@/lib/supplier";

// PO keluar ke supplier untuk memenuhi PO klien.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const { id } = await params;
    const poId = ensurePositiveInt(id, "id");
    const po = await db.query.clientPos.findFirst({ where: eq(clientPos.id, poId) });
    ensure(po, "PO klien tidak ditemukan");

    const body = await request.json();
    const supplierName = trimString(body.supplierName, 200);
    ensure(supplierName, "Nama supplier wajib diisi");
    const items = (Array.isArray(body.items) ? body.items : [])
      .map((i: { description?: string; qty?: number | string; unit?: string; unitPrice?: number | string; clientPoItemId?: number | string | null }) => {
        const qty = Math.floor(Number(i.qty) || 0);
        const unitPrice = parseMoneyInput(i.unitPrice);
        const clientPoItemId = Number(i.clientPoItemId) > 0 ? Math.floor(Number(i.clientPoItemId)) : null;
        return { description: trimString(i.description, 1000), qty, unit: trimString(i.unit, 50) || "Unit", unitPrice, amount: qty * unitPrice, clientPoItemId };
      })
      .filter((i: { description: string; qty: number }) => i.description && i.qty > 0) as { description: string; qty: number; unit: string; unitPrice: number; amount: number; clientPoItemId: number | null }[];
    ensure(items.length > 0, "Isi minimal satu barang");
    // Barang yang disambung ke barang PO klien harus barang PO ini juga.
    const barangPo = new Set((await db.select({ id: clientPoItems.id }).from(clientPoItems).where(eq(clientPoItems.clientPoId, poId))).map((b) => b.id));
    for (const i of items) if (i.clientPoItemId && !barangPo.has(i.clientPoItemId)) i.clientPoItemId = null;
    const supplierContact = nullableTrim(body.supplierContact, 200);
    const supplierPhone = nullableTrim(body.supplierPhone, 50);
    const supplierAddress = nullableTrim(body.supplierAddress, 500);

    const subtotal = items.reduce((s, i) => s + i.amount, 0);
    const { tax, total } = computeOutputTax(subtotal, normalizeTaxPercent(body.taxPercent, 11));
    const tanggal = body.date ? new Date(body.date) : new Date();
    ensure(!Number.isNaN(tanggal.getTime()), "Tanggal PO supplier tidak valid");
    const supId = await db.transaction(async (tx) => {
      const nomor = await ambilNomor(tx, "PO", tanggal);
      const supplierId = await pastikanSupplier(tx, { name: supplierName, contactPerson: supplierContact, phone: supplierPhone, address: supplierAddress });
      const [sup] = await tx
        .insert(supplierPos)
        .values({
          nomor,
          clientPoId: poId,
          supplierId,
          supplierName,
          supplierContact,
          supplierPhone,
          supplierAddress,
          date: tanggal,
          expectedDate: body.expectedDate ? new Date(body.expectedDate) : null,
          paymentTerms: nullableTrim(body.paymentTerms, 200),
          notes: nullableTrim(body.notes, 2000),
          subtotal,
          tax,
          total,
          status: "Draft",
          createdBy: user.id,
          createdAt: new Date(),
        })
        .returning({ id: supplierPos.id });
      await tx.insert(supplierPoItems).values(items.map((i) => ({ ...i, supplierPoId: sup.id })));
      return sup.id;
    });
    await audit({ userId: user.id, action: "supplier_po.create", entity: "supplier_po", entityId: supId, payload: { clientPoId: poId, supplierName, total } });
    return NextResponse.json({ ok: true, id: supId });
  } catch (error) {
    return toErrorResponse(error, "Gagal membuat PO supplier");
  }
}
