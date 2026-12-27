import { NextRequest, NextResponse } from "next/server";

import { nullableTrim, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { siapkanCoretax, simpanIdentitasPajak } from "@/lib/coretax";

// GET ?mulai=YYYY-MM-DD&sampai=YYYY-MM-DD           → pratinjau (JSON)
// GET ?mulai=…&sampai=…&unduh=1                     → file XML impor Coretax
export async function GET(req: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const sp = req.nextUrl.searchParams;
    const mulai = sp.get("mulai") ?? "";
    const sampai = sp.get("sampai") ?? "";
    const hasil = await siapkanCoretax(mulai, sampai);

    if (sp.get("unduh") === "1") {
      if (!hasil.xml) {
        return NextResponse.json({ error: hasil.identitas.npwp ? "Tidak ada faktur yang siap diekspor di periode ini" : "Isi NPWP perusahaan dulu" }, { status: 400 });
      }
      await audit({ userId: user.id, action: "pajak.ekspor-coretax", entity: "invoice", payload: { mulai, sampai, jumlah: hasil.siap } });
      return new NextResponse(hasil.xml, {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="efaktur-coretax-${mulai}_${sampai}.xml"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const { xml: _xml, ...pratinjau } = hasil;
    void _xml;
    return NextResponse.json(pratinjau, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyiapkan ekspor e-Faktur");
  }
}

// PUT { npwp, nitku? } → simpan identitas pajak perusahaan.
export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance"]);
    const body = await req.json().catch(() => ({}));
    const hasil = await simpanIdentitasPajak(trimString(body.npwp, 30), nullableTrim(body.nitku, 30));
    await audit({ userId: user.id, action: "pajak.identitas", entity: "settings", payload: hasil });
    return NextResponse.json(hasil);
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan NPWP perusahaan");
  }
}
