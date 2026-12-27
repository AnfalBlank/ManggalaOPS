import { NextRequest, NextResponse } from "next/server";

import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { getDataPenagihan, hapusCatatan, simpanTermin, tambahCatatan } from "@/lib/penagihan";
import { getClientIp } from "@/lib/rate-limit";

const BOLEH = ["admin", "finance", "sales"] as const;

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    await requireRole([...BOLEH]);
    const invoiceId = ensurePositiveInt((await params).id, "tagihan");
    const data = await getDataPenagihan(invoiceId);
    if (!data) return NextResponse.json({ error: "Tagihan tidak ditemukan" }, { status: 404 });
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat data penagihan");
  }
}

// action: "catatan" (tambah catatan + janji bayar), "hapus-catatan", "termin" (simpan jadwal termin).
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const { user } = await requireRole([...BOLEH]);
    const invoiceId = ensurePositiveInt((await params).id, "tagihan");
    const body = await req.json().catch(() => ({}));
    const ip = getClientIp(req);

    if (body.action === "catatan") {
      const note = trimString(body.note, 1000);
      const promiseDate = nullableTrim(body.promiseDate, 10);
      const id = await tambahCatatan(invoiceId, user.id, note, promiseDate);
      await audit({ userId: user.id, action: "invoice.penagihan.catatan", entity: "invoice", entityId: invoiceId, payload: { noteId: id, promiseDate }, ip });
    } else if (body.action === "hapus-catatan") {
      const noteId = ensurePositiveInt(body.noteId, "catatan");
      await hapusCatatan(invoiceId, noteId);
      await audit({ userId: user.id, action: "invoice.penagihan.hapus-catatan", entity: "invoice", entityId: invoiceId, payload: { noteId }, ip });
    } else if (body.action === "termin") {
      ensure(Array.isArray(body.termin), "Jadwal termin tidak valid");
      const termin = (body.termin as unknown[]).map((t) => {
        const r = (t ?? {}) as Record<string, unknown>;
        return { label: trimString(r.label, 80), amount: Number(r.amount), dueDate: trimString(r.dueDate, 10) };
      });
      await simpanTermin(invoiceId, termin);
      await audit({ userId: user.id, action: "invoice.penagihan.termin", entity: "invoice", entityId: invoiceId, payload: { termin }, ip });
    } else {
      return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
    }

    const data = await getDataPenagihan(invoiceId);
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan data penagihan");
  }
}
