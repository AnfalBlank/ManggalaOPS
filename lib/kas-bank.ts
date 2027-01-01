import { asc } from "drizzle-orm";

import { db } from "@/db";
import { accounts } from "@/db/schema";
import { getAccountMapping } from "@/lib/account-mapping";

export type AkunSederhana = { code: string; name: string; type: string };

/** Akun kas & bank: akun pembayaran di setelan + akun aset berkode 10xx. */
export async function daftarAkunKasBank(): Promise<AkunSederhana[]> {
  const [mapping, semua] = await Promise.all([getAccountMapping(), db.select({ code: accounts.code, name: accounts.name, type: accounts.type }).from(accounts).orderBy(asc(accounts.code))]);
  const kode = new Set([mapping.cash, mapping.bankMandiri, mapping.bankBca]);
  return semua.filter((a) => a.type === "Asset" && (kode.has(a.code) || a.code.startsWith("10")));
}

export async function semuaAkun(): Promise<AkunSederhana[]> {
  return db.select({ code: accounts.code, name: accounts.name, type: accounts.type }).from(accounts).orderBy(asc(accounts.code));
}
