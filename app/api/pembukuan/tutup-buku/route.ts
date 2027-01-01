import { NextRequest, NextResponse } from "next/server";

import { ensure, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { periodeValid } from "@/lib/periode-kunci";
import { bukaPeriode, statusTutupBuku, tutupPeriode } from "@/lib/tutup-buku";

export async function GET(request: NextRequest) {
  try {
    await requireRole(["admin", "finance"]);
    const periode = request.nextUrl.searchParams.get("periode");
    ensure(periodeValid(periode), "Periode tidak valid");
    return NextResponse.json(await statusTutupBuku(periode));
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat status tutup buku");
  }
}

// POST { periode, aksi: "tutup" } (admin/finance) | { periode, aksi: "buka", alasan } (admin saja)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const periode = trimString(body.periode, 7);
    ensure(periodeValid(periode), "Periode tidak valid");
    const aksi = trimString(body.aksi, 10);
    if (aksi === "buka") {
      const { user } = await requireRole(["admin"]);
      const alasan = trimString(body.alasan, 500);
      ensure(alasan.length >= 5, "Tulis alasan membuka kembali buku (minimal 5 huruf)");
      await bukaPeriode(periode);
      await audit({ userId: user.id, action: "tutup_buku.buka", entity: "tutup_buku", entityId: periode, payload: { alasan } });
      return NextResponse.json({ ok: true });
    }
    ensure(aksi === "tutup", "Aksi tidak dikenal");
    const { user } = await requireRole(["admin", "finance"]);
    const ringkasan = await tutupPeriode(periode, user.id);
    await audit({ userId: user.id, action: "tutup_buku.tutup", entity: "tutup_buku", entityId: periode, payload: ringkasan });
    return NextResponse.json({ ok: true, ringkasan });
  } catch (error) {
    return toErrorResponse(error, "Gagal memproses tutup buku");
  }
}
