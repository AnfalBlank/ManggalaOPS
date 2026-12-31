import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { eq, getTableColumns } from "drizzle-orm";

import { db } from "@/db";
import { sessions, users } from "@/db/schema";
export type AppRole = "admin" | "finance" | "sales" | "project_manager";

const SESSION_COOKIE = "manggala_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 8;

export async function loginWithPassword(rawEmail: string, password: string) {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !password) {
    throw new Error("Email dan password wajib diisi");
  }

  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  // Always run bcrypt to avoid leaking user existence via timing.
  const dummyHash = "$2a$10$abcdefghijklmnopqrstuv0123456789012345678901234567890";
  const valid = await bcrypt.compare(password, user?.passwordHash || dummyHash);

  if (!user || !valid) {
    throw new Error("Email atau password salah");
  }

  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.insert(sessions).values({
    id: sessionId,
    userId: user.id,
    createdAt: new Date(),
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return user;
}

export async function logoutSession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (sessionId) {
    try {
      await db.delete(sessions).where(eq(sessions.id, sessionId));
    } catch {
      // session may already be removed; ignore
    }
  }

  cookieStore.delete(SESSION_COOKIE);
}

// Dibungkus cache(): layout, halaman, dan komponen dalam satu kali buka halaman cukup sekali tanya database.
// Sesi + user diambil dalam satu query (join), bukan dua query berurutan.
// Kolom user tanpa gambar TTD (data URL bisa puluhan KB) supaya tiap request tetap ringan.
const { signatureImage: _ttd, ...kolomUserRingan } = getTableColumns(users);
void _ttd;

export const getCurrentUser = cache(async () => {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;

  const [baris] = await db
    .select({ user: kolomUserRingan, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!baris || (baris.expiresAt && new Date(baris.expiresAt) < new Date())) {
    try { cookieStore.delete(SESSION_COOKIE); } catch { /* di Server Component cookie tidak bisa dihapus; proxy yang urus */ }
    return null;
  }

  return baris.user;
});

export function validatePasswordStrength(password: string) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password minimal ${MIN_PASSWORD_LENGTH} karakter`);
  }
}

export const PASSWORD_MIN_LENGTH = MIN_PASSWORD_LENGTH;
