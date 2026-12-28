import { and, eq, inArray, isNotNull, ne, notInArray, sql } from "drizzle-orm";

import { db } from "@/db";
import { clientPos, clients, expenses, supplierPos } from "@/db/schema";
import { kunciTanggal } from "@/lib/masa-berlaku";
import { nomorDokumen } from "@/lib/nomor-dokumen";

// Utang ke supplier = nilai PO supplier dikurangi pengeluaran yang sudah dicatat untuk PO itu.
// PO berstatus Draft (belum dikirim) dan Batal tidak dihitung. Pengeluaran Ditolak tidak dihitung sebagai bayar.

export type UtangSupplier = {
  id: number;
  clientPoId: number | null;
  nomor: string;
  supplier: string;
  poKlien: string | null;
  klien: string | null;
  tanggal: string;
  jatuhTempo: string;
  sumberJatuhTempo: "termin" | "perkiraan" | "tanggal-po";
  total: number;
  dibayar: number;
  menunggu: number; // pengeluaran yang belum disetujui
  sisa: number;
  hariLewat: number; // > 0 = lewat jatuh tempo
  status: string;
};

/** "Tempo 30 hari", "NET 45", "30 hr" → 30/45; null kalau tidak ada angka hari. */
export function hariDariTermin(termin: string | null | undefined): number | null {
  const s = String(termin ?? "").toLowerCase();
  if (/\b(cod|cbd|tunai|cash|lunas di muka|dp 100)\b/.test(s)) return 0;
  const m = s.match(/(\d{1,3})\s*(hari|hr|days?|d\b)/) ?? s.match(/net\s*(\d{1,3})/) ?? s.match(/tempo\s*(\d{1,3})/);
  return m ? Number(m[1]) : null;
}

function tambahHari(kunci: string, hari: number) {
  const d = new Date(`${kunci}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

function selisihHari(a: string, b: string) {
  return Math.round((new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86_400_000);
}

export async function getUtangSupplier(): Promise<UtangSupplier[]> {
  const pos = await db
    .select({
      id: supplierPos.id,
      nomor: supplierPos.nomor,
      clientPoId: supplierPos.clientPoId,
      supplierName: supplierPos.supplierName,
      date: supplierPos.date,
      expectedDate: supplierPos.expectedDate,
      paymentTerms: supplierPos.paymentTerms,
      total: supplierPos.total,
      status: supplierPos.status,
      poNumber: clientPos.poNumber,
      klien: clients.name,
    })
    .from(supplierPos)
    .leftJoin(clientPos, eq(clientPos.id, supplierPos.clientPoId))
    .leftJoin(clients, eq(clients.id, clientPos.clientId))
    .where(notInArray(supplierPos.status, ["Draft", "Batal"]));
  if (pos.length === 0) return [];

  const bayar = await db
    .select({
      supplierPoId: expenses.supplierPoId,
      disetujui: sql<number>`coalesce(sum(case when ${expenses.status} = 'Approved' then ${expenses.amount} else 0 end), 0)`,
      menunggu: sql<number>`coalesce(sum(case when ${expenses.status} = 'Pending' then ${expenses.amount} else 0 end), 0)`,
    })
    .from(expenses)
    .where(and(isNotNull(expenses.supplierPoId), inArray(expenses.supplierPoId, pos.map((p) => p.id)), ne(expenses.status, "Rejected")))
    .groupBy(expenses.supplierPoId);
  const peta = new Map(bayar.map((b) => [b.supplierPoId!, { disetujui: Number(b.disetujui), menunggu: Number(b.menunggu) }]));

  const hariIni = kunciTanggal(new Date());
  return pos
    .map((p) => {
      const tanggal = kunciTanggal(new Date(p.date));
      const hari = hariDariTermin(p.paymentTerms);
      // Jatuh tempo: tanggal PO + tempo di syarat bayar; kalau tidak ada, tanggal perkiraan barang datang; terakhir tanggal PO.
      const perkiraan = p.expectedDate ? kunciTanggal(new Date(p.expectedDate)) : null;
      const [jatuhTempo, sumberJatuhTempo] =
        hari != null ? [tambahHari(perkiraan && hari > 0 ? perkiraan : tanggal, hari), "termin" as const] : perkiraan ? [perkiraan, "perkiraan" as const] : [tanggal, "tanggal-po" as const];
      const b = peta.get(p.id) ?? { disetujui: 0, menunggu: 0 };
      const total = Number(p.total ?? 0);
      return {
        id: p.id,
        clientPoId: p.clientPoId,
        nomor: nomorDokumen("PO", p.id, p.nomor, p.date),
        supplier: p.supplierName,
        poKlien: p.poNumber ?? null,
        klien: p.klien ?? null,
        tanggal,
        jatuhTempo,
        sumberJatuhTempo,
        total,
        dibayar: b.disetujui,
        menunggu: b.menunggu,
        sisa: Math.max(0, total - b.disetujui),
        hariLewat: selisihHari(hariIni, jatuhTempo),
        status: p.status ?? "",
      };
    })
    .filter((u) => u.sisa > 1)
    .sort((a, b) => a.jatuhTempo.localeCompare(b.jatuhTempo));
}
