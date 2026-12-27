import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { expenses, journalEntries } from "@/db/schema";
import { ensure, ensurePositiveInt, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { computeExpenseTax, normalizeExpenseTaxMode, normalizeExpenseTaxPercent } from "@/lib/expense-tax";
import { BelanjaDobelError, bacaBarangBelanja, bacaTautanBelanja, cekBelanjaDobel, hapusBarangBelanja, simpanBarangBelanja } from "@/lib/belanja";
import { deleteExpenseJournal, upsertExpenseJournal } from "@/lib/expense-journal";
import { parseMoneyInput } from "@/lib/money";
import { getAccountMapping } from "@/lib/account-mapping";

async function getAccountBalance(accountCode: string) {
  const rows = await db.select({ balance: sql<number>`coalesce(sum(${journalEntries.debit}) - sum(${journalEntries.credit}), 0)` }).from(journalEntries).where(eq(journalEntries.accountCode, accountCode));
  return rows[0]?.balance ?? 0;
}

async function ensureSufficientBalance(accountCode: string, amount: number, expenseId?: number) {
  const balance = await getAccountBalance(accountCode);
  const currentExpense = expenseId ? await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) }) : null;
  const reimbursed = currentExpense?.paymentAccountCode === accountCode ? currentExpense.amount : 0;
  const effectiveBalance = balance + reimbursed;
  if (amount > effectiveBalance) {
    throw new Error(`Saldo akun pembayaran tidak cukup. Tersedia ${effectiveBalance.toLocaleString("id-ID")}, butuh ${amount.toLocaleString("id-ID")}.`);
  }
}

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
    const lama = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
    ensure(lama, "Pengeluaran tidak ditemukan");
    const tautan = await bacaTautanBelanja(body);
    // Pindah PO klien tanpa ngirim daftar barang: daftar barang lama gak berlaku lagi.
    const barang = (await bacaBarangBelanja(body, tautan)) ?? (lama.clientPoId !== tautan.clientPoId ? [] : undefined);
    const date = body.date ? new Date(body.date) : new Date();
    ensure(!Number.isNaN(date.getTime()), "Tanggal tidak valid");
    await cekBelanjaDobel({ date, amount: computedTax.totalAmount, clientPoId: tautan.clientPoId, description, receiptUrl: tautan.receiptUrl, kecualiId: expenseId, konfirmasi: body.konfirmasiDobel === true });

    await ensureSufficientBalance(paymentAccountCode, computedTax.totalAmount, expenseId);

    await db.update(expenses).set({
      date,
      category,
      description,
      amount: computedTax.totalAmount,
      taxMode,
      taxPercent,
      taxAmount: computedTax.taxAmount,
      baseAmount: computedTax.baseAmount,
      status: trimString(body.status, 50) || "Approved",
      projectId: tautan.projectId,
      clientPoId: tautan.clientPoId,
      supplierPoId: tautan.supplierPoId,
      receiptUrl: tautan.receiptUrl,
      supplierId: tautan.supplierId ?? (body.supplierName === undefined ? lama.supplierId : null),
      paymentAccountCode,
    }).where(eq(expenses.id, expenseId));
    await simpanBarangBelanja(expenseId, barang);

    await upsertExpenseJournal(expenseId);
    await audit({ userId: user.id, action: "expense.update", entity: "expense", entityId: expenseId });
    const data = await db.select().from(expenses).orderBy(desc(expenses.id));
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    if (error instanceof BelanjaDobelError) return NextResponse.json({ error: error.message, perluKonfirmasi: true }, { status: 409 });
    return toErrorResponse(error, "Gagal menyimpan pengeluaran");
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const { id } = await params;
    const expenseId = ensurePositiveInt(id, "expense id");
    await deleteExpenseJournal(expenseId);
    await hapusBarangBelanja(expenseId);
    await db.delete(expenses).where(eq(expenses.id, expenseId));
    await audit({ userId: user.id, action: "expense.delete", entity: "expense", entityId: expenseId });
    const data = await db.select().from(expenses).orderBy(desc(expenses.id));
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return toErrorResponse(error, "Failed to delete expense");
  }
}
