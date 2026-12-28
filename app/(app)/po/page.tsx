import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { opsiKlien } from "@/lib/filter-klien";
import { FilterKlienPo } from "@/components/po/filter-klien-po";
import { CatatPoDialog } from "@/components/po/po-dialogs";
import { DeretTahap, LabelPosisi } from "@/components/po/tahap";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/state";
import { getProjects, getQuotations } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { getClientPoList } from "@/lib/po";
import { pesanError } from "@/lib/pesan-error";

const tgl = (iso: string | null) => (iso ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "-");

export default async function DaftarPo({ searchParams }: { searchParams: Promise<{ lihat?: string; klien?: string }> }) {
  try {
    const { lihat, klien } = await searchParams;
    const semua = lihat === "semua";
    const [list, quotations, proyek] = await Promise.all([getClientPoList(), getQuotations(), getProjects()]);
    const sudahPo = new Set(list.map((p) => p.quotationId));
    const bisaDicatat = quotations
      .filter((q) => !sudahPo.has(q.id) && q.status !== "Rejected")
      .map((q) => ({ id: q.id, code: q.code, clientId: q.clientId, clientName: q.clientName, projectId: q.projectId, subject: q.subject, total: q.total ?? 0, status: q.status }));
    const pilihanKlien = opsiKlien(list);
    const klienAktif = klien && pilihanKlien.some((o) => o.value === klien) ? klien : "all";
    const listKlien = klienAktif === "all" ? list : list.filter((p) => String(p.clientId) === klienAktif);
    const tampil = semua ? listKlien : listKlien.filter((p) => !p.selesai);
    const jumlahJalan = listKlien.filter((p) => !p.selesai).length;
    const qsKlien = klienAktif === "all" ? "" : `klien=${encodeURIComponent(klienAktif)}`;

    return (
      <PageWrapper>
        <PageHeader
          title="PO klien"
          description="PO atau kontrak dari klien, dan sampai mana tiap PO sudah jalan."
          actions={<CatatPoDialog penawaran={bisaDicatat} proyek={proyek.map((p) => ({ id: p.id, name: p.name, clientId: p.clientId }))} />}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Tampilkan PO" className="inline-flex w-fit rounded-lg border bg-card p-0.5 text-sm shadow-[0_1px_2px_rgb(16_26_51/0.04)]">
            <Link href={qsKlien ? `/po?${qsKlien}` : "/po"} aria-current={!semua ? "page" : undefined} className={`rounded-md px-3 py-1.5 font-medium transition-colors ${!semua ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              Belum selesai ({jumlahJalan})
            </Link>
            <Link href={`/po?lihat=semua${qsKlien ? `&${qsKlien}` : ""}`} aria-current={semua ? "page" : undefined} className={`rounded-md px-3 py-1.5 font-medium transition-colors ${semua ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              Semua ({listKlien.length})
            </Link>
          </nav>
          <FilterKlienPo pilihan={pilihanKlien} nilai={klienAktif} />
        </div>

        {tampil.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground">
              {list.length === 0 ? "Belum ada PO klien. Klik \"Catat PO klien\" begitu klien mengirim PO atau kontrak." : listKlien.length === 0 ? "Klien ini belum punya PO." : "Semua PO sudah selesai."}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {tampil.map((p) => (
              <Link key={p.id} href={`/po/${p.id}`} className="block">
                <Card className="transition-[box-shadow,border-color] hover:shadow-[0_4px_16px_-4px_rgb(29_78_216/0.18)] hover:ring-primary/40">
                  <CardContent className="p-4 grid gap-3">
                    <div className="grid gap-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 flex-1 truncate font-semibold text-foreground">{p.clientName}</p>
                        <p className="shrink-0 font-semibold whitespace-nowrap tabular-nums">{formatCurrency(p.value)}</p>
                      </div>
                      <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <p className="min-w-0 text-sm text-muted-foreground">
                          PO {p.poNumber} · {tgl(p.poDate)} · dari {p.quotationCode} · {p.jenis === "barang" ? "Pengadaan barang" : "Proyek / jasa"}
                        </p>
                        <div className="shrink-0">
                          <LabelPosisi posisi={p.posisi} selesai={p.selesai} />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-3">
                      <DeretTahap tahap={p.tahap} ringkas />
                      <div className="flex items-center gap-2 text-muted-foreground shrink-0">
                        {p.fileUrl ? <FileText className="size-4" aria-label="Ada file PO" /> : null}
                        <ChevronRight className="size-5" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat PO" description={pesanError(error, "Terjadi error.")} />
      </PageWrapper>
    );
  }
}
