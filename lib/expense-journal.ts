import { eq } from "drizzle-orm";

import { db } from "@/db";
import { expenses } from "@/db/schema";
import { getAccountMapping } from "@/lib/account-mapping";
import { hapusJurnal, simpanJurnal } from "@/lib/jurnal";

const VAT_INPUT_ACCOUNT_CODE = "1301";

/**
 * Jurnal pengeluaran. Hanya pengeluaran yang sudah disetujui (uang benar-benar keluar) yang dijurnal;
 * permintaan yang masih menunggu atau ditolak tidak memotong saldo kas/bank.
 */
export async function upsertExpenseJournal(expenseId: number) {
  const expense = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
  if (!expense) throw new Error("Pengeluaran tidak ditemukan");

  if ((expense.status ?? "Approved") !== "Approved") {
    await hapusJurnal(`expense:${expenseId}`);
    return;
  }

  const mapping = await getAccountMapping();
  const expenseAccountCode = expense.projectId || expense.clientPoId ? mapping.projectExpense : mapping.operationalExpense;
  await simpanJurnal({
    referenceId: `expense:${expenseId}`,
    date: expense.date,
    description: `Expense recorded #${expenseId}`,
    baris: [
      { accountCode: expenseAccountCode, debit: expense.baseAmount || expense.amount, credit: 0 },
      { accountCode: VAT_INPUT_ACCOUNT_CODE, debit: expense.taxAmount ?? 0, credit: 0 },
      { accountCode: expense.paymentAccountCode || mapping.bankMandiri, debit: 0, credit: expense.amount },
    ],
  });
}

export async function deleteExpenseJournal(expenseId: number) {
  await hapusJurnal(`expense:${expenseId}`);
}
