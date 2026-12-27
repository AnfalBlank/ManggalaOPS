
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { NotificationsHistory } from "@/components/notifications/notifications-history";
import { ErrorState } from "@/components/ui/state";
import { getCurrentRole } from "@/lib/auth";
import { getNotificationsForRole } from "@/lib/notifications";
import { pesanError } from "@/lib/pesan-error";

export default async function NotificationsPage() {
  try {
    const role = await getCurrentRole();
    if (!role) {
      return (
        <PageWrapper>
          <ErrorState title="Belum login" description="Silakan masuk dulu." />
        </PageWrapper>
      );
    }

    const items = await getNotificationsForRole(role, 200);

    return (
      <PageWrapper>
        <PageHeader title="Notifikasi" description={<>Riwayat notifikasi sistem (200 terbaru).</>} />
        <NotificationsHistory items={items.map((item) => ({
          id: item.id,
          title: item.title,
          message: item.message,
          type: item.type,
          isRead: !!item.isRead,
          createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
        }))} />
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat notifikasi" description={pesanError(error, "Terjadi kendala saat memuat notifikasi. Periksa koneksi, lalu muat ulang halaman.")} />
      </PageWrapper>
    );
  }
}
