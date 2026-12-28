import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";

import { db } from "@/db";
import { clientPos, clients, invoices, quotations, supplierPos, suppliers } from "@/db/schema";
import type { AppRole } from "@/lib/auth";
import { kunciTanggal } from "@/lib/masa-berlaku";
import { nomorDokumen } from "@/lib/nomor-dokumen";
import { canAccessPath } from "@/lib/role-access";

// Pencarian lintas modul: nomor dokumen, nama klien/supplier, nomor PO klien, atau nominal (Rp).

export type JenisHasil = "tagihan" | "penawaran" | "po" | "po-supplier" | "klien" | "supplier";

export type HasilCari = {
  jenis: JenisHasil;
  id: number;
  judul: string;
  keterangan: string;
  nilai: number | null;
  tanggal: string | null;
  href: string;
};

const BATAS = 6;

/** "12.500.000", "12500000", "Rp 12,5jt" → angka; null kalau bukan nominal. */
export function bacaNominal(q: string): number | null {
  const s = q.toLowerCase().replace(/rp\.?/g, "").replace(/\s+/g, "");
  const jt = s.match(/^(\d+(?:[.,]\d+)?)(jt|juta)$/);
  if (jt) return Math.round(Number(jt[1].replace(",", ".")) * 1_000_000);
  if (!/^\d{1,3}([.]\d{3})+$|^\d{5,}$/.test(s)) return null;
  const n = Number(s.replace(/\./g, ""));
  return Number.isFinite(n) && n >= 1000 ? n : null;
}

const tgl = (d: Date | number | null | undefined) => (d ? kunciTanggal(new Date(d)) : null);

export async function cariSemua(qMentah: string, role: AppRole): Promise<HasilCari[]> {
  const q = qMentah.trim().slice(0, 80);
  if (q.length < 2) return [];
  const pola = `%${q.replace(/[%_]/g, "")}%`;
  const nominal = bacaNominal(q);
  // Cocok kalau nominal sama persis (toleransi Rp 1) atau 1% di sekitarnya, supaya "12,5jt" menemukan 12.487.500.
  const cocokNominal = (kolom: SQL | ReturnType<typeof sql>) =>
    nominal ? sql`abs(${kolom} - ${nominal}) <= max(1, ${nominal} * 0.01)` : sql`0`;

  const boleh = (path: string) => canAccessPath(role, path);
  const tugas: Promise<HasilCari[]>[] = [];

  if (boleh("/invoices")) {
    tugas.push(
      db
        .select({ id: invoices.id, nomor: invoices.nomor, date: invoices.date, total: invoices.total, status: invoices.status, klien: clients.name, poKlien: clientPos.poNumber })
        .from(invoices)
        .innerJoin(clients, eq(clients.id, invoices.clientId))
        .leftJoin(clientPos, eq(clientPos.id, invoices.clientPoId))
        .where(or(like(invoices.nomor, pola), like(clients.name, pola), like(clientPos.poNumber, pola), cocokNominal(sql`${invoices.total}`)))
        .orderBy(desc(invoices.id))
        .limit(BATAS)
        .then((rows) =>
          rows.map((r) => {
            const nomor = nomorDokumen("INV", r.id, r.nomor, r.date);
            return { jenis: "tagihan" as const, id: r.id, judul: nomor, keterangan: [r.klien, r.poKlien ? `PO ${r.poKlien}` : null].filter(Boolean).join(" · "), nilai: Number(r.total ?? 0), tanggal: tgl(r.date), href: `/invoices?q=${encodeURIComponent(nomor)}` };
          }),
        ),
    );
  }

  if (boleh("/quotations")) {
    tugas.push(
      db
        .select({ id: quotations.id, nomor: quotations.nomor, date: quotations.date, total: quotations.total, subject: quotations.subject, klien: clients.name })
        .from(quotations)
        .innerJoin(clients, eq(clients.id, quotations.clientId))
        .where(or(like(quotations.nomor, pola), like(clients.name, pola), like(quotations.subject, pola), cocokNominal(sql`${quotations.total}`)))
        .orderBy(desc(quotations.id))
        .limit(BATAS)
        .then((rows) =>
          rows.map((r) => {
            const nomor = nomorDokumen("SP", r.id, r.nomor, r.date);
            return { jenis: "penawaran" as const, id: r.id, judul: nomor, keterangan: [r.klien, r.subject].filter(Boolean).join(" · "), nilai: Number(r.total ?? 0), tanggal: tgl(r.date), href: `/quotations?q=${encodeURIComponent(nomor)}` };
          }),
        ),
    );
  }

  if (boleh("/po")) {
    tugas.push(
      db
        .select({ id: clientPos.id, poNumber: clientPos.poNumber, poDate: clientPos.poDate, value: clientPos.value, klien: clients.name })
        .from(clientPos)
        .innerJoin(clients, eq(clients.id, clientPos.clientId))
        .where(or(like(clientPos.poNumber, pola), like(clients.name, pola), cocokNominal(sql`${clientPos.value}`)))
        .orderBy(desc(clientPos.id))
        .limit(BATAS)
        .then((rows) =>
          rows.map((r) => ({ jenis: "po" as const, id: r.id, judul: `PO ${r.poNumber}`, keterangan: r.klien, nilai: r.value == null ? null : Number(r.value), tanggal: tgl(r.poDate), href: `/po/${r.id}` })),
        ),
      db
        .select({ id: supplierPos.id, nomor: supplierPos.nomor, date: supplierPos.date, total: supplierPos.total, supplier: supplierPos.supplierName, clientPoId: supplierPos.clientPoId, status: supplierPos.status })
        .from(supplierPos)
        .where(or(like(supplierPos.nomor, pola), like(supplierPos.supplierName, pola), cocokNominal(sql`${supplierPos.total}`)))
        .orderBy(desc(supplierPos.id))
        .limit(BATAS)
        .then((rows) =>
          rows.map((r) => ({ jenis: "po-supplier" as const, id: r.id, judul: nomorDokumen("PO", r.id, r.nomor, r.date), keterangan: [r.supplier, r.status].filter(Boolean).join(" · "), nilai: Number(r.total ?? 0), tanggal: tgl(r.date), href: `/po-supplier?q=${encodeURIComponent(nomorDokumen("PO", r.id, r.nomor, r.date))}` })),
        ),
    );
  }

  if (boleh("/clients")) {
    tugas.push(
      db
        .select({ id: clients.id, name: clients.name, contact: clients.contactPerson, phone: clients.phone })
        .from(clients)
        .where(or(like(clients.name, pola), like(clients.contactPerson, pola), like(clients.phone, pola), like(clients.npwp, pola)))
        .orderBy(clients.name)
        .limit(BATAS)
        .then((rows) => rows.map((r) => ({ jenis: "klien" as const, id: r.id, judul: r.name, keterangan: [r.contact, r.phone].filter(Boolean).join(" · ") || "Klien", nilai: null, tanggal: null, href: `/clients?q=${encodeURIComponent(r.name)}` }))),
    );
  }

  if (boleh("/suppliers")) {
    tugas.push(
      db
        .select({ id: suppliers.id, name: suppliers.name, contact: suppliers.contactPerson, phone: suppliers.phone })
        .from(suppliers)
        .where(and(or(like(suppliers.name, pola), like(suppliers.contactPerson, pola), like(suppliers.phone, pola))))
        .orderBy(suppliers.name)
        .limit(BATAS)
        .then((rows) => rows.map((r) => ({ jenis: "supplier" as const, id: r.id, judul: r.name, keterangan: [r.contact, r.phone].filter(Boolean).join(" · ") || "Supplier", nilai: null, tanggal: null, href: `/suppliers?q=${encodeURIComponent(r.name)}` }))),
    );
  }

  const hasil = await Promise.all(tugas);
  return hasil.flat();
}
