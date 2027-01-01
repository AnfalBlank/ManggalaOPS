import Link from "next/link";
import { Plus } from "lucide-react";

import { RoleGuard } from "@/components/auth/guard";
import { BarisKpi } from "@/components/cards/baris-kpi";
import { PageHeader } from "@/components/layout/page-header";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { BarisPoSupplier } from "@/components/po/baris-po-supplier";
import { PoSupplierDialog } from "@/components/po/po-dialogs";
import { CreateExpenseDialog } from "@/components/forms/expense-dialogs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/state";
import { getFinanceOverviewData } from "@/lib/admin-data";
import { getClientPoList } from "@/lib/po";
import { getSupplierPoList } from "@/lib/po-supplier";
import { pesanError } from "@/lib/pesan-error";
import { getCurrentUser } from "@/lib/session-auth";
import { getAppSettings } from "@/lib/settings";
import { getSupplierOptions } from "@/lib/supplier";

const SARINGAN = [
  { kode: "semua", label: "Semua" },
  { kode: "draf", label: "Draf" },
  { kode: "menunggu", label: "Menunggu barang" },
  { kode: "belum-lunas", label: "Belum lunas" },
  { kode: "selesai", label: "Selesai" },
] as const;

const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

export default async function HalamanPoSupplier({ searchParams }: { searchParams?: Promise<{ q?: string; status?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const [list, settings, user, suppliers, poKlienList] = await Promise.all([getSupplierPoList(), getAppSettings(), getCurrentUser(), getSupplierOptions(), getClientPoList()]);
    const role = user?.role ?? "";
    const bisaUbah = ["admin", "finance", "sales"].includes(role);
    const bisaBayar = ["admin", "finance"].includes(role);
    const keuangan = bisaBayar ? await getFinanceOverviewData() : null;
    const bayar = keuangan
      ? { paymentAccounts: keuangan.paymentAccounts, projects: keuangan.projects, poKlien: keuangan.poKlien, poSupplier: keuangan.poSupplier, suppliers: keuangan.suppliers }
      : undefined;
    const poKlien = poKlienList.filter((p) => !p.closedAt).map((p) => ({ id: p.id, poNumber: p.poNumber, clientName: p.clientName }));
    const kop = {
      companyName: settings.companyName,
      companyEmail: settings.companyEmail,
      companyPhone: settings.companyPhone,
      companyAddress: settings.companyAddress,
      defaultSignatoryName: settings.defaultSignatoryName,
      defaultSignatoryTitle: settings.defaultSignatoryTitle,
      signatureImageUrl: settings.signatureImageUrl,
      stampImageUrl: settings.stampImageUrl,
    };

    const aktif = list.filter((s) => s.status !== "Batal" && s.status !== "Draft");
    const ringkas = {
      draf: list.filter((s) => s.status === "Draft").length,
      menunggu: aktif.filter((s) => s.qtyDiterima < s.qtyTotal).length,
      utang: aktif.reduce((n, s) => n + s.sisaBayar, 0),
      belumLunas: aktif.filter((s) => s.statusBayar !== "lunas").length,
      dibayar: aktif.reduce((n, s) => n + s.dibayar, 0),
    };

    const status = SARINGAN.some((s) => s.kode === params.status) ? params.status! : "semua";
    const q = (params.q ?? "").trim().toLowerCase();
    const tampil = list
      .filter((s) =>
        status === "draf"
          ? s.status === "Draft"
          : status === "menunggu"
            ? s.status !== "Draft" && s.status !== "Batal" && s.qtyDiterima < s.qtyTotal
            : status === "belum-lunas"
              ? s.status !== "Draft" && s.status !== "Batal" && s.statusBayar !== "lunas"
              : status === "selesai"
                ? s.status === "Barang diterima" && s.statusBayar === "lunas"
                : true,
      )
      .filter((s) => !q || `${s.code} ${s.supplierName} ${s.poNumber ?? ""} ${s.clientName ?? ""}`.toLowerCase().includes(q));
    const tautan = (kode: string) => `/po-supplier?${new URLSearchParams({ ...(kode !== "semua" ? { status: kode } : {}), ...(params.q ? { q: params.q } : {}) }).toString()}`;

    return (
      <PageWrapper>
        <RoleGuard allow={["admin", "finance", "sales", "project_manager"]}>
          <PageHeader
            title="PO ke supplier"
            description="Pesanan pembelian ke supplier: buat draf, terbitkan, kirim PDF, catat barang datang, dan pantau pembayarannya."
            actions={
              <>
                {/* Satu form untuk pembelian kecil / kebutuhan kantor / entertain tanpa PO supplier. Non-finance: diajukan dulu. */}
                <CreateExpenseDialog
                  ajukan={!bisaBayar}
                  paymentAccounts={bayar?.paymentAccounts}
                  projects={bayar?.projects}
                  poKlien={bayar?.poKlien ?? poKlienList.filter((p) => !p.closedAt).map((p) => ({ id: p.id, poNumber: p.poNumber, clientName: p.clientName, projectId: p.projectId ?? null }))}
                  poSupplier={bayar?.poSupplier}
                  suppliers={bayar?.suppliers ?? suppliers.map((s) => ({ id: s.id, name: s.name }))}
                  tombol={<Button variant="outline" className="gap-2"><Plus className="size-4" /> {bisaBayar ? "Pengeluaran / pembelian" : "Ajukan pembelian"}</Button>}
                />
                {bisaUbah ? (
                  <PoSupplierDialog
                    suppliers={suppliers}
                    poKlien={poKlien}
                    tombol={<Button className="gap-2"><Plus className="size-4" /> Buat PO supplier</Button>}
                  />
                ) : null}
              </>
            }
          />

          <BarisKpi>
            {[
              { label: "Draf belum terbit", nilai: String(ringkas.draf), ket: "perlu dicek & diterbitkan" },
              { label: "Menunggu barang", nilai: String(ringkas.menunggu), ket: "PO terbit, barang belum lengkap" },
              { label: "Belum lunas", nilai: rupiah(ringkas.utang), ket: `${ringkas.belumLunas} PO` },
              { label: "Sudah dibayar", nilai: rupiah(ringkas.dibayar), ket: "dari PO yang terbit" },
            ].map((k) => (
              <div key={k.label} className="surface p-4">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{k.nilai}</p>
                <p className="text-xs text-muted-foreground">{k.ket}</p>
              </div>
            ))}
          </BarisKpi>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <nav aria-label="Saring PO supplier" className="no-scrollbar flex gap-1 overflow-x-auto">
              {SARINGAN.map((s) => (
                <Link
                  key={s.kode}
                  href={tautan(s.kode)}
                  aria-current={status === s.kode ? "page" : undefined}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${status === s.kode ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}
                >
                  {s.label}
                </Link>
              ))}
            </nav>
            <form className="w-full sm:w-72" action="/po-supplier">
              {status !== "semua" ? <input type="hidden" name="status" value={status} /> : null}
              <input
                name="q"
                defaultValue={params.q ?? ""}
                placeholder="Cari nomor PO, supplier, PO klien…"
                aria-label="Cari PO supplier"
                className="h-9 w-full rounded-lg border bg-card px-3 text-sm outline-none focus:border-primary/50 focus:ring-3 focus:ring-primary/10"
              />
            </form>
          </div>

          <Card>
            <CardContent className="p-0">
              {tampil.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {list.length === 0 ? "Belum ada PO ke supplier. Klik \"Buat PO supplier\" untuk membuat draf pertama." : "Tidak ada PO supplier di saringan ini."}
                </p>
              ) : (
                <ul className="divide-y divide-border/50">
                  {tampil.map((s) => (
                    <BarisPoSupplier key={s.id} sup={s} kop={kop} bisaUbah={bisaUbah} bayar={bayar} suppliers={suppliers} poKlien={poKlien} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </RoleGuard>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState title="Gagal memuat PO ke supplier" description={pesanError(error, "Terjadi kendala saat memuat PO supplier. Periksa koneksi, lalu muat ulang halaman.")} />
      </PageWrapper>
    );
  }
}
