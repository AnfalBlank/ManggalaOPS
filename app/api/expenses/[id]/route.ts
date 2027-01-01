import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { expenses } from "@/db/schema";
import { ensure, ensurePositiveInt, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { computeExpenseTax, normalizeExpenseTaxMode, normalizeExpenseTaxPercent } from "@/lib/expense-tax";
import { BelanjaDobelError, bacaBarangBelanja, bacaTautanBelanja, cekBelanjaDobel, hapusBarangBelanja, simpanBarangBelanja } from "@/lib/belanja";
import { deleteExpenseJournal, upsertExpenseJournal } from "@/lib/expense-journal";
import { parseMoneyInput } from "@/lib/money";
import { getAccountMapping } from "@/lib/account-mapping";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { peringatanSaldo } from "@/lib/saldo-akun";
import { tanggalTransaksiDariForm } from "@/lib/tanggal-lokal";

const sudahKeluar = (status: string | null | undefined) => (status ?? "Approved") === "Approved";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const { id } = await params;
    const expenseId = ensurePositiveInt(id, "expense id");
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
    const status = trimString(body.status, 50) || "Approved";
    ensure(["Approved", "Pending", "Rejected"].includes(status), "Status pengeluaran tidak valid");
    const lama = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
    ensure(lama, "Pengeluaran tidak ditemukan");
    const tautan = await bacaTautanBelanja(body);
    // Pindah PO klien tanpa ngirim daftar barang: daftar barang lama gak berlaku lagi.
    const barang = (await bacaBarangBelanja(body, tautan)) ?? (lama.clientPoId !== tautan.clientPoId ? [] : undefined);
    const date = body.date ? tanggalTransaksiDariForm(body.date) : lama.date;
    ensure(date, "Tanggal tidak valid");
    await pastikanPeriodeTerbuka(sudahKeluar(lama.status) ? lama.date : null, sudahKeluar(status) ? date : null);

    const peringatan: string[] = [];
    try {
      await cekBelanjaDobel({ date, amount: computedTax.totalAmount, clientPoId: tautan.clientPoId, description, receiptUrl: tautan.receiptUrl, kecualiId: expenseId, konfirmasi: body.konfirmasiDobel === true });
    } catch (error) {
      if (error instanceof BelanjaDobelError) peringatan.push(error.message);
      else throw error;
    }
    if (sudahKeluar(status) && body.konfirmasiDobel !== true) {
      const dikembalikan = sudahKeluar(lama.status) && lama.paymentAccountCode === paymentAccountCode ? lama.amount : 0;
      const p = await peringatanSaldo(paymentAccountCode, computedTax.totalAmount, dikembalikan);
      if (p) peringatan.push(p);
    }
    if (peringatan.length > 0) return NextResponse.json({ error: peringatan.join(" "), perluKonfirmasi: true }, { status: 409 });

    await db.update(expenses).set({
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
      supplierId: tautan.supplierId ?? (body.supplierName === undefined ? lama.supplierId : null),
      paymentAccountCode,
    }).where(eq(expenses.id, expenseId));
    await simpanBarangBelanja(expenseId, barang);

    await upsertExpenseJournal(expenseId);
    await audit({ userId: user.id, action: "expense.update", entity: "expense", entityId: expenseId, payload: lama.status !== status ? { statusLama: lama.status, statusBaru: status } : null });
    const data = await db.select().from(expenses).orderBy(desc(expenses.id));
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan pengeluaran");
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const { id } = await params;
    const expenseId = ensurePositiveInt(id, "expense id");
    const lama = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
    ensure(lama, "Pengeluaran tidak ditemukan");
    if (sudahKeluar(lama.status)) await pastikanPeriodeTerbuka(lama.date);
    await deleteExpenseJournal(expenseId);
    await hapusBarangBelanja(expenseId);
    await db.delete(expenses).where(eq(expenses.id, expenseId));
    await audit({ userId: user.id, action: "expense.delete", entity: "expense", entityId: expenseId });
    const data = await db.select().from(expenses).orderBy(desc(expenses.id));
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return toErrorResponse(error, "Gagal menghapus pengeluaran");
  }
}
