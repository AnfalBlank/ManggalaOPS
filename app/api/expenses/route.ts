import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";

import { db } from "@/db";
import { expenses } from "@/db/schema";
import { ensure, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { computeExpenseTax, normalizeExpenseTaxMode, normalizeExpenseTaxPercent } from "@/lib/expense-tax";
import { BelanjaDobelError, bacaBarangBelanja, bacaTautanBelanja, cekBelanjaDobel, simpanBarangBelanja } from "@/lib/belanja";
import { upsertExpenseJournal } from "@/lib/expense-journal";
import { parseMoneyInput } from "@/lib/money";
import { labelKategori } from "@/lib/expense-categories";
import { createNotification } from "@/lib/notifications";
import { getAccountMapping } from "@/lib/account-mapping";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { peringatanSaldo } from "@/lib/saldo-akun";
import { tanggalTransaksiDariForm } from "@/lib/tanggal-lokal";

export async function GET() {
  try {
    await requireRole(["admin", "finance"]);
    const data = await db.select().from(expenses).orderBy(desc(expenses.id));
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error, "Failed to fetch expenses");
  }
}

// Satu pintu untuk pengeluaran & permintaan pembelian. Admin/finance langsung mencatat (boleh "Disetujui");
// peran lain hanya bisa mengajukan permintaan (status "Menunggu", belum memotong kas) yang nanti disetujui finance.
export async function POST(request: NextRequest) {
  try {
    const { user, role } = await requireRole(["admin", "finance", "sales", "project_manager"]);
    const bolehSetujui = role === "admin" || role === "finance";
    const body = await request.json();
    const rawAmount = parseMoneyInput(body.amount);
    ensure(rawAmount > 0, "Nominal pengeluaran harus lebih dari 0");
    const taxMode = normalizeExpenseTaxMode(body.taxMode);
    const taxPercent = normalizeExpenseTaxPercent(body.taxPercent, 11);
    const computedTax = computeExpenseTax(rawAmount, taxMode, taxPercent);
    const mapping = await getAccountMapping();
    const paymentAccountCode = trimString(body.paymentAccountCode, 50) || mapping.bankMandiri;
    const category = trimString(body.category, 200);
    ensure(category.length > 0, "Kategori pengeluaran wajib diisi");
    const description = trimString(body.description, 500);
    ensure(description.length > 0, "Keterangan pengeluaran wajib diisi");
    const status = bolehSetujui ? trimString(body.status, 50) || "Approved" : "Pending";
    ensure(["Approved", "Pending"].includes(status), "Status pengeluaran tidak valid");

    const tautan = await bacaTautanBelanja(body);
    const barang = await bacaBarangBelanja(body, tautan);
    const date = tanggalTransaksiDariForm(body.date);
    ensure(date, "Tanggal tidak valid");
    if (status === "Approved") await pastikanPeriodeTerbuka(date);

    const peringatan: string[] = [];
    try {
      await cekBelanjaDobel({ date, amount: computedTax.totalAmount, clientPoId: tautan.clientPoId, description, receiptUrl: tautan.receiptUrl, konfirmasi: body.konfirmasiDobel === true });
    } catch (error) {
      if (error instanceof BelanjaDobelError) peringatan.push(error.message);
      else throw error;
    }
    if (status === "Approved" && body.konfirmasiDobel !== true) {
      const p = await peringatanSaldo(paymentAccountCode, computedTax.totalAmount);
      if (p) peringatan.push(p);
    }
    if (peringatan.length > 0) return NextResponse.json({ error: peringatan.join(" "), perluKonfirmasi: true }, { status: 409 });

    const inserted = await db.insert(expenses).values({
      date,
      category,
      description,
      amount: computedTax.totalAmount,
      taxMode,
      taxPercent,
      taxAmount: computedTax.taxAmount,
      baseAmount: computedTax.baseAmount,
      status,
      projectId: tautan.projectId,
      clientPoId: tautan.clientPoId,
      supplierPoId: tautan.supplierPoId,
      receiptUrl: tautan.receiptUrl,
      supplierId: tautan.supplierId,
      paymentAccountCode,
    }).returning({ id: expenses.id });

    if (inserted[0]?.id) {
      await simpanBarangBelanja(inserted[0].id, barang);
      await upsertExpenseJournal(inserted[0].id);
      const nominal = `Rp ${computedTax.totalAmount.toLocaleString("id-ID")}`;
      await createNotification(
        status === "Pending"
          ? { title: "Permintaan pengeluaran baru", message: `${user.name} mengajukan ${labelKategori(category)} ${nominal}: ${description}. Perlu disetujui.`, type: "warning", targetRole: "finance" }
          : { title: "Pengeluaran baru", message: `${labelKategori(category)} sebesar ${nominal} dicatat.`, type: "warning", targetRole: "finance" },
      );
      await audit({ userId: user.id, action: "expense.create", entity: "expense", entityId: inserted[0].id, payload: { category, amount: computedTax.totalAmount, status, clientPoId: tautan.clientPoId, supplierPoId: tautan.supplierPoId } });
    }

    const data = bolehSetujui ? await db.select().from(expenses).orderBy(desc(expenses.id)) : [];
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return toErrorResponse(error, "Gagal mencatat pengeluaran");
  }
}
