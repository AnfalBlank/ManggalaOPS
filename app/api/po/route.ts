import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { clientPoItems, clientPos, deliveryOrders, invoices, projects, quotationItems, quotations } from "@/db/schema";
import { ensure, ensurePositiveInt, nullableTrim, toErrorResponse, trimString, ValidationError } from "@/lib/api-helpers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { acceptQuotationAndCreateProject } from "@/lib/business";
import { parseMoneyInput } from "@/lib/money";
import { createNotification } from "@/lib/notifications";
import { getClientPoList } from "@/lib/po";
import { cekNomorPoKlien } from "@/lib/cegah-dobel";
import { cariNomor } from "@/lib/nomor-dokumen";

export async function GET() {
  try {
    await requireRole(["admin", "finance", "sales", "project_manager"]);
    return NextResponse.json(await getClientPoList());
  } catch (error) {
    return toErrorResponse(error, "Gagal memuat PO");
  }
}

const JENIS = ["barang", "proyek_baru", "proyek_ada"] as const;
type JenisPo = (typeof JENIS)[number];

// Catat PO / kontrak klien untuk satu penawaran (1 penawaran = 1 PO). Penawaran jadi Accepted. Proyek cuma dibikin
// kalau dipilih "proyek baru"; "pengadaan barang" gak pakai proyek (pendapatan masuk akun non-proyek), dan
// "proyek yang udah ada" nyambung ke proyek klien yang sama. Tagihan TIDAK dibuat otomatis: dibuat dari halaman PO.
export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole(["admin", "sales", "finance"]);
    const body = await request.json();
    const quotationId = ensurePositiveInt(body.quotationId, "Penawaran");
    const poNumber = trimString(body.poNumber, 100);
    ensure(poNumber, "Nomor PO / kontrak klien wajib diisi");
    const poDate = body.poDate ? new Date(body.poDate) : null;
    ensure(poDate && !Number.isNaN(poDate.getTime()), "Tanggal PO wajib diisi");

    const quotation = await db.query.quotations.findFirst({ where: eq(quotations.id, quotationId) });
    ensure(quotation, "Penawaran tidak ditemukan");
    const ada = await db.query.clientPos.findFirst({ where: eq(clientPos.quotationId, quotationId) });
    ensure(!ada, `Penawaran ini sudah punya PO (${ada?.poNumber})`);
    await cekNomorPoKlien(db, quotation.clientId, poNumber);

    const jenis = String(body.jenis ?? "") as JenisPo;
    ensure(JENIS.includes(jenis), "Pilih jenis PO: pengadaan barang, proyek baru, atau proyek yang sudah ada");
    let projectId: number | null = null;
    if (jenis === "proyek_baru") {
      projectId = (await acceptQuotationAndCreateProject(quotationId)).projectId;
    } else if (jenis === "proyek_ada") {
      const pid = ensurePositiveInt(body.projectId, "Proyek");
      const proyek = await db.query.projects.findFirst({ where: eq(projects.id, pid) });
      ensure(proyek, "Proyek tidak ditemukan");
      ensure(proyek.clientId === quotation.clientId, "Proyek itu bukan milik klien penawaran ini");
      projectId = pid;
      await db.update(quotations).set({ status: "Accepted", projectId: quotation.projectId ?? pid }).where(eq(quotations.id, quotationId));
    } else {
      await db.update(quotations).set({ status: "Accepted" }).where(eq(quotations.id, quotationId));
    }
    const value = body.value !== undefined && body.value !== "" ? parseMoneyInput(body.value) : (quotation.total ?? 0);
    const items = await db.select().from(quotationItems).where(eq(quotationItems.quotationId, quotationId));

    const poId = await db.transaction(async (tx) => {
      const [po] = await tx
        .insert(clientPos)
        .values({
          quotationId,
          clientId: quotation.clientId,
          projectId,
          jenis: jenis === "barang" ? "barang" : "proyek",
          poNumber,
          poDate,
          value,
          fileUrl: nullableTrim(body.fileUrl, 500),
          notes: nullableTrim(body.notes, 2000),
          createdBy: user.id,
          createdAt: new Date(),
        })
        .returning({ id: clientPos.id });
      await cekNomorPoKlien(tx, quotation.clientId, poNumber, po.id);
      // Cek ulang di dalam transaksi: dua klik "Simpan PO" barengan gak boleh bikin 2 PO buat 1 penawaran.
      const poPenawaran = await tx.select({ id: clientPos.id, poNumber: clientPos.poNumber }).from(clientPos).where(eq(clientPos.quotationId, quotationId));
      const lain = poPenawaran.find((p) => p.id !== po.id);
      if (lain) throw new ValidationError(`Penawaran ini sudah punya PO (${lain.poNumber})`);
      if (items.length) {
        await tx.insert(clientPoItems).values(
          items.map((i) => ({ clientPoId: po.id, description: i.description, qty: i.qty, unit: i.unit ?? "Unit", unitPrice: i.unitPrice, unitCost: i.unitCost ?? 0, amount: i.amount })),
        );
      }
      // Tagihan & surat jalan lama dari penawaran yang sama disambungkan ke PO ini.
      await tx.update(invoices).set({ clientPoId: po.id }).where(and(eq(invoices.quotationId, quotationId), isNull(invoices.clientPoId)));
      await tx.update(deliveryOrders).set({ clientPoId: po.id }).where(and(eq(deliveryOrders.quotationId, quotationId), isNull(deliveryOrders.clientPoId)));
      return po.id;
    });

    await createNotification({ title: "PO klien masuk", message: `PO ${poNumber} dicatat untuk penawaran ${await cariNomor("SP", quotationId)}.`, type: "success", targetRole: "finance" });
    await audit({ userId: user.id, action: "client_po.create", entity: "client_po", entityId: poId, payload: { quotationId, poNumber, value, jenis, projectId } });
    return NextResponse.json({ ok: true, id: poId });
  } catch (error) {
    return toErrorResponse(error, "Gagal mencatat PO");
  }
}
