import { RoleGuard } from "@/components/auth/guard";
import { ClientManagement } from "@/components/clients/client-management";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/ui/state";
import { getClients } from "@/lib/data";

export default async function ClientsPage() {
  try {
    const clients = await getClients();

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "sales", "finance", "project_manager"]}>
          <PageHeader title="Klien" description={<>Data klien yang dipakai buat calon klien, penawaran, proyek, tagihan, dan pembayaran.</>} />
          <ClientManagement clients={clients} />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat data klien" description={error instanceof Error ? error.message : "Ada masalah pas ngambil data klien."} />
      </PageWrapper>
    );
  }
}
