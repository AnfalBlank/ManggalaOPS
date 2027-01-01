import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";

import { db } from "@/db";
import { journalEntries, mutasiBank } from "@/db/schema";
import { ensure, ensurePositiveInt, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { batasTutupBuku, labelPeriode, periodeDari, periodeTerkunci } from "@/lib/periode-kunci";

// POST { aksi: "cocokkan", journalId } | { aksi: "abaikan" } | { aksi: "lepas" }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const id = ensurePositiveInt((await params).id, "id");
    const body = await request.json();
    const aksi = trimString(body.aksi, 20);
    const m = await db.query.mutasiBank.findFirst({ where: eq(mutasiBank.id, id) });
    ensure(m, "Mutasi tidak ditemukan");
    const batas = await batasTutupBuku();
    ensure(!periodeTerkunci(periodeDari(m.date), batas), `Buku ${labelPeriode(periodeDari(m.date))} sudah ditutup; mutasinya tidak bisa diubah.`);

    if (aksi === "cocokkan") {
      const journalId = ensurePositiveInt(body.journalId, "journalId");
      const baris = await db.select().from(journalEntries).where(and(eq(journalEntries.journalId, journalId), eq(journalEntries.accountCode, m.accountCode)));
      ensure(baris.length > 0, "Jurnal itu tidak menyentuh rekening ini");
      const nominal = baris.reduce((s, b) => s + Number(b.debit ?? 0) - Number(b.credit ?? 0), 0);
      ensure(Math.abs(nominal - Number(m.amount)) < 1, "Nominal jurnal tidak sama dengan nominal mutasi");
      const dipakai = await db.query.mutasiBank.findFirst({ where: and(eq(mutasiBank.journalId, journalId), eq(mutasiBank.accountCode, m.accountCode), ne(mutasiBank.id, id)) });
      ensure(!dipakai, "Jurnal itu sudah dicocokkan dengan mutasi lain");
      await db.update(mutasiBank).set({ status: "cocok", journalId }).where(eq(mutasiBank.id, id));
    } else if (aksi === "abaikan") {
      await db.update(mutasiBank).set({ status: "abaikan", journalId: null }).where(eq(mutasiBank.id, id));
    } else if (aksi === "lepas") {
      await db.update(mutasiBank).set({ status: "baru", journalId: null }).where(eq(mutasiBank.id, id));
    } else if (aksi === "hapus") {
      ensure(m.status !== "cocok", "Lepas dulu pasangannya sebelum menghapus mutasi");
      await db.delete(mutasiBank).where(eq(mutasiBank.id, id));
    } else {
      ensure(false, "Aksi tidak dikenal");
    }
    await audit({ userId: user.id, action: `mutasi.${aksi}`, entity: "mutasi_bank", entityId: id, payload: { journalId: body.journalId ?? null } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, "Gagal memproses mutasi");
  }
}
