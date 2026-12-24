import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { notifications } from "@/db/schema";
import type { AppRole } from "@/lib/auth";

export async function createNotification(input: { title: string; message?: string; type?: string; targetRole?: AppRole | null }) {
  await db.insert(notifications).values({
    title: input.title,
    message: input.message ?? null,
    type: input.type ?? "info",
    targetRole: input.targetRole ?? null,
    isRead: false,
    createdAt: new Date(),
  });
}

// Admin lihat semua notifikasi; jabatan lain cuma yang ditujukan ke jabatannya + yang umum.
function filterJabatan(role: AppRole) {
  return role === "admin" ? undefined : or(eq(notifications.targetRole, role), isNull(notifications.targetRole));
}

export async function getNotificationsForRole(role: AppRole, limit = 20) {
  return db.select().from(notifications).where(filterJabatan(role)).orderBy(desc(notifications.id)).limit(limit);
}

export async function markAllNotificationsRead(role: AppRole) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.isRead, false), filterJabatan(role)));
}

export async function markNotificationRead(role: AppRole, id: number) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(inArray(notifications.id, [id]), filterJabatan(role)));
}