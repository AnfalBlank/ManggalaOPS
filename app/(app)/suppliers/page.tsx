import { RoleGuard } from "@/components/auth/guard";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { SupplierManagement } from "@/components/suppliers/supplier-management";
import { ErrorState } from "@/components/ui/state";
import { getCurrentUser } from "@/lib/session-auth";
import { getSuppliers } from "@/lib/supplier";

export default async function SuppliersPage() {
  try {
    const [suppliers, user] = await Promise.all([getSuppliers(), getCurrentUser()]);

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "finance", "sales"]}>
          <PageHeader title="Supplier" description={<>Supplier & toko tempat beli barang. Dipakai buat PO ke supplier dan catat belanja. Nama baru yang diketik di PO supplier atau belanja otomatis masuk ke sini.</>} />
          <SupplierManagement suppliers={suppliers} bisaHapus={["admin", "finance"].includes(user?.role ?? "")} />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat supplier" description={error instanceof Error ? error.message : "Ada masalah pas ngambil data supplier."} />
      </PageWrapper>
    );
  }
}
