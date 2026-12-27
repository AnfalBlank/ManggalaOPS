import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";

import { db } from "@/db";
import { clients, invoiceNotes, invoiceTerms, invoices, payments, users } from "@/db/schema";
import { ensure } from "@/lib/api-helpers";
import { kunciTanggal } from "@/lib/masa-berlaku";
import { nomorDokumen } from "@/lib/nomor-dokumen";

// Penagihan: catatan hasil menghubungi klien (+ janji bayar) dan jadwal termin pembayaran per tagihan.

export type StatusTermin = "lunas" | "sebagian" | "telat" | "belum";

export type TerminTerhitung = {
  id?: number;
  sequence: number;
  label: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD (WIB)
  terbayar: number;
  status: StatusTermin;
};

export type CatatanPenagihan = {
  id: number;
  note: string;
  promiseDate: string | null;
  createdAt: string | null;
  createdByName: string | null;
};

export type DataPenagihan = {
  invoiceId: number;
  nomor: string;
  clientName: string;
  total: number;
  terbayar: number;
  sisa: number;
  tanggalTerbit: string;
  jatuhTempo: string | null;
  termin: TerminTerhitung[];
  catatan: CatatanPenagihan[];
};

const SELISIH_BOLEH = 1; // toleransi pembulatan Rp 1

/** Status tiap termin dari total yang sudah dibayar, dialokasikan berurutan (termin 1 dulu). */
export function hitungTermin(
  termin: { id?: number; sequence: number; label: string; amount: number; dueDate: string }[],
  terbayar: number,
  hariIni: string,
): TerminTerhitung[] {
  let sisaBayar = terbayar;
  return [...termin]
    .sort((a, b) => a.sequence - b.sequence)
    .map((t) => {
      const dialokasikan = Math.max(0, Math.min(t.amount, sisaBayar));
      sisaBayar -= dialokasikan;
      const lunas = dialokasikan >= t.amount - SELISIH_BOLEH;
      const status: StatusTermin = lunas ? "lunas" : t.dueDate < hariIni ? "telat" : dialokasikan > 0 ? "sebagian" : "belum";
      return { ...t, terbayar: dialokasikan, status };
    });
}

async function totalTerbayar(invoiceId: number) {
  const [r] = await db
    .select({ jumlah: sql<number>`coalesce(sum(${payments.amount}), 0)` })
    .from(payments)
    .where(eq(payments.invoiceId, invoiceId));
  return Number(r?.jumlah ?? 0);
}

export async function getDataPenagihan(invoiceId: number): Promise<DataPenagihan | null> {
  const [inv] = await db
    .select({ id: invoices.id, nomor: invoices.nomor, date: invoices.date, dueDate: invoices.dueDate, total: invoices.total, clientName: clients.name })
    .from(invoices)
    .leftJoin(clients, eq(clients.id, invoices.clientId))
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  if (!inv) return null;

  const [terbayar, barisTermin, barisCatatan] = await Promise.all([
    totalTerbayar(invoiceId),
    db.select().from(invoiceTerms).where(eq(invoiceTerms.invoiceId, invoiceId)).orderBy(asc(invoiceTerms.sequence)),
    db
      .select({ id: invoiceNotes.id, note: invoiceNotes.note, promiseDate: invoiceNotes.promiseDate, createdAt: invoiceNotes.createdAt, createdByName: users.name })
      .from(invoiceNotes)
      .leftJoin(users, eq(users.id, invoiceNotes.createdBy))
      .where(eq(invoiceNotes.invoiceId, invoiceId))
      .orderBy(desc(invoiceNotes.id)),
  ]);

  const total = Number(inv.total ?? 0);
  return {
    invoiceId: inv.id,
    nomor: nomorDokumen("INV", inv.id, inv.nomor, inv.date),
    clientName: inv.clientName ?? "-",
    total,
    terbayar,
    sisa: Math.max(0, total - terbayar),
    tanggalTerbit: kunciTanggal(new Date(inv.date)),
    jatuhTempo: inv.dueDate ? kunciTanggal(new Date(inv.dueDate)) : null,
    termin: hitungTermin(
      barisTermin.map((t) => ({ id: t.id, sequence: t.sequence, label: t.label, amount: Number(t.amount), dueDate: kunciTanggal(new Date(t.dueDate)) })),
      terbayar,
      kunciTanggal(new Date()),
    ),
    catatan: barisCatatan.map((c) => ({
      id: c.id,
      note: c.note,
      promiseDate: c.promiseDate ? kunciTanggal(new Date(c.promiseDate)) : null,
      createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : null,
      createdByName: c.createdByName ?? null,
    })),
  };
}

/** "YYYY-MM-DD" (WIB) → Date jam 00.00 WIB. */
export function tanggalWib(kunci: string): Date {
  ensure(/^\d{4}-\d{2}-\d{2}$/.test(kunci), "Format tanggal tidak valid");
  const d = new Date(`${kunci}T00:00:00+07:00`);
  ensure(!Number.isNaN(d.getTime()), "Tanggal tidak valid");
  return d;
}

export async function tambahCatatan(invoiceId: number, userId: number, note: string, promiseDate: string | null) {
  ensure(note.trim().length >= 2, "Isi catatan penagihan dulu");
  const janji = promiseDate ? tanggalWib(promiseDate) : null;
  if (janji) ensure(promiseDate! >= kunciTanggal(new Date(Date.now() - 24 * 60 * 60 * 1000)), "Tanggal janji bayar tidak boleh sudah lewat");
  const [baru] = await db
    .insert(invoiceNotes)
    .values({ invoiceId, note: note.trim(), promiseDate: janji, createdBy: userId, createdAt: new Date() })
    .returning({ id: invoiceNotes.id });
  return baru.id;
}

export async function hapusCatatan(invoiceId: number, noteId: number) {
  await db.delete(invoiceNotes).where(and(eq(invoiceNotes.id, noteId), eq(invoiceNotes.invoiceId, invoiceId)));
}

/** Ganti seluruh jadwal termin. Kosong = tanpa termin (bayar sekaligus sesuai jatuh tempo). */
export async function simpanTermin(invoiceId: number, termin: { label: string; amount: number; dueDate: string }[]) {
  const [inv] = await db.select({ total: invoices.total, date: invoices.date, status: invoices.status }).from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  ensure(inv, "Tagihan tidak ditemukan");
  const total = Number(inv.total ?? 0);
  const terbit = kunciTanggal(new Date(inv.date));

  if (termin.length > 0) {
    ensure(termin.length >= 2 && termin.length <= 12, "Jadwal termin berisi 2 sampai 12 termin");
    termin.forEach((t, i) => {
      ensure(t.label.trim().length > 0, `Nama termin ${i + 1} belum diisi`);
      ensure(Number.isFinite(t.amount) && t.amount > 0, `Nominal termin ${i + 1} harus lebih dari 0`);
      ensure(t.dueDate >= terbit, `Jatuh tempo termin ${i + 1} tidak boleh sebelum tanggal terbit tagihan`);
      if (i > 0) ensure(t.dueDate >= termin[i - 1].dueDate, `Jatuh tempo termin ${i + 1} tidak boleh sebelum termin ${i}`);
    });
    const jumlah = termin.reduce((s, t) => s + t.amount, 0);
    ensure(Math.abs(jumlah - total) <= SELISIH_BOLEH, `Jumlah semua termin (Rp ${Math.round(jumlah).toLocaleString("id-ID")}) harus sama dengan total tagihan (Rp ${Math.round(total).toLocaleString("id-ID")})`);
  }

  await db.transaction(async (tx) => {
    await tx.delete(invoiceTerms).where(eq(invoiceTerms.invoiceId, invoiceId));
    if (termin.length > 0) {
      await tx.insert(invoiceTerms).values(
        termin.map((t, i) => ({ invoiceId, sequence: i + 1, label: t.label.trim().slice(0, 80), amount: Math.round(t.amount * 100) / 100, dueDate: tanggalWib(t.dueDate) })),
      );
      // Jatuh tempo tagihan = jatuh tempo termin terakhir, agar umur piutang & daftar telat bayar konsisten.
      await tx.update(invoices).set({ dueDate: tanggalWib(termin[termin.length - 1].dueDate) }).where(eq(invoices.id, invoiceId));
    }
  });
}

export type RingkasanPenagihan = {
  janjiBayar?: { tanggal: string; telat: boolean };
  terminBerikut?: { label: string; dueDate: string; sisa: number; telat: boolean; ke: number; dari: number };
  jumlahCatatan: number;
};

/** Ringkasan penagihan untuk banyak tagihan sekaligus (badge di daftar tagihan). */
export async function getRingkasanPenagihan(invoiceIds: number[], terbayarPerTagihan: Map<number, number>) {
  const hasil = new Map<number, RingkasanPenagihan>();
  if (invoiceIds.length === 0) return hasil;
  const hariIni = kunciTanggal(new Date());

  const [catatan, termin] = await Promise.all([
    db
      .select({ invoiceId: invoiceNotes.invoiceId, promiseDate: invoiceNotes.promiseDate, id: invoiceNotes.id })
      .from(invoiceNotes)
      .where(inArray(invoiceNotes.invoiceId, invoiceIds))
      .orderBy(desc(invoiceNotes.id)),
    db.select().from(invoiceTerms).where(inArray(invoiceTerms.invoiceId, invoiceIds)).orderBy(asc(invoiceTerms.sequence)),
  ]);

  for (const c of catatan) {
    const r = hasil.get(c.invoiceId) ?? { jumlahCatatan: 0 };
    r.jumlahCatatan += 1;
    // Janji bayar terbaru (catatan terbaru yang punya tanggal janji).
    if (!r.janjiBayar && c.promiseDate) {
      const tgl = kunciTanggal(new Date(c.promiseDate));
      r.janjiBayar = { tanggal: tgl, telat: tgl < hariIni };
    }
    hasil.set(c.invoiceId, r);
  }

  const perTagihan = new Map<number, typeof termin>();
  for (const t of termin) perTagihan.set(t.invoiceId, [...(perTagihan.get(t.invoiceId) ?? []), t]);
  for (const [invoiceId, daftar] of perTagihan) {
    const terhitung = hitungTermin(
      daftar.map((t) => ({ sequence: t.sequence, label: t.label, amount: Number(t.amount), dueDate: kunciTanggal(new Date(t.dueDate)) })),
      terbayarPerTagihan.get(invoiceId) ?? 0,
      hariIni,
    );
    const berikut = terhitung.find((t) => t.status !== "lunas");
    const r = hasil.get(invoiceId) ?? { jumlahCatatan: 0 };
    if (berikut) {
      r.terminBerikut = { label: berikut.label, dueDate: berikut.dueDate, sisa: berikut.amount - berikut.terbayar, telat: berikut.status === "telat", ke: berikut.sequence, dari: terhitung.length };
    }
    hasil.set(invoiceId, r);
  }
  return hasil;
}

export type JanjiBayarItem = { invoiceId: number; nomor: string; clientName: string; tanggal: string; telat: boolean; sisa: number; catatan: string };

/** Janji bayar terbaru per tagihan yang belum lunas, urut tanggal janji (paling dekat/telat dulu). */
export async function getDaftarJanjiBayar(batas = 8): Promise<JanjiBayarItem[]> {
  const baris = await db
    .select({
      invoiceId: invoiceNotes.invoiceId,
      noteId: invoiceNotes.id,
      note: invoiceNotes.note,
      promiseDate: invoiceNotes.promiseDate,
      nomor: invoices.nomor,
      date: invoices.date,
      total: invoices.total,
      clientName: clients.name,
    })
    .from(invoiceNotes)
    .innerJoin(invoices, eq(invoices.id, invoiceNotes.invoiceId))
    .leftJoin(clients, eq(clients.id, invoices.clientId))
    .where(and(isNotNull(invoiceNotes.promiseDate), ne(invoices.status, "Paid")))
    .orderBy(desc(invoiceNotes.id));

  const terbaru = new Map<number, (typeof baris)[number]>();
  for (const b of baris) if (!terbaru.has(b.invoiceId)) terbaru.set(b.invoiceId, b);
  const ids = [...terbaru.keys()];
  if (ids.length === 0) return [];

  const bayar = await db
    .select({ invoiceId: payments.invoiceId, jumlah: sql<number>`coalesce(sum(${payments.amount}), 0)` })
    .from(payments)
    .where(inArray(payments.invoiceId, ids))
    .groupBy(payments.invoiceId);
  const terbayar = new Map(bayar.map((b) => [b.invoiceId, Number(b.jumlah)]));
  const hariIni = kunciTanggal(new Date());

  return [...terbaru.values()]
    .map((b) => {
      const tanggal = kunciTanggal(new Date(b.promiseDate!));
      return {
        invoiceId: b.invoiceId,
        nomor: nomorDokumen("INV", b.invoiceId, b.nomor, b.date),
        clientName: b.clientName ?? "-",
        tanggal,
        telat: tanggal < hariIni,
        sisa: Math.max(0, Number(b.total ?? 0) - (terbayar.get(b.invoiceId) ?? 0)),
        catatan: b.note,
      };
    })
    .filter((j) => j.sisa > SELISIH_BOLEH)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .slice(0, batas);
}
