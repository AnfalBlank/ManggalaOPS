import { ProjectDialog } from "@/components/forms/project-quotation-dialogs";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectsOverview } from "@/components/projects/projects-overview";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { getProjects } from "@/lib/data";
import { getClientOptions } from "@/lib/options";
import { pesanError } from "@/lib/pesan-error";

export default async function ProjectsPage({ searchParams }: { searchParams?: Promise<{ q?: string; period?: string; type?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [projects, clients] = await Promise.all([getProjects(), getClientOptions()]);

    return (
      <PageWrapper>
        <PageHeader title="Proyek" description={<>Pantau proyek yang sedang berjalan, target selesai, dan nilai kontraknya.</>} actions={<ProjectDialog clients={clients} />} />

        {projects.length === 0 ? (
          <div className="surface p-4 md:p-5">
            <EmptyState title="Belum ada proyek" description="Proyek muncul di sini setelah penawaran diterima atau Anda buat proyek baru." />
          </div>
        ) : (
          <ProjectsOverview projects={projects} clients={clients} filters={{ initialQuery: params.q, initialPeriod: (params.period as "all" | "30d" | "month" | "year") ?? "all", initialType: params.type ?? "all" }} />
        )}
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat proyek" description={pesanError(error, "Data proyek gagal dibaca. Coba muat ulang halaman.")} />
      </PageWrapper>
    );
  }
}
