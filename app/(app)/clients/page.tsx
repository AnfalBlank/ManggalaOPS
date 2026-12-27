import { RoleGuard } from "@/components/auth/guard";
import { ClientManagement } from "@/components/clients/client-management";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/ui/state";
import { getClients } from "@/lib/data";
import { pesanError } from "@/lib/pesan-error";

export default async function ClientsPage({ searchParams }: { searchParams?: Promise<{ q?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const clients = await getClients();

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "sales", "finance", "project_manager"]}>
          <PageHeader title="Klien" description={<>Data klien yang dipakai buat calon klien, penawaran, proyek, tagihan, dan pembayaran.</>} />
          <ClientManagement key={params.q ?? ""} clients={clients} initialQuery={params.q ?? ""} />
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat data klien" description={pesanError(error, "Terjadi kendala saat memuat data klien. Periksa koneksi, lalu muat ulang halaman.")} />
      </PageWrapper>
    );
  }
}
