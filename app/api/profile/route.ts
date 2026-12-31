import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { ensure, toErrorResponse, trimString } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, validatePasswordStrength } from "@/lib/session-auth";
import { rapikanTtd } from "@/lib/ttd-user";

async function bacaTtd(userId: number) {
  const [baris] = await db.select({ ttd: users.signatureImage }).from(users).where(eq(users.id, userId)).limit(1);
  return baris?.ttd ?? null;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  return NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl ?? "",
    jobTitle: user.jobTitle ?? "",
    signatureImage: await bacaTtd(user.id),
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  try {
    const body = await request.json();
    const name = trimString(body.name ?? user.name, 200);
    const email = trimString(body.email ?? user.email, 200).toLowerCase();
    ensure(name.length > 0, "Nama wajib diisi");
    ensure(email.length > 0, "Email wajib diisi");

    const updateData: { name: string; email: string; avatarUrl: string | null; jobTitle: string | null; signatureImage?: string | null; passwordHash?: string } = {
      name,
      email,
      avatarUrl: trimString(body.avatarUrl ?? user.avatarUrl ?? "", 500) || null,
      jobTitle: trimString(body.jobTitle ?? user.jobTitle ?? "", 120) || null,
    };

    const ttd = rapikanTtd(body.signatureImage);
    if (ttd !== undefined) updateData.signatureImage = ttd;

    if (body.password) {
      validatePasswordStrength(String(body.password));
      updateData.passwordHash = await bcrypt.hash(String(body.password), 10);
    }

    await db.update(users).set(updateData).where(eq(users.id, user.id));
    await audit({ userId: user.id, action: "profile.update", entity: "user", entityId: user.id, payload: ttd !== undefined ? { ttd: ttd ? "diganti" : "dihapus" } : undefined });

    // Jangan kirim hash password ke browser.
    return NextResponse.json({ ok: true, user: { id: user.id, name, email, role: user.role, avatarUrl: updateData.avatarUrl, jobTitle: updateData.jobTitle } });
  } catch (error) {
    return toErrorResponse(error, "Gagal menyimpan profil");
  }
}
