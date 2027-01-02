import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { penandaTanganDari } from "@/lib/penanda-tangan";
import { clientPos, deliveryOrders, invoiceItems, invoiceNotes, invoiceTerms, invoices } from "@/db/schema";
import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { deleteInvoiceJournal, upsertInvoiceJournal } from "@/lib/business";
import { getInvoices } from "@/lib/data";
import { parseMoneyInput } from "@/lib/money";
import { computeOutputTax, normalizeTaxPercent } from "@/lib/output-tax";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { ensureInvoiceCanBeDeleted, ensureInvoiceCanBeUpdated } from "@/lib/validators";
import { cekTotalTagihanPo } from "@/lib/cegah-dobel";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const { id } = await params;
    const invoiceId = ensurePositiveInt(id, "invoice id");
    const body = await request.json();
    const items = (Array.isArray(body.items) ? body.items : []) as Array<{ description?: string; qty?: number | string; unit?: string; unitPrice?: number | string; amount?: number | string }>;
    ensure(items.length > 0, "Isi minimal satu baris barang/jasa");
    const subtotal = items.reduce((sum: number, item) => sum + parseMoneyInput(item.amount), 0);
    const { tax, total } = computeOutputTax(subtotal, normalizeTaxPercent(body.taxPercent, 11));

    await ensureInvoiceCanBeUpdated(invoiceId, total);
    const lama = await db.query.invoices.findFirst({ where: eq(invoices.id, invoiceId) });
    ensure(lama, "Tagihan tidak ditemukan");
    const clientId = ensurePositiveInt(body.clientId, "clientId");
    if (lama.clientPoId) {
      const po = await db.query.clientPos.findFirst({ where: eq(clientPos.id, lama.clientPoId) });
      ensure(!po || po.clientId === clientId, "Tagihan ini terhubung ke PO klien, kliennya tidak bisa diganti");
    }

    // Tanggal terbit boleh diubah. Nomor tagihan tetap (sudah dikunci pas dibuat); jurnal ikut tanggal baru.
    const tanggal = body.date ? new Date(body.date) : lama.date;
    ensure(!Number.isNaN(tanggal.getTime()), "Tanggal tagihan tidak valid");
    const dueDate = body.dueDate ? new Date(body.dueDate) : null;
    ensure(!dueDate || !Number.isNaN(dueDate.getTime()), "Tanggal jatuh tempo tidak valid");
    ensure(!dueDate || dueDate.getTime() >= tanggal.getTime(), "Jatuh tempo tidak boleh sebelum tanggal terbit");
    const penanda = await penandaTanganDari(body);
    // Bulan yang sudah ditutup: yang memengaruhi jurnal (tanggal & nilai) tidak boleh berubah; data surat lain tetap bisa.
    const ubahJurnal = tanggal.getTime() !== lama.date.getTime() || Math.abs(total - (lama.total ?? 0)) > 0.5 || Math.abs(subtotal - (lama.subtotal ?? 0)) > 0.5;
    if (ubahJurnal) await pastikanPeriodeTerbuka(lama.date, tanggal);

    await db.transaction(async (tx) => {
      await tx
        .update(invoices)
        .set({
          clientId,
          date: tanggal,
          dueDate,
          paymentMethod: trimString(body.paymentMethod, 50) || "CBD",
          attachment: nullableTrim(body.attachment, 500),
          subject: nullableTrim(body.subject, 500),
          recipientName: nullableTrim(body.recipientName, 200),
          recipientCompany: nullableTrim(body.recipientCompany, 200),
          recipientAddress: nullableTrim(body.recipientAddress, 500),
          introduction: nullableTrim(body.introduction, 2000),
          terms: nullableTrim(body.terms, 5000),
          closingNote: nullableTrim(body.closingNote, 2000),
          ...penanda,
          subtotal,
          tax,
          total,
        })
        .where(eq(invoices.id, invoiceId));

      await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
      if (items.length > 0) {
        await tx.insert(invoiceItems).values(items.map((item) => ({
          invoiceId,
          description: trimString(item.description, 1000),
          qty: Math.max(1, Number(item.qty ?? 0) || 1),
          unit: trimString(item.unit, 50) || "Unit",
          unitPrice: parseMoneyInput(item.unitPrice),
          amount: parseMoneyInput(item.amount),
        })));
      }
      if (lama.clientPoId) await cekTotalTagihanPo(tx, lama.clientPoId);
    });

    await upsertInvoiceJournal(invoiceId);
    await audit({ userId: user.id, action: "invoice.update", entity: "invoice", entityId: invoiceId, payload: { total, ...(tanggal.getTime() !== lama.date.getTime() ? { tanggalLama: lama.date.toISOString(), tanggalBaru: tanggal.toISOString() } : {}) } });
    return NextResponse.json({ ok: true, data: await getInvoices() });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan tagihan");
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const { id } = await params;
    const invoiceId = ensurePositiveInt(id, "invoice id");
    await ensureInvoiceCanBeDeleted(invoiceId);
    const lama = await db.query.invoices.findFirst({ where: eq(invoices.id, invoiceId) });
    if (lama) await pastikanPeriodeTerbuka(lama.date);
    // Data yang menempel ke tagihan ikut dibereskan supaya tidak mentok foreign key:
    // catatan penagihan & jadwal termin ikut dihapus; surat jalan tetap ada tapi dilepas dari tagihan ini.
    const suratJalan = await db.select({ id: deliveryOrders.id }).from(deliveryOrders).where(eq(deliveryOrders.invoiceId, invoiceId));
    await db.transaction(async (tx) => {
      await tx.update(deliveryOrders).set({ invoiceId: null }).where(eq(deliveryOrders.invoiceId, invoiceId));
      await tx.delete(invoiceNotes).where(eq(invoiceNotes.invoiceId, invoiceId));
      await tx.delete(invoiceTerms).where(eq(invoiceTerms.invoiceId, invoiceId));
      await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
      await tx.delete(invoices).where(eq(invoices.id, invoiceId));
    });
    await deleteInvoiceJournal(invoiceId);
    await audit({ userId: user.id, action: "invoice.delete", entity: "invoice", entityId: invoiceId, payload: suratJalan.length ? { suratJalanDilepas: suratJalan.map((s) => s.id) } : undefined });
    return NextResponse.json({ ok: true, suratJalanDilepas: suratJalan.length, data: await getInvoices() });
  } catch (error) {
    return toErrorResponse(error, "Failed to delete invoice");
  }
}
