import { RoleGuard } from "@/components/auth/guard";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { SupplierManagement } from "@/components/suppliers/supplier-management";
import { ErrorState } from "@/components/ui/state";
import { getCurrentUser } from "@/lib/session-auth";
import { getSuppliers } from "@/lib/supplier";
import { pesanError } from "@/lib/pesan-error";

export default async function SuppliersPage({ searchParams }: { searchParams?: Promise<{ q?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [suppliers, user] = await Promise.all([getSuppliers(), getCurrentUser()]);

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "finance", "sales"]}>
          <PageHeader title="Supplier" description={<>Supplier & toko tempat beli barang. Dipakai buat PO ke supplier dan catat belanja. Nama baru yang diketik di PO supplier atau belanja otomatis masuk ke sini.</>} />
          <SupplierManagement key={params.q ?? ""} initialQuery={params.q ?? ""} suppliers={suppliers} bisaHapus={["admin", "finance"].includes(user?.role ?? "")} />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat supplier" description={pesanError(error, "Terjadi kendala saat memuat data supplier. Periksa koneksi, lalu muat ulang halaman.")} />
      </PageWrapper>
    );
  }
}
