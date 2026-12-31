import { eq } from "drizzle-orm";

import { db } from "@/db";
import { users } from "@/db/schema";
import { nullableTrim } from "@/lib/api-helpers";

/**
 * Data penanda tangan untuk disimpan di dokumen. Kalau `signatoryUserId` dikirim, nama & jabatan diambil dari profil
 * user itu (bukan dari isian browser); kalau tidak, pakai nama/jabatan yang diketik (dokumen lama / cadangan).
 */
export async function penandaTanganDari(body: { signatoryUserId?: unknown; signatoryName?: unknown; signatoryTitle?: unknown }) {
  const id = Number(body.signatoryUserId);
  if (Number.isInteger(id) && id > 0) {
    const [u] = await db.select({ name: users.name, jobTitle: users.jobTitle }).from(users).where(eq(users.id, id)).limit(1);
    if (!u) throw new Error("Penanda tangan tidak ditemukan di daftar user");
    return { signatoryUserId: id, signatoryName: u.name, signatoryTitle: u.jobTitle || nullableTrim(body.signatoryTitle, 200) };
  }
  return { signatoryUserId: null, signatoryName: nullableTrim(body.signatoryName, 200), signatoryTitle: nullableTrim(body.signatoryTitle, 200) };
}
