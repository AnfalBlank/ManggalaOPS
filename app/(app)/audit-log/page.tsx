import { desc, eq } from "drizzle-orm";

import { RoleGuard } from "@/components/auth/guard";
import { AuditLogTable } from "@/components/audit/audit-log-table";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/ui/state";
import { db } from "@/db";
import { auditLog, users } from "@/db/schema";
import { pesanError } from "@/lib/pesan-error";

export default async function AuditLogPage() {
  try {
    const rows = await db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        entity: auditLog.entity,
        entityId: auditLog.entityId,
        payload: auditLog.payload,
        ip: auditLog.ip,
        createdAt: auditLog.createdAt,
        userId: auditLog.userId,
        userName: users.name,
        userEmail: users.email,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.userId, users.id))
      .orderBy(desc(auditLog.id))
      .limit(500);

    return (
      <PageWrapper>
        <RoleGuard allow={["admin"]}>
          <PageHeader title="Log aktivitas" description={<>Siapa buat, ubah, atau hapus data, plus riwayat login (500 catatan terbaru).</>} />
          <AuditLogTable
            rows={rows.map((row) => ({
              id: row.id,
              action: row.action,
              entity: row.entity,
              entityId: row.entityId,
              payload: row.payload,
              ip: row.ip,
              createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
              userId: row.userId,
              userName: row.userName,
              userEmail: row.userEmail,
            }))}
          />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Gagal memuat log aktivitas"
          description={pesanError(error, "Terjadi kendala saat memuat log aktivitas. Periksa koneksi, lalu muat ulang halaman.")}
        />
      </PageWrapper>
    );
  }
}
