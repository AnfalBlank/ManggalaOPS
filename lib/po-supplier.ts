import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";

import { db } from "@/db";
import { clientPoItems, clientPos, clients, expenses, supplierPoItems, supplierPoReceipts, supplierPos, suppliers } from "@/db/schema";
import { ensure, nullableTrim, trimString } from "@/lib/api-helpers";
import { parseMoneyInput } from "@/lib/money";
import { ambilNomor, nomorDokumen } from "@/lib/nomor-dokumen";
import { computeOutputTax, normalizeTaxPercent } from "@/lib/output-tax";
import { pastikanSupplier } from "@/lib/supplier";

// PO ke supplier: buat, ubah, terbitkan, terima barang (boleh bertahap), dan status bayar.
// Status: Draft → Dikirim ke supplier (terbit) → Diterima sebagian → Barang diterima. Batal kapan saja sebelum diterima.
// Status bayar dihitung dari pengeluaran yang dihubungkan ke PO supplier (disetujui = sudah dibayar).

export const STATUS_PO_SUPPLIER = ["Draft", "Dikirim ke supplier", "Diterima sebagian", "Barang diterima", "Batal"] as const;
export type StatusPoSupplier = (typeof STATUS_PO_SUPPLIER)[number];
export type StatusBayar = "belum" | "sebagian" | "lunas";

export type BarangPoSupplier = { id: number; description: string; qty: number; unit: string; unitPrice: number; amount: number; clientPoItemId: number | null; diterima: number };

export type PoSupplier = {
  id: number;
  code: string;
  clientPoId: number | null;
  poNumber: string | null;
  clientName: string | null;
  supplierId: number | null;
  supplierName: string;
  supplierContact: string | null;
  supplierPhone: string | null;
  supplierAddress: string | null;
  supplierEmail: string | null;
  date: string | null;
  expectedDate: string | null;
  paymentTerms: string | null;
  notes: string | null;
  subtotal: number;
  tax: number;
  total: number;
  taxPercent: number;
  status: string;
  items: BarangPoSupplier[];
  qtyTotal: number;
  qtyDiterima: number;
  dibayar: number;
  menungguBayar: number;
  sisaBayar: number;
  statusBayar: StatusBayar;
  terimaTerakhir: string | null;
};

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);
const SELISIH = 1;

export async function getSupplierPoList(filter?: { clientPoId?: number; id?: number }): Promise<PoSupplier[]> {
  const base = db
    .select({ s: supplierPos, poNumber: clientPos.poNumber, clientName: clients.name, supplierEmail: suppliers.email })
    .from(supplierPos)
    .leftJoin(clientPos, eq(supplierPos.clientPoId, clientPos.id))
    .leftJoin(clients, eq(clientPos.clientId, clients.id))
    .leftJoin(suppliers, eq(supplierPos.supplierId, suppliers.id));
  const where = filter?.id ? eq(supplierPos.id, filter.id) : filter?.clientPoId ? eq(supplierPos.clientPoId, filter.clientPoId) : undefined;
  const rows = await (where ? base.where(where) : base).orderBy(desc(supplierPos.id));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.s.id);

  const [items, terima, bayar] = await Promise.all([
    db.select().from(supplierPoItems).where(inArray(supplierPoItems.supplierPoId, ids)).orderBy(supplierPoItems.id),
    db
      .select({ itemId: supplierPoReceipts.supplierPoItemId, qty: sql<number>`sum(${supplierPoReceipts.qty})`, terakhir: sql<number>`max(${supplierPoReceipts.date})` })
      .from(supplierPoReceipts)
      .where(inArray(supplierPoReceipts.supplierPoId, ids))
      .groupBy(supplierPoReceipts.supplierPoItemId),
    db
      .select({
        supplierPoId: expenses.supplierPoId,
        disetujui: sql<number>`coalesce(sum(case when ${expenses.status} = 'Approved' then ${expenses.amount} else 0 end), 0)`,
        menunggu: sql<number>`coalesce(sum(case when ${expenses.status} = 'Pending' then ${expenses.amount} else 0 end), 0)`,
      })
      .from(expenses)
      .where(and(inArray(expenses.supplierPoId, ids), ne(expenses.status, "Rejected")))
      .groupBy(expenses.supplierPoId),
  ]);
  const petaTerima = new Map(terima.map((t) => [t.itemId, { qty: Number(t.qty), terakhir: Number(t.terakhir) }]));
  const petaBayar = new Map(bayar.map((b) => [b.supplierPoId!, { disetujui: Number(b.disetujui), menunggu: Number(b.menunggu) }]));

  return rows.map(({ s, poNumber, clientName, supplierEmail }) => {
    const barang = items
      .filter((i) => i.supplierPoId === s.id)
      .map((i) => ({
        id: i.id,
        description: i.description,
        qty: i.qty,
        unit: i.unit ?? "Unit",
        unitPrice: i.unitPrice,
        amount: i.amount,
        clientPoItemId: i.clientPoItemId ?? null,
        diterima: petaTerima.get(i.id)?.qty ?? 0,
      }));
    const terakhirMs = Math.max(0, ...barang.map((b) => petaTerima.get(b.id)?.terakhir ?? 0));
    const total = s.total ?? 0;
    const b = petaBayar.get(s.id) ?? { disetujui: 0, menunggu: 0 };
    const sisaBayar = Math.max(0, total - b.disetujui);
    const subtotal = s.subtotal ?? 0;
    return {
      id: s.id,
      code: nomorDokumen("PO", s.id, s.nomor, s.date),
      clientPoId: s.clientPoId ?? null,
      poNumber: poNumber ?? null,
      clientName: clientName ?? null,
      supplierId: s.supplierId,
      supplierName: s.supplierName,
      supplierContact: s.supplierContact,
      supplierPhone: s.supplierPhone,
      supplierAddress: s.supplierAddress,
      supplierEmail: supplierEmail ?? null,
      date: iso(s.date),
      expectedDate: iso(s.expectedDate),
      paymentTerms: s.paymentTerms,
      notes: s.notes,
      subtotal,
      tax: s.tax ?? 0,
      total,
      taxPercent: subtotal > 0 ? Math.round(((s.tax ?? 0) / subtotal) * 10000) / 100 : 0,
      status: s.status ?? "Draft",
      items: barang,
      qtyTotal: barang.reduce((n, i) => n + i.qty, 0),
      qtyDiterima: barang.reduce((n, i) => n + Math.min(i.qty, i.diterima), 0),
      dibayar: b.disetujui,
      menungguBayar: b.menunggu,
      sisaBayar,
      statusBayar: total > 0 && sisaBayar <= SELISIH ? "lunas" : b.disetujui > 0 ? "sebagian" : "belum",
      terimaTerakhir: terakhirMs ? new Date(terakhirMs * (terakhirMs < 1e12 ? 1000 : 1)).toISOString() : null,
    };
  });
}

type Konek = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type IsiPoSupplier = {
  clientPoId: number | null;
  supplierName: string;
  supplierContact: string | null;
  supplierPhone: string | null;
  supplierAddress: string | null;
  date: Date;
  expectedDate: Date | null;
  paymentTerms: string | null;
  notes: string | null;
  taxPercent: number;
  items: { description: string; qty: number; unit: string; unitPrice: number; amount: number; clientPoItemId: number | null }[];
};

/** Baca & periksa isian form PO supplier dari body request. */
export async function bacaIsiPoSupplier(body: Record<string, unknown>, clientPoIdPaksa?: number | null): Promise<IsiPoSupplier> {
  const supplierName = trimString(body.supplierName, 200);
  ensure(supplierName, "Nama supplier wajib diisi");
  const clientPoId = clientPoIdPaksa !== undefined ? clientPoIdPaksa : Number(body.clientPoId) > 0 ? Math.floor(Number(body.clientPoId)) : null;
  if (clientPoId) ensure(await db.query.clientPos.findFirst({ where: eq(clientPos.id, clientPoId) }), "PO klien tidak ditemukan");

  type Mentah = { description?: string; qty?: number | string; unit?: string; unitPrice?: number | string; clientPoItemId?: number | string | null };
  const items = (Array.isArray(body.items) ? (body.items as Mentah[]) : [])
    .map((i) => {
      const qty = Math.floor(Number(i.qty) || 0);
      const unitPrice = parseMoneyInput(i.unitPrice);
      const clientPoItemId = Number(i.clientPoItemId) > 0 ? Math.floor(Number(i.clientPoItemId)) : null;
      return { description: trimString(i.description, 1000), qty, unit: trimString(i.unit, 50) || "Unit", unitPrice, amount: qty * unitPrice, clientPoItemId };
    })
    .filter((i) => i.description && i.qty > 0);
  ensure(items.length > 0, "Isi minimal satu barang");
  // Barang yang disambung ke barang PO klien harus barang PO klien itu juga.
  const barangPo = clientPoId
    ? new Set((await db.select({ id: clientPoItems.id }).from(clientPoItems).where(eq(clientPoItems.clientPoId, clientPoId))).map((b) => b.id))
    : new Set<number>();
  for (const i of items) if (i.clientPoItemId && !barangPo.has(i.clientPoItemId)) i.clientPoItemId = null;

  const date = body.date ? new Date(String(body.date)) : new Date();
  ensure(!Number.isNaN(date.getTime()), "Tanggal PO supplier tidak valid");
  const expectedDate = body.expectedDate ? new Date(String(body.expectedDate)) : null;
  ensure(!expectedDate || !Number.isNaN(expectedDate.getTime()), "Tanggal kirim tidak valid");

  return {
    clientPoId,
    supplierName,
    supplierContact: nullableTrim(body.supplierContact, 200),
    supplierPhone: nullableTrim(body.supplierPhone, 50),
    supplierAddress: nullableTrim(body.supplierAddress, 500),
    date,
    expectedDate,
    paymentTerms: nullableTrim(body.paymentTerms, 200),
    notes: nullableTrim(body.notes, 2000),
    taxPercent: normalizeTaxPercent(body.taxPercent, 11),
    items,
  };
}

function nilaiPo(isi: IsiPoSupplier) {
  const subtotal = isi.items.reduce((s, i) => s + i.amount, 0);
  const { tax, total } = computeOutputTax(subtotal, isi.taxPercent);
  return { subtotal, tax, total };
}

async function simpanSupplier(tx: Konek, isi: IsiPoSupplier) {
  return pastikanSupplier(tx, { name: isi.supplierName, contactPerson: isi.supplierContact, phone: isi.supplierPhone, address: isi.supplierAddress });
}

export async function buatPoSupplier(isi: IsiPoSupplier, userId: number) {
  const { subtotal, tax, total } = nilaiPo(isi);
  return db.transaction(async (tx) => {
    const nomor = await ambilNomor(tx, "PO", isi.date);
    const supplierId = await simpanSupplier(tx, isi);
    const [sup] = await tx
      .insert(supplierPos)
      .values({
        nomor,
        clientPoId: isi.clientPoId,
        supplierId,
        supplierName: isi.supplierName,
        supplierContact: isi.supplierContact,
        supplierPhone: isi.supplierPhone,
        supplierAddress: isi.supplierAddress,
        date: isi.date,
        expectedDate: isi.expectedDate,
        paymentTerms: isi.paymentTerms,
        notes: isi.notes,
        subtotal,
        tax,
        total,
        status: "Draft",
        createdBy: userId,
        createdAt: new Date(),
      })
      .returning({ id: supplierPos.id });
    await tx.insert(supplierPoItems).values(isi.items.map((i) => ({ ...i, supplierPoId: sup.id })));
    return { id: sup.id, total };
  });
}

/** Ubah PO supplier. Nomor tetap. Tidak boleh kalau sudah batal atau sudah ada barang diterima. */
export async function ubahPoSupplier(id: number, isi: IsiPoSupplier) {
  const lama = await db.query.supplierPos.findFirst({ where: eq(supplierPos.id, id) });
  ensure(lama, "PO supplier tidak ditemukan");
  ensure(lama.status !== "Batal", "PO supplier yang sudah batal tidak bisa diubah");
  const [sudahTerima] = await db.select({ n: sql<number>`count(*)` }).from(supplierPoReceipts).where(eq(supplierPoReceipts.supplierPoId, id));
  ensure(Number(sudahTerima?.n ?? 0) === 0, "Barang PO ini sudah ada yang diterima, jadi tidak bisa diubah lagi. Batalkan dan buat PO baru kalau perlu.");
  const { subtotal, tax, total } = nilaiPo(isi);
  const [bayar] = await db
    .select({ n: sql<number>`coalesce(sum(${expenses.amount}), 0)` })
    .from(expenses)
    .where(and(eq(expenses.supplierPoId, id), eq(expenses.status, "Approved")));
  ensure(Number(bayar?.n ?? 0) <= total + SELISIH, "Total baru lebih kecil dari yang sudah dibayar ke supplier");

  await db.transaction(async (tx) => {
    const supplierId = await simpanSupplier(tx, isi);
    await tx
      .update(supplierPos)
      .set({
        clientPoId: isi.clientPoId,
        supplierId,
        supplierName: isi.supplierName,
        supplierContact: isi.supplierContact,
        supplierPhone: isi.supplierPhone,
        supplierAddress: isi.supplierAddress,
        date: isi.date,
        expectedDate: isi.expectedDate,
        paymentTerms: isi.paymentTerms,
        notes: isi.notes,
        subtotal,
        tax,
        total,
      })
      .where(eq(supplierPos.id, id));
    await tx.delete(supplierPoItems).where(eq(supplierPoItems.supplierPoId, id));
    await tx.insert(supplierPoItems).values(isi.items.map((i) => ({ ...i, supplierPoId: id })));
  });
  return { total };
}

async function statusDariPenerimaan(tx: Konek | typeof db, id: number) {
  const items = await tx.select({ id: supplierPoItems.id, qty: supplierPoItems.qty }).from(supplierPoItems).where(eq(supplierPoItems.supplierPoId, id));
  const terima = await tx
    .select({ itemId: supplierPoReceipts.supplierPoItemId, qty: sql<number>`sum(${supplierPoReceipts.qty})` })
    .from(supplierPoReceipts)
    .where(eq(supplierPoReceipts.supplierPoId, id))
    .groupBy(supplierPoReceipts.supplierPoItemId);
  const peta = new Map(terima.map((t) => [t.itemId, Number(t.qty)]));
  const ada = terima.some((t) => Number(t.qty) > 0);
  const lengkap = items.length > 0 && items.every((i) => (peta.get(i.id) ?? 0) >= i.qty);
  return lengkap ? "Barang diterima" : ada ? "Diterima sebagian" : null;
}

/** Catat barang diterima. qty per barang; yang 0 dilewati. Status PO ikut diperbarui. */
export async function terimaBarang(id: number, userId: number, baris: { itemId: number; qty: number }[], tanggal: Date, catatan: string | null) {
  const po = await db.query.supplierPos.findFirst({ where: eq(supplierPos.id, id) });
  ensure(po, "PO supplier tidak ditemukan");
  ensure(po.status !== "Draft", "Terbitkan PO dulu sebelum mencatat barang diterima");
  ensure(po.status !== "Batal", "PO supplier sudah batal");
  const items = await db.select().from(supplierPoItems).where(eq(supplierPoItems.supplierPoId, id));
  const sudah = await db
    .select({ itemId: supplierPoReceipts.supplierPoItemId, qty: sql<number>`sum(${supplierPoReceipts.qty})` })
    .from(supplierPoReceipts)
    .where(eq(supplierPoReceipts.supplierPoId, id))
    .groupBy(supplierPoReceipts.supplierPoItemId);
  const petaSudah = new Map(sudah.map((s) => [s.itemId, Number(s.qty)]));

  const masuk = baris.filter((b) => b.qty > 0);
  ensure(masuk.length > 0, "Isi jumlah barang yang diterima");
  for (const b of masuk) {
    const item = items.find((i) => i.id === b.itemId);
    ensure(item, "Barang tidak ada di PO ini");
    const sisa = item.qty - (petaSudah.get(item.id) ?? 0);
    ensure(Number.isInteger(b.qty) && b.qty <= sisa, `${item.description.split("\n")[0]}: maksimal ${Math.max(sisa, 0)} lagi`);
  }

  return db.transaction(async (tx) => {
    await tx.insert(supplierPoReceipts).values(
      masuk.map((b) => ({ supplierPoId: id, supplierPoItemId: b.itemId, qty: b.qty, date: tanggal, note: catatan, createdBy: userId, createdAt: new Date() })),
    );
    const status = await statusDariPenerimaan(tx, id);
    if (status) await tx.update(supplierPos).set({ status }).where(eq(supplierPos.id, id));
    return status;
  });
}

/** Ganti status manual. "Barang diterima" = semua sisa barang dicatat diterima hari ini. */
export async function gantiStatusPoSupplier(id: number, userId: number, status: string) {
  ensure((STATUS_PO_SUPPLIER as readonly string[]).includes(status), "Status tidak dikenal");
  const po = await db.query.supplierPos.findFirst({ where: eq(supplierPos.id, id) });
  ensure(po, "PO supplier tidak ditemukan");
  const [nTerima] = await db.select({ n: sql<number>`count(*)` }).from(supplierPoReceipts).where(eq(supplierPoReceipts.supplierPoId, id));
  const adaTerima = Number(nTerima?.n ?? 0) > 0;

  if (status === "Draft") ensure(!adaTerima, "Barang sudah ada yang diterima, PO tidak bisa kembali ke draf");
  if (status === "Batal") ensure(!adaTerima, "Barang sudah ada yang diterima, PO tidak bisa dibatalkan");
  if (status === "Diterima sebagian") ensure(false, "Status ini terisi otomatis saat mencatat barang diterima sebagian");

  if (status === "Barang diterima") {
    ensure(po.status !== "Draft" && po.status !== "Batal", "Terbitkan PO dulu sebelum menandai barang diterima");
    const items = await db.select().from(supplierPoItems).where(eq(supplierPoItems.supplierPoId, id));
    const sudah = await db
      .select({ itemId: supplierPoReceipts.supplierPoItemId, qty: sql<number>`sum(${supplierPoReceipts.qty})` })
      .from(supplierPoReceipts)
      .where(eq(supplierPoReceipts.supplierPoId, id))
      .groupBy(supplierPoReceipts.supplierPoItemId);
    const petaSudah = new Map(sudah.map((s) => [s.itemId, Number(s.qty)]));
    const sisa = items.map((i) => ({ itemId: i.id, qty: i.qty - (petaSudah.get(i.id) ?? 0) })).filter((b) => b.qty > 0);
    if (sisa.length > 0) {
      await terimaBarang(id, userId, sisa, new Date(), "Ditandai diterima semua");
      return;
    }
  }
  if (status === "Dikirim ke supplier" && adaTerima) {
    // Masih ada barang diterima: status ditentukan dari penerimaan.
    const s = await statusDariPenerimaan(db, id);
    if (s) status = s;
  }
  await db.update(supplierPos).set({ status }).where(eq(supplierPos.id, id));
}
