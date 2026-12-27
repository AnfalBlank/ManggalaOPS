import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";

import { PageWrapper } from "@/components/layout/page-wrapper";
import { DownloadDeliveryOrderButton } from "@/components/pdf/download-delivery-order-button";
import { AksiPo, LihatPoSupplier } from "@/components/po/po-aksi";
import { PoSupplierDialog, SuratJalanDialog, TagihanDariPoDialog } from "@/components/po/po-dialogs";
import { CatatBelanjaDialog, LihatNota } from "@/components/forms/expense-dialogs";
import { DeretTahap, LabelPosisi } from "@/components/po/tahap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineStatusSelect } from "@/components/ui/inline-status-select";
import { getPaymentAccounts } from "@/lib/admin-data";
import { getInvoices } from "@/lib/data";
import { labelKategori } from "@/lib/expense-categories";
import { labaSatuPo } from "@/lib/laba-rugi";
import { getBelanjaPo, getDataLaba } from "@/lib/laba-rugi-data";
import { formatCurrency } from "@/lib/format";
import { getClientPoDetail } from "@/lib/po";
import { getCurrentUser } from "@/lib/session-auth";
import { getAppSettings } from "@/lib/settings";
import { getSupplierOptions } from "@/lib/supplier";
import { labelStatus } from "@/lib/label-status";
import { canAccessPath } from "@/lib/role-access";
import type { AppRole } from "@/lib/auth";

const tgl = (iso: string | null) => (iso ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "-");
const baris1 = (t: string) => t.split("\n")[0];

function Bagian({ judul, keterangan, aksi, children }: { judul: string; keterangan?: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="border-border/60">
      <CardHeader className="flex flex-col gap-3 border-b border-border/50 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">{judul}</CardTitle>
          {keterangan ? <p className="mt-0.5 text-sm text-muted-foreground">{keterangan}</p> : null}
        </div>
        {aksi}
      </CardHeader>
      <CardContent className="p-0">{children}</CardContent>
    </Card>
  );
}

function Kosong({ teks }: { teks: string }) {
  return <p className="p-4 text-sm text-muted-foreground">{teks}</p>;
}

export default async function DetailPo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const poId = Number(id);
  if (!Number.isInteger(poId) || poId <= 0) notFound();
  const [detail, settings, semuaTagihan, user, daftarSupplier] = await Promise.all([getClientPoDetail(poId), getAppSettings(), getInvoices(), getCurrentUser(), getSupplierOptions()]);
  if (!detail) notFound();
  const { po, items, suratJalan, poSupplier, penerima, tagihanDefault } = detail;
  const tagihan = semuaTagihan.filter((t) => t.clientPoId === poId);
  const role = user?.role ?? "";
  const lihatLaba = ["admin", "finance"].includes(role);
  const [dataLaba, belanja, akunBayar] = lihatLaba ? await Promise.all([getDataLaba(), getBelanjaPo(poId), getPaymentAccounts()]) : [null, [], []];
  const laba = dataLaba ? labaSatuPo(dataLaba, poId) : null;
  const namaProyek = dataLaba && po.projectId ? (dataLaba.proyek.find((p) => p.id === po.projectId)?.name ?? null) : null;
  const kodeSupplier = new Map(poSupplier.map((s) => [s.id, `${s.code} · ${s.supplierName}`]));
  const bisaUang = ["admin", "finance", "sales"].includes(role);
  const bisaKirim = ["admin", "sales", "project_manager"].includes(role);
  const lihatTagihan = ["admin", "finance"].includes(role);
  const kop = {
    companyName: settings.companyName,
    companyEmail: settings.companyEmail,
    companyPhone: settings.companyPhone,
    companyAddress: settings.companyAddress,
    defaultSignatoryName: settings.defaultSignatoryName,
    defaultSignatoryTitle: settings.defaultSignatoryTitle,
  };
  const sisaTagih = Math.max((po.value || 0) - po.ditagih, 0);
  const terbuka = !po.closedAt;

  return (
    <PageWrapper>
      <Link href="/po" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
        <ArrowLeft className="size-4" /> Semua PO
      </Link>

      <Card className="border-border/60">
        <CardContent className="grid gap-4 p-4 md:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">{po.clientName}</p>
              <h1 className="page-title break-words">PO {po.poNumber}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Tanggal PO {tgl(po.poDate)} · dari{" "}
                {canAccessPath(role as AppRole, "/quotations") ? (
                  <Link href={`/quotations?q=${encodeURIComponent(po.quotationCode)}`} className="font-medium text-primary underline">
                    {po.quotationCode}
                  </Link>
                ) : (
                  <span className="font-medium">{po.quotationCode}</span>
                )}
                {po.quotationSubject ? ` · ${po.quotationSubject}` : ""}
              </p>
              <p className="mt-1 text-sm">
                <span className="rounded-full border bg-slate-50 px-2 py-0.5 text-xs font-medium">{po.jenis === "barang" ? "Pengadaan barang" : "Proyek / jasa"}</span>
                {po.projectId && canAccessPath(role as AppRole, "/projects") ? (
                  <Link href="/projects" className="ml-2 text-xs font-medium text-primary underline">
                    {namaProyek ?? "Lihat proyek"}
                  </Link>
                ) : null}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-2xl font-bold tabular-nums">{formatCurrency(po.value)}</p>
              <div className="mt-1">
                <LabelPosisi posisi={po.posisi} selesai={po.selesai} />
              </div>
            </div>
          </div>
          <DeretTahap tahap={po.tahap} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            {po.fileUrl ? (
              <a href={po.fileUrl.replace(/^\/uploads\//, "/api/uploads/")} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary underline">
                <FileText className="size-4" /> Lihat file PO dari klien
              </a>
            ) : (
              <span className="text-sm text-muted-foreground">File PO dari klien belum diunggah.</span>
            )}
            {bisaUang ? <AksiPo id={po.id} ditutup={!terbuka} bisaDihapus={role === "admin" && suratJalan.length === 0 && tagihan.length === 0 && poSupplier.length === 0} /> : null}
          </div>
          {po.notes ? <p className="rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-line">{po.notes}</p> : null}
        </CardContent>
      </Card>

      <Bagian
        judul="Barang di PO"
        keterangan={`${po.qtyDikirim} dari ${po.qtyTotal} terkirim · ${items.filter((i) => i.dibeli >= i.qty).length} dari ${items.length} barang sudah dibeli`}
      >
        {items.length === 0 ? (
          <Kosong teks="Penawaran ini tidak punya daftar barang." />
        ) : (
          <ul className="divide-y divide-border/50">
            {items.map((i) => {
              const sisa = Math.max(i.qty - i.dikirim, 0);
              const belumBeli = Math.max(i.qty - i.dibeli, 0);
              return (
                <li key={i.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 line-clamp-2 whitespace-pre-line">{i.description}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {i.qty} {i.unit} × {formatCurrency(i.unitPrice)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 text-sm">
                    <p className={sisa === 0 ? "font-medium text-emerald-700" : "font-medium text-slate-900"}>{sisa === 0 ? "Terkirim semua" : `Sisa kirim ${sisa}`}</p>
                    <p className={belumBeli === 0 ? "text-xs text-emerald-700" : "text-xs text-amber-700"}>{belumBeli === 0 ? "Sudah dibeli semua" : `Belum dibeli ${belumBeli}`}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Bagian>

      <Bagian
        judul="PO ke supplier"
        keterangan="Terbitkan PO ke supplier sebelum beli barang. Supplier baru otomatis masuk daftar supplier."
        aksi={bisaUang && terbuka && items.length > 0 ? <PoSupplierDialog poId={po.id} items={items} suppliers={daftarSupplier} /> : null}
      >
        {poSupplier.length === 0 ? (
          <Kosong teks="Belum ada PO ke supplier. Kalau barangnya dibeli langsung di toko (tanpa PO), catat lewat &quot;Catat belanja&quot; saja. Jasa / stok sendiri: lewati." />
        ) : (
          <ul className="divide-y divide-border/50">
            {poSupplier.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{s.supplierName}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.code} · {tgl(s.date)} · {s.items.length} barang · {formatCurrency(s.total)}
                    {s.expectedDate ? ` · paling lambat ${tgl(s.expectedDate)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <InlineStatusSelect currentStatus={s.status} options={["Draft", "Dikirim ke supplier", "Barang diterima", "Batal"]} endpoint={`/api/po-supplier/${s.id}`} disabled={!bisaUang} />
                  <LihatPoSupplier sup={s} kop={kop} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Bagian>

      <Bagian
        judul="Surat jalan"
        keterangan="Tiap pengiriman barang buat PO ini. Kirim sebagian boleh."
        aksi={bisaKirim && terbuka && items.length > 0 ? <SuratJalanDialog poId={po.id} items={items} penerima={penerima} /> : null}
      >
        {suratJalan.length === 0 ? (
          <Kosong teks="Belum ada surat jalan." />
        ) : (
          <ul className="divide-y divide-border/50">
            {suratJalan.map((d) => (
              <li key={d.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">
                    {d.code} · {tgl(d.date)}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {d.items.map((i) => `${i.qty} ${i.unit ?? ""} ${baris1(i.description)}`).join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <InlineStatusSelect currentStatus={d.status} options={["Draft", "In Transit", "Delivered", "Cancelled"]} endpoint={`/api/delivery-orders/${d.id}/status`} disabled={!bisaKirim} />
                  <DownloadDeliveryOrderButton
                    payload={{
                      id: d.code,
                      client: d.clientName,
                      project: d.projectName,
                      date: d.date ? new Date(d.date) : new Date(),
                      invoiceCode: d.invoiceCode,
                      poNumber: po.poNumber,
                      vehicleNumber: d.vehicleNumber,
                      driverName: d.driverName,
                      shippingMethod: d.shippingMethod,
                      recipientName: d.recipientName,
                      recipientCompany: d.recipientCompany,
                      recipientAddress: d.recipientAddress,
                      recipientPhone: d.recipientPhone,
                      subject: d.subject,
                      introduction: d.introduction,
                      notes: d.notes,
                      closingNote: d.closingNote,
                      signatoryName: d.signatoryName ?? settings.defaultSignatoryName ?? null,
                      signatoryTitle: d.signatoryTitle ?? settings.defaultSignatoryTitle ?? null,
                      companyName: settings.companyName,
                      companyEmail: settings.companyEmail,
                      companyPhone: settings.companyPhone,
                      companyAddress: settings.companyAddress,
                      items: d.items.map((i) => ({ description: i.description, qty: i.qty, unit: i.unit, serialNumber: i.serialNumber, notes: i.notes })),
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Bagian>

      {lihatTagihan ? (
      <Bagian
        judul="Tagihan"
        keterangan={`Ditagih ${formatCurrency(po.ditagih)} dari ${formatCurrency(po.value)} · dibayar ${formatCurrency(po.dibayar)}`}
        aksi={
          terbuka && items.length > 0 ? (
            <TagihanDariPoDialog
              po={{ id: po.id, clientId: po.clientId, projectId: po.projectId, quotationId: po.quotationId, poNumber: po.poNumber }}
              items={items}
              penerima={penerima}
              sisaTagih={sisaTagih}
              bawaan={{
                subject: tagihanDefault.subject,
                paymentMethod: tagihanDefault.paymentMethod,
                taxPercent: tagihanDefault.taxPercent,
                dueDays: settings.invoiceDueDays ?? 14,
                signatoryName: settings.defaultSignatoryName,
                signatoryTitle: settings.defaultSignatoryTitle,
              }}
            />
          ) : null
        }
      >
        {tagihan.length === 0 ? (
          <Kosong teks="Belum ada tagihan buat PO ini." />
        ) : (
          <ul className="divide-y divide-border/50">
            {tagihan.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">
                    {t.code} · {tgl(t.date)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Jatuh tempo {tgl(t.dueDate)} · dibayar {formatCurrency(t.amountPaid)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-semibold whitespace-nowrap">{formatCurrency(t.total)}</p>
                  <p className="text-xs text-muted-foreground">{labelStatus(t.status)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-border/50 p-4">
          <Link href="/invoices" className="text-sm font-medium text-primary underline">
            Lihat PDF tagihan & catat pembayaran di menu Tagihan
          </Link>
        </div>
      </Bagian>
      ) : null}

      {lihatLaba && laba ? (
        <Bagian
          judul="Belanja & untung"
          keterangan="Biaya yang dikeluarin buat PO ini, dan untung kotornya."
          aksi={
            <CatatBelanjaDialog
              po={{ id: po.id, poNumber: po.poNumber, clientName: po.clientName, projectId: po.projectId, projectName: namaProyek }}
              poSupplier={poSupplier.filter((s) => s.status !== "Batal").map((s) => ({ id: s.id, code: s.code, clientPoId: s.clientPoId, supplierName: s.supplierName }))}
              paymentAccounts={akunBayar}
              suppliers={daftarSupplier}
              barangPo={items.map((i) => ({ id: i.id, description: i.description, qty: i.qty, unit: i.unit, dibeli: i.dibeli }))}
            />
          }
        >
          <div className="grid grid-cols-2 gap-px border-b border-border/50 bg-border/50 lg:grid-cols-5">
            {[
              { label: "Nilai PO", nilai: formatCurrency(laba.nilaiPo), ket: "termasuk PPN" },
              { label: "Tagihan terbit", nilai: formatCurrency(laba.tagihanTotal), ket: `${tagihan.length} tagihan` },
              { label: "Uang masuk", nilai: formatCurrency(laba.uangMasuk), ket: "dari klien" },
              { label: "Belanja", nilai: formatCurrency(laba.belanjaTotal), ket: `${laba.jumlahBelanja} catatan` },
            ].map((k) => (
              <div key={k.label} className="bg-white p-4">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{k.nilai}</p>
                <p className="text-xs text-muted-foreground">{k.ket}</p>
              </div>
            ))}
            <div className="col-span-2 bg-white p-4 lg:col-span-1">
              <p className="text-xs text-muted-foreground">Untung kotor</p>
              <p className={`mt-1 text-lg font-semibold tabular-nums ${laba.untung < 0 ? "text-rose-700" : "text-emerald-700"}`}>{formatCurrency(laba.untung)}</p>
              <p className="text-xs text-muted-foreground">margin {laba.margin === null ? "-" : `${laba.margin.toLocaleString("id-ID")}%`}</p>
            </div>
          </div>
          <p className="border-b border-border/50 px-4 py-3 text-xs text-muted-foreground">
            {laba.pakaiTagihan
              ? `Dihitung tanpa PPN: tagihan terbit ${formatCurrency(laba.pendapatan)} − belanja ${formatCurrency(laba.belanja)}.`
              : `Belum ada tagihan, jadi pakai perkiraan nilai PO tanpa PPN ${formatCurrency(laba.dasar)} − belanja ${formatCurrency(laba.belanja)}.`}{" "}
            Uang masuk tidak ditambahkan lagi, karena itu pelunasan tagihan yang sama.
          </p>
          {belanja.length === 0 ? (
            <Kosong teks="Belum ada belanja buat PO ini." />
          ) : (
            <ul className="divide-y divide-border/50">
              {belanja.map((b) => (
                <li key={b.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 break-words">{b.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {b.code} · {tgl(b.date)} · {labelKategori(b.category)}
                      {b.supplierPoId ? ` · ${kodeSupplier.get(b.supplierPoId) ?? ""}` : b.supplierName ? ` · beli di ${b.supplierName}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <p className="font-semibold whitespace-nowrap tabular-nums">{formatCurrency(b.amount)}</p>
                    {b.receiptUrl ? <LihatNota url={b.receiptUrl} kode={b.code} /> : <span className="text-xs text-muted-foreground">tanpa nota</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Bagian>
      ) : null}
    </PageWrapper>
  );
}
