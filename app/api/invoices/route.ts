import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { penandaTanganDari } from "@/lib/penanda-tangan";
import { clientPos, invoiceItems, invoices } from "@/db/schema";
import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { upsertInvoiceJournal } from "@/lib/business";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { getInvoices } from "@/lib/data";
import { parseMoneyInput } from "@/lib/money";
import { createNotification } from "@/lib/notifications";
import { computeOutputTax, normalizeTaxPercent } from "@/lib/output-tax";
import { cekTotalTagihanPo } from "@/lib/cegah-dobel";
import { ambilNomor } from "@/lib/nomor-dokumen";

export async function GET() {
  try {
    const { role } = await requireRole(["admin", "finance", "sales", "project_manager"]);
    const data = await getInvoices();
    if (role === "admin" || role === "finance") return NextResponse.json(data);
    // Sales & project manager cuma butuh data buat isi surat jalan (penerima & barang), tanpa angka uang.
    return NextResponse.json(data.map((row) => ({
      id: row.id,
      code: row.code,
      clientId: row.clientId,
      clientName: row.clientName,
      projectId: row.projectId,
      projectName: row.projectName,
      recipientName: row.recipientName,
      recipientCompany: row.recipientCompany,
      recipientAddress: row.recipientAddress,
      subject: row.subject,
      signatoryName: row.signatoryName,
      signatoryTitle: row.signatoryTitle,
      items: (row.items ?? []).map((item) => ({ description: item.description, qty: item.qty, unit: item.unit })),
    })));
  } catch (error) {
    return toErrorResponse(error, "Failed to fetch invoices");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales"]);
    const body = await request.json();
    const clientId = ensurePositiveInt(body.clientId, "clientId");
    const items = (Array.isArray(body.items) ? body.items : []) as Array<{ description?: string; qty?: number | string; unit?: string; unitPrice?: number | string; amount?: number | string }>;
    ensure(items.length > 0, "Isi minimal satu baris barang/jasa");
    const subtotal = items.reduce((sum: number, item) => sum + parseMoneyInput(item.amount), 0);
    ensure(subtotal > 0, "Subtotal tagihan harus lebih dari 0");
    const { tax, total } = computeOutputTax(subtotal, normalizeTaxPercent(body.taxPercent, 11));
    const dueDate = body.dueDate ? new Date(body.dueDate) : null;
    let clientPoId = body.clientPoId ? ensurePositiveInt(body.clientPoId, "clientPoId") : null;
    const quotationIdBody = body.quotationId ? ensurePositiveInt(body.quotationId, "quotationId") : null;
    const projectIdBody = body.projectId ? ensurePositiveInt(body.projectId, "projectId") : null;
    // Tagihan yang dibikin di luar halaman PO tapi penawaran/proyeknya udah punya PO: sambungkan ke PO itu,
    // biar batas "total tagihan gak boleh lewat nilai PO" tetap jalan dan gak ada tagihan dobel.
    if (!clientPoId && (quotationIdBody || projectIdBody)) {
      const poTerkait = await db.query.clientPos.findFirst({
        where: quotationIdBody ? eq(clientPos.quotationId, quotationIdBody) : eq(clientPos.projectId, projectIdBody!),
      });
      if (poTerkait && poTerkait.clientId === clientId) clientPoId = poTerkait.id;
    }
    if (clientPoId) {
      const po = await db.query.clientPos.findFirst({ where: eq(clientPos.id, clientPoId) });
      ensure(po, "PO klien tidak ditemukan");
      ensure(po.clientId === clientId, "PO klien bukan milik client ini");
    }

    const tanggal = body.date ? new Date(body.date) : new Date();
    ensure(!Number.isNaN(tanggal.getTime()), "Tanggal tagihan tidak valid");
    await pastikanPeriodeTerbuka(tanggal);
    ensure(!dueDate || dueDate.getTime() >= tanggal.getTime(), "Jatuh tempo tidak boleh sebelum tanggal terbit");
    const penanda = await penandaTanganDari(body);
    const { invoiceId, nomor } = await db.transaction(async (tx) => {
      const nomor = await ambilNomor(tx, "INV", tanggal);
      const inserted = await tx.insert(invoices).values({
        nomor,
        clientId,
        projectId: projectIdBody,
        quotationId: quotationIdBody,
        clientPoId,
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
        status: "Unpaid",
      }).returning({ id: invoices.id });

      const newId = inserted[0]?.id;
      if (!newId) throw new Error("Gagal membuat tagihan");

      await tx.insert(invoiceItems).values(items.map((item) => ({
        invoiceId: newId,
        description: trimString(item.description, 1000),
        qty: Math.max(1, Number(item.qty ?? 0) || 1),
        unit: trimString(item.unit, 50) || "Unit",
        unitPrice: parseMoneyInput(item.unitPrice),
        amount: parseMoneyInput(item.amount),
      })));

      // Dicek setelah ditulis (masih di transaksi) biar dua tagihan yang disimpan bareng gak lolos dua-duanya.
      if (clientPoId) await cekTotalTagihanPo(tx, clientPoId);

      return { invoiceId: newId, nomor };
    });

    await upsertInvoiceJournal(invoiceId);
    await createNotification({ title: "Tagihan baru", message: `Tagihan ${nomor} dibuat, total Rp ${total.toLocaleString('id-ID')}.`, type: "info", targetRole: "finance" });
    await audit({ userId: user.id, action: "invoice.create", entity: "invoice", entityId: invoiceId, payload: { clientId, total, clientPoId } });

    return NextResponse.json({ ok: true, data: await getInvoices() });
  } catch (error) {
    return toErrorResponse(error, "Gagal membuat tagihan");
  }
}
