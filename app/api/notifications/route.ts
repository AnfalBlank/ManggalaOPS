import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse } from "@/lib/api-helpers";
import { getCurrentRole } from "@/lib/auth";
import { getNotificationsForRole, markAllNotificationsRead, markNotificationRead } from "@/lib/notifications";

export async function GET() {
  try {
    const role = await getCurrentRole();
    if (!role) return NextResponse.json({ error: "Belum login" }, { status: 401 });
    const data = await getNotificationsForRole(role);
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error, "Gagal mengambil notifikasi");
  }
}

export async function POST(request: NextRequest) {
  try {
    const role = await getCurrentRole();
    if (!role) return NextResponse.json({ error: "Belum login" }, { status: 401 });
    const body = await request.json();

    if (body.action === "mark-all-read") {
      await markAllNotificationsRead(role);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "mark-read") {
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Notifikasi tidak valid" }, { status: 400 });
      await markNotificationRead(role, id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
  } catch (error) {
    return toErrorResponse(error, "Gagal ubah notifikasi");
  }
}
