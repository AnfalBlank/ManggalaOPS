import { NextRequest, NextResponse } from "next/server";

import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { terimaBarang } from "@/lib/po-supplier";

// Catat barang PO supplier yang diterima (boleh sebagian). body: { date, note?, items: [{ itemId, qty }] }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales", "project_manager"]);
    const supId = ensurePositiveInt((await params).id, "id");
    const body = await request.json();
    const tanggal = body.date ? new Date(`${String(body.date).slice(0, 10)}T12:00:00+07:00`) : new Date();
    ensure(!Number.isNaN(tanggal.getTime()), "Tanggal terima tidak valid");
    const baris = (Array.isArray(body.items) ? body.items : []).map((b: { itemId?: unknown; qty?: unknown }) => ({ itemId: Math.floor(Number(b.itemId) || 0), qty: Math.floor(Number(b.qty) || 0) }));
    const status = await terimaBarang(supId, user.id, baris, tanggal, nullableTrim(body.note, 500));
    await audit({ userId: user.id, action: "supplier_po.terima", entity: "supplier_po", entityId: supId, payload: { items: baris, status } });
    return NextResponse.json({ ok: true, status });
  } catch (error) {
    return toErrorResponse(error, "Gagal mencatat barang diterima");
  }
}
