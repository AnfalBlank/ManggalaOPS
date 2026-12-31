import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/session-auth";

// Gambar TTD seorang user (dipakai PDF tagihan). Hanya untuk yang sudah login.
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new NextResponse("Bad Request", { status: 400 });

  const [baris] = await db.select({ ttd: users.signatureImage }).from(users).where(eq(users.id, id)).limit(1);
  const cocok = baris?.ttd?.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!cocok) return new NextResponse("Not Found", { status: 404 });

  return new NextResponse(Buffer.from(cocok[2], "base64"), {
    headers: { "Content-Type": cocok[1], "Cache-Control": "private, no-store" },
  });
}
