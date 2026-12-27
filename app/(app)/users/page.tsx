import { RoleGuard } from "@/components/auth/guard";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { UserManagement } from "@/components/users/user-management";
import { getUsersData } from "@/lib/admin-data";
import { pesanError } from "@/lib/pesan-error";

export default async function UsersPage() {
  try {
    const users = await getUsersData();

    return (
      <PageWrapper>
        <RoleGuard allow={["admin"]}>
          <PageHeader title="Pengguna" description={<>Atur akun tim, jabatan, dan ganti password.</>} />
          {users.length === 0 ? (
            <div className="space-y-4">
              <EmptyState title="Belum ada pengguna" description="Tambah akun tim pertama dari halaman ini." />
              <UserManagement users={users} />
            </div>
          ) : (
            <UserManagement users={users} />
          )}
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat pengguna" description={pesanError(error, "Terjadi kendala saat memuat data pengguna. Periksa koneksi, lalu muat ulang halaman.")} />
      </PageWrapper>
    );
  }
}
