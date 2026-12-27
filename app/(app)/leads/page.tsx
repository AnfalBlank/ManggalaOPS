import { Banknote, Target, TrendingUp, Users } from "lucide-react";

import { ClickableStatCard } from "@/components/cards/clickable-stat-card";
import { CreateLeadDialog } from "@/components/forms/crud-dialogs";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { FilterableLeadsTable } from "@/components/tables/filterable-lists";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { getLeads } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { getClientOptions } from "@/lib/options";
import { BarisKpi } from "@/components/cards/baris-kpi";
import { pesanError } from "@/lib/pesan-error";

export default async function CRMPage({ searchParams }: { searchParams?: Promise<{ q?: string; period?: string; type?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [leads, clients] = await Promise.all([getLeads(), getClientOptions()]);
    const totalLeads = leads.length;
    const wonLeads = leads.filter((lead) => lead.status === "Won").length;
    const openValue = leads
      .filter((lead) => lead.status !== "Won" && lead.status !== "Lost")
      .reduce((acc, curr) => acc + curr.estimatedValue, 0);
    const winRate = Math.round((wonLeads / totalLeads) * 100) || 0;

    return (
      <PageWrapper>
        <PageHeader title="Calon klien" description={<>Pantau calon klien dari kenalan pertama sampai deal.</>} actions={<CreateLeadDialog clients={clients} />} />

        <BarisKpi kolom={4} className="mb-6">
          <ClickableStatCard href="/leads" title="Semua calon klien" value={totalLeads} hint="Lihat semua" icon={<Users className="size-5" />} accentClassName="bg-blue-50 text-blue-600" />
          <ClickableStatCard href="/leads?type=Won" title="Deal" value={wonLeads} hint="Calon klien yang jadi deal" icon={<Target className="size-5" />} accentClassName="bg-emerald-50 text-emerald-600" />
          <ClickableStatCard href="/leads?type=Negotiation" title="Nilai yang masih jalan" value={formatCurrency(openValue)} hint="Belum deal & belum gagal" icon={<Banknote className="size-5" />} accentClassName="bg-sky-50 text-sky-600" />
          <ClickableStatCard href="/leads?type=Won&period=year" title="Tingkat deal" value={`${winRate}%`} hint="Deal dibagi semua calon klien" icon={<TrendingUp className="size-5" />} accentClassName="bg-amber-50 text-amber-600" />
        </BarisKpi>

        <div className="surface p-4 md:p-5">
          {leads.length === 0 ? (
            <EmptyState
              title="Belum ada calon klien"
              description="Tambah calon klien pertama lewat tombol di atas." 
            />
          ) : (
            <FilterableLeadsTable leads={leads} clients={clients} filters={{ initialQuery: params.q, initialPeriod: (params.period as "all" | "30d" | "month" | "year") ?? "all", initialType: params.type ?? "all" }} />
          )}
        </div>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Gagal memuat calon klien"
          description={pesanError(error, "Terjadi kendala saat memuat data calon klien. Periksa koneksi, lalu muat ulang halaman.")}
        />
      </PageWrapper>
    );
  }
}
