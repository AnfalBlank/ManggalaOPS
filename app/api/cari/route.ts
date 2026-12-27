import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse } from "@/lib/api-helpers";
import { requireRole } from "@/lib/auth";
import { cariSemua } from "@/lib/pencarian";

export async function GET(req: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "finance", "sales", "project_manager"]);
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const hasil = await cariSemua(q, user.role as Parameters<typeof cariSemua>[1]);
    return NextResponse.json({ q, hasil }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toErrorResponse(error, "Pencarian gagal");
  }
}
