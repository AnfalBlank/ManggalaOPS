import { desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { expenses, supplierPos, suppliers } from "@/db/schema";
import { nullableTrim, trimString } from "@/lib/api-helpers";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Penulis = Tx | typeof db;

export type DataSupplier = { name: string; contactPerson: string | null; phone: string | null; email: string | null; address: string | null; notes: string | null };

export function bacaDataSupplier(body: Record<string, unknown>): DataSupplier {
  return {
    name: trimString(body.name, 200),
    contactPerson: nullableTrim(body.contactPerson, 200),
    phone: nullableTrim(body.phone, 50),
    email: nullableTrim(body.email, 200),
    address: nullableTrim(body.address, 500),
    notes: nullableTrim(body.notes, 1000),
  };
}

const kunciNama = (nama: string) => nama.trim().replace(/\s+/g, " ").toLowerCase();

export async function cariSupplierBernama(k: Penulis, nama: string, kecualiId?: number) {
  const rows = await k
    .select({ id: suppliers.id, name: suppliers.name })
    .from(suppliers)
    .where(sql`lower(trim(${suppliers.name})) = ${kunciNama(nama)}`);
  return rows.find((r) => r.id !== kecualiId) ?? null;
}

/**
 * Ambil id supplier dari nama: kalau udah ada di daftar (nama sama, huruf besar/kecil gak ngaruh) dipakai, data
 * kontak yang masih kosong dilengkapi. Kalau belum ada, otomatis ditambahin ke daftar supplier.
 */
export async function pastikanSupplier(
  k: Penulis,
  isi: { name: string; contactPerson?: string | null; phone?: string | null; address?: string | null },
): Promise<number | null> {
  const name = isi.name.trim().replace(/\s+/g, " ");
  if (!name) return null;
  const ada = await cariSupplierBernama(k, name);
  if (ada) {
    const [lama] = await k.select().from(suppliers).where(eq(suppliers.id, ada.id));
    const lengkapi: Partial<DataSupplier> = {};
    if (!lama.contactPerson && isi.contactPerson) lengkapi.contactPerson = isi.contactPerson;
    if (!lama.phone && isi.phone) lengkapi.phone = isi.phone;
    if (!lama.address && isi.address) lengkapi.address = isi.address;
    if (Object.keys(lengkapi).length) await k.update(suppliers).set(lengkapi).where(eq(suppliers.id, ada.id));
    return ada.id;
  }
  const [baru] = await k
    .insert(suppliers)
    .values({ name, contactPerson: isi.contactPerson ?? null, phone: isi.phone ?? null, address: isi.address ?? null, createdAt: new Date() })
    .returning({ id: suppliers.id });
  return baru.id;
}

export type SupplierBaris = DataSupplier & { id: number; jumlahPo: number; totalPo: number; jumlahBelanja: number; totalBelanja: number };

export async function getSuppliers(): Promise<SupplierBaris[]> {
  const [rows, po, belanja] = await Promise.all([
    db.select().from(suppliers).orderBy(suppliers.name),
    db
      .select({ supplierId: supplierPos.supplierId, jumlah: sql<number>`count(*)`, total: sql<number>`coalesce(sum(${supplierPos.total}), 0)` })
      .from(supplierPos)
      .where(sql`${supplierPos.status} != 'Batal'`)
      .groupBy(supplierPos.supplierId),
    db
      .select({ supplierId: expenses.supplierId, jumlah: sql<number>`count(*)`, total: sql<number>`coalesce(sum(${expenses.amount}), 0)` })
      .from(expenses)
      .groupBy(expenses.supplierId),
  ]);
  return rows.map((s) => {
    const p = po.find((x) => x.supplierId === s.id);
    const b = belanja.find((x) => x.supplierId === s.id);
    return {
      id: s.id,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      notes: s.notes,
      jumlahPo: Number(p?.jumlah ?? 0),
      totalPo: Number(p?.total ?? 0),
      jumlahBelanja: Number(b?.jumlah ?? 0),
      totalBelanja: Number(b?.total ?? 0),
    };
  });
}

export type SupplierPilihan = { id: number; name: string; contactPerson: string | null; phone: string | null; address: string | null };

export async function getSupplierOptions(): Promise<SupplierPilihan[]> {
  return db
    .select({ id: suppliers.id, name: suppliers.name, contactPerson: suppliers.contactPerson, phone: suppliers.phone, address: suppliers.address })
    .from(suppliers)
    .orderBy(suppliers.name);
}

export async function supplierDipakai(id: number) {
  const [po, belanja] = await Promise.all([
    db.select({ id: supplierPos.id }).from(supplierPos).where(eq(supplierPos.supplierId, id)).limit(1),
    db.select({ id: expenses.id }).from(expenses).where(eq(expenses.supplierId, id)).orderBy(desc(expenses.id)).limit(1),
  ]);
  return po.length > 0 || belanja.length > 0;
}
