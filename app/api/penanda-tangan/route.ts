import { asc, isNotNull, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/session-auth";

// Daftar orang yang bisa dipilih sebagai penanda tangan dokumen: semua user, dengan jabatan & ada/tidaknya TTD.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const data = await db
    .select({ id: users.id, name: users.name, jobTitle: users.jobTitle, role: users.role, adaTtd: sql<number>`${isNotNull(users.signatureImage)}` })
    .from(users)
    .orderBy(asc(users.name));

  return NextResponse.json(data.map((u) => ({ ...u, adaTtd: Boolean(u.adaTtd) })));
}
