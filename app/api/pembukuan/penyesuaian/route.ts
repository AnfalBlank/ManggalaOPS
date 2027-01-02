import { NextRequest, NextResponse } from "next/server";

import { ensure, toErrorResponse } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { parseMoneyInput } from "@/lib/money";
import { hitungPenyesuaian, simpanPenyesuaian, tanggalValid } from "@/lib/penyesuaian-saldo";

// GET ?tanggal=YYYY-MM-DD → saldo buku tiap rekening kas/bank sampai tanggal itu (+ penyesuaian yang sudah ada).
export async function GET(request: NextRequest) {
  try {
    await requireRole(["admin", "finance"]);
    const tanggal = request.nextUrl.searchParams.get("tanggal");
    ensure(tanggalValid(tanggal), "Tanggal tidak valid");
    return NextResponse.json(await hitungPenyesuaian(tanggal));
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat saldo");
  }
}

function bacaNominal(nilai: unknown) {
  const teks = String(nilai ?? "").trim();
  if (teks === "") return null;
  const negatif = teks.startsWith("-");
  const angka = parseMoneyInput(negatif ? teks.slice(1) : teks);
  return Number.isFinite(angka) ? (negatif ? -angka : angka) : null;
}

// POST { tanggal, aktual: { "1002": "81.000.000", "1101": "..." }, modalAktual?: "..." } → jurnal penyesuaian.
// Tanpa modalAktual semua selisih ke Modal; dengan modalAktual, Modal dikoreksi ke nilai itu dan sisanya ke Laba ditahan.
export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const body = await request.json();
    ensure(tanggalValid(body.tanggal), "Tanggal tidak valid");
    const aktual: Record<string, number> = {};
    for (const [kode, nilai] of Object.entries((body.aktual ?? {}) as Record<string, unknown>)) {
      const angka = bacaNominal(nilai);
      if (angka !== null) aktual[kode] = angka;
    }
    const modalAktual = bacaNominal(body.modalAktual);
    ensure(Object.keys(aktual).length > 0 || modalAktual !== null, "Isi minimal satu saldo aktual");
    const hasil = await simpanPenyesuaian(body.tanggal, aktual, modalAktual);
    await audit({ userId: user.id, action: "saldo.penyesuaian", entity: "journal", entityId: `penyesuaian:${body.tanggal}`, payload: { aktual, modalAktual, jurnal: hasil.baris } });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan penyesuaian saldo");
  }
}
