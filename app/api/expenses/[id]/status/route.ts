import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { expenses } from "@/db/schema";
import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { upsertExpenseJournal } from "@/lib/expense-journal";
import { getAccountMapping } from "@/lib/account-mapping";
import { pastikanPeriodeTerbuka } from "@/lib/periode-kunci";
import { peringatanSaldo } from "@/lib/saldo-akun";
import { tanggalTransaksiDariForm } from "@/lib/tanggal-lokal";

// Setujui (uang dibayarkan → terjurnal) atau tolak permintaan pengeluaran yang masih menunggu.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const { id } = await params;
    const expenseId = ensurePositiveInt(id, "expense id");
    const body = await request.json();
    const aksi = trimString(body.aksi, 20);
    ensure(aksi === "setujui" || aksi === "tolak", "Aksi tidak dikenal");
    const lama = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
    ensure(lama, "Pengeluaran tidak ditemukan");
    ensure(lama.status === "Pending", "Pengeluaran ini sudah diputuskan sebelumnya");

    if (aksi === "tolak") {
      await db.update(expenses).set({ status: "Rejected" }).where(eq(expenses.id, expenseId));
      await upsertExpenseJournal(expenseId);
      await audit({ userId: user.id, action: "expense.reject", entity: "expense", entityId: expenseId, payload: { alasan: nullableTrim(body.alasan, 300) } });
      return NextResponse.json({ ok: true });
    }

    const mapping = await getAccountMapping();
    const akun = trimString(body.paymentAccountCode, 50) || lama.paymentAccountCode || mapping.bankMandiri;
    // Tanggal uang benar-benar dibayarkan (default hari ini), bukan tanggal pengajuan.
    const tanggal = tanggalTransaksiDariForm(body.date);
    ensure(tanggal, "Tanggal bayar tidak valid");
    await pastikanPeriodeTerbuka(tanggal);
    if (body.konfirmasi !== true) {
      const p = await peringatanSaldo(akun, lama.amount);
      if (p) return NextResponse.json({ error: p, perluKonfirmasi: true }, { status: 409 });
    }
    await db.update(expenses).set({ status: "Approved", paymentAccountCode: akun, date: tanggal }).where(eq(expenses.id, expenseId));
    await upsertExpenseJournal(expenseId);
    await audit({ userId: user.id, action: "expense.approve", entity: "expense", entityId: expenseId, payload: { akun, amount: lama.amount } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal memproses persetujuan");
  }
}
