import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  clientPos,
  clients,
  invoiceItems,
  invoices,
  leads,
  payments,
  projects,
  expenses,
  quotationItems,
  quotations,
} from "@/db/schema";
import { toIsoString } from "@/lib/db-utils";
import { formatDocumentNumber } from "@/lib/format";
import { kodeId, nomorDokumen } from "@/lib/nomor-dokumen";
import type {
  DashboardSummary,
  InvoiceListItem,
  LeadListItem,
  PaymentListItem,
  ProjectListItem,
  QuotationListItem,
} from "@/lib/types";

export async function getClients() {
  const rows = await db.select().from(clients).orderBy(desc(clients.id));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    contactPerson: row.contactPerson,
    additionalPic: row.additionalPic,
    phone: row.phone,
    email: row.email,
    npwp: row.npwp,
    address: row.address,
    notes: row.notes,
  }));
}

export async function getLeads(): Promise<LeadListItem[]> {
  const rows = await db
    .select({
      id: leads.id,
      clientId: leads.clientId,
      clientName: clients.name,
      contactPerson: clients.contactPerson,
      phone: clients.phone,
      serviceName: leads.serviceName,
      estimatedValue: leads.estimatedValue,
      status: leads.status,
      createdAt: leads.createdAt,
    })
    .from(leads)
    .innerJoin(clients, eq(leads.clientId, clients.id))
    .orderBy(desc(leads.id));

  return rows.map((row) => ({
    id: row.id,
    code: formatDocumentNumber("LD", row.id),
    clientId: row.clientId,
    clientName: row.clientName,
    contactPerson: row.contactPerson,
    phone: row.phone,
    serviceName: row.serviceName,
    estimatedValue: row.estimatedValue ?? 0,
    status: row.status ?? "New",
    createdAt: toIsoString(row.createdAt),
  }));
}

export async function getProjects(): Promise<ProjectListItem[]> {
  const rows = await db
    .select({
      id: projects.id,
      leadId: projects.leadId,
      clientId: projects.clientId,
      clientName: clients.name,
      name: projects.name,
      value: projects.value,
      status: projects.status,
      progress: projects.progress,
      startDate: projects.startDate,
      deadline: projects.deadline,
    })
    .from(projects)
    .innerJoin(clients, eq(projects.clientId, clients.id))
    .orderBy(desc(projects.id));

  return rows.map((row) => ({
    id: row.id,
    code: formatDocumentNumber("PRJ", row.id),
    leadId: row.leadId,
    clientId: row.clientId,
    clientName: row.clientName,
    name: row.name,
    value: row.value ?? 0,
    status: row.status ?? "In Progress",
    progress: row.progress ?? 0,
    startDate: toIsoString(row.startDate),
    deadline: toIsoString(row.deadline),
  }));
}

export async function getQuotations(): Promise<QuotationListItem[]> {
  const rows = await db
    .select({
      id: quotations.id,
      nomor: quotations.nomor,
      clientId: quotations.clientId,
      clientName: clients.name,
      projectId: quotations.projectId,
      projectName: projects.name,
      date: quotations.date,
      validUntil: quotations.validUntil,
      paymentMethod: quotations.paymentMethod,
      attachment: quotations.attachment,
      subject: quotations.subject,
      recipientName: quotations.recipientName,
      recipientCompany: quotations.recipientCompany,
      recipientAddress: quotations.recipientAddress,
      introduction: quotations.introduction,
      terms: quotations.terms,
      closingNote: quotations.closingNote,
      signatoryName: quotations.signatoryName,
      signatoryTitle: quotations.signatoryTitle,
      signatoryUserId: quotations.signatoryUserId,
      subtotal: quotations.subtotal,
      tax: quotations.tax,
      total: quotations.total,
      subtotalCost: quotations.subtotalCost,
      totalMargin: quotations.totalMargin,
      marginPercentage: quotations.marginPercentage,
      status: quotations.status,
    })
    .from(quotations)
    .innerJoin(clients, eq(quotations.clientId, clients.id))
    .leftJoin(projects, eq(quotations.projectId, projects.id))
    .orderBy(desc(quotations.id));

  const itemRows = await db
    .select({
      id: quotationItems.id,
      quotationId: quotationItems.quotationId,
      description: quotationItems.description,
      qty: quotationItems.qty,
      unit: quotationItems.unit,
      unitPrice: quotationItems.unitPrice,
      unitCost: quotationItems.unitCost,
      amount: quotationItems.amount,
      imageUrl: quotationItems.imageUrl,
    })
    .from(quotationItems);

  return rows.map((row) => ({
    id: row.id,
    code: nomorDokumen("SP", row.id, row.nomor, row.date),
    kodeLama: kodeId("SP", row.id),
    clientId: row.clientId,
    clientName: row.clientName,
    projectId: row.projectId,
    projectName: row.projectName,
    date: toIsoString(row.date),
    validUntil: toIsoString(row.validUntil),
    paymentMethod: row.paymentMethod,
    attachment: row.attachment,
    subject: row.subject,
    recipientName: row.recipientName,
    recipientCompany: row.recipientCompany,
    recipientAddress: row.recipientAddress,
    introduction: row.introduction,
    terms: row.terms,
    closingNote: row.closingNote,
    signatoryName: row.signatoryName,
    signatoryTitle: row.signatoryTitle,
    signatoryUserId: row.signatoryUserId ?? null,
    subtotal: row.subtotal ?? 0,
    tax: row.tax ?? 0,
    total: row.total ?? 0,
    subtotalCost: row.subtotalCost ?? 0,
    totalMargin: row.totalMargin ?? 0,
    marginPercentage: row.marginPercentage ?? 0,
    status: row.status ?? "Draft",
    items: itemRows
      .filter((item) => item.quotationId === row.id)
      .map((item) => {
        const itemCost = (item.unitCost ?? 0) * item.qty;
        const itemMargin = item.amount - itemCost;
        const itemMarginPercentage = item.amount > 0 ? (itemMargin / item.amount) * 100 : 0;
        return {
          id: item.id,
          description: item.description,
          qty: item.qty,
          unit: item.unit,
          unitPrice: item.unitPrice,
          unitCost: item.unitCost ?? 0,
          itemCost,
          itemMargin,
          itemMarginPercentage,
          amount: item.amount,
          imageUrl: item.imageUrl,
        };
      }),
  }));
}

export async function getInvoices(): Promise<InvoiceListItem[]> {
  const paymentTotals = db
    .select({
      invoiceId: payments.invoiceId,
      amountPaid: sql<number>`coalesce(sum(${payments.amount}), 0)`.as("amountPaid"),
    })
    .from(payments)
    .groupBy(payments.invoiceId)
    .as("payment_totals");

  const rows = await db
    .select({
      id: invoices.id,
      nomor: invoices.nomor,
      clientId: invoices.clientId,
      clientName: clients.name,
      clientPhone: clients.phone,
      clientEmail: clients.email,
      projectId: invoices.projectId,
      projectName: projects.name,
      quotationId: invoices.quotationId,
      quotationNomor: quotations.nomor,
      quotationDate: quotations.date,
      clientPoId: invoices.clientPoId,
      clientPoNumber: clientPos.poNumber,
      date: invoices.date,
      dueDate: invoices.dueDate,
      paymentMethod: invoices.paymentMethod,
      attachment: invoices.attachment,
      subject: invoices.subject,
      recipientName: invoices.recipientName,
      recipientCompany: invoices.recipientCompany,
      recipientAddress: invoices.recipientAddress,
      introduction: invoices.introduction,
      terms: invoices.terms,
      closingNote: invoices.closingNote,
      signatoryName: invoices.signatoryName,
      signatoryTitle: invoices.signatoryTitle,
      signatoryUserId: invoices.signatoryUserId,
      subtotal: invoices.subtotal,
      tax: invoices.tax,
      total: invoices.total,
      amountPaid: paymentTotals.amountPaid,
    })
    .from(invoices)
    .innerJoin(clients, eq(invoices.clientId, clients.id))
    .leftJoin(projects, eq(invoices.projectId, projects.id))
    .leftJoin(paymentTotals, eq(invoices.id, paymentTotals.invoiceId))
    .leftJoin(clientPos, eq(invoices.clientPoId, clientPos.id))
    .leftJoin(quotations, eq(invoices.quotationId, quotations.id))
    .orderBy(desc(invoices.id));

  const itemRows = await db
    .select({
      id: invoiceItems.id,
      invoiceId: invoiceItems.invoiceId,
      description: invoiceItems.description,
      qty: invoiceItems.qty,
      unit: invoiceItems.unit,
      unitPrice: invoiceItems.unitPrice,
      amount: invoiceItems.amount,
    })
    .from(invoiceItems);

  return rows.map((row) => {
    const total = row.total ?? 0;
    const amountPaid = row.amountPaid ?? 0;
    // Total lama ada yang punya pecahan sen (mis. 14.700.000,24) sementara bayarnya bulat:
    // sisa di bawah Rp 1 dianggap lunas.
    const sisaMentah = total - amountPaid;
    const outstandingAmount = sisaMentah < 1 ? 0 : sisaMentah;
    const now = new Date();
    const dueDate = row.dueDate ? new Date(row.dueDate) : null;

    let status = "Unpaid";
    if (outstandingAmount === 0 && total > 0) status = "Paid";
    else if (amountPaid > 0) status = "Partially Paid";
    else if (dueDate && dueDate < now) status = "Overdue";

    return {
      id: row.id,
      code: nomorDokumen("INV", row.id, row.nomor, row.date),
      kodeLama: kodeId("INV", row.id),
      clientId: row.clientId,
      clientName: row.clientName,
      clientPhone: row.clientPhone,
      clientEmail: row.clientEmail,
      projectId: row.projectId,
      projectName: row.projectName,
      quotationId: row.quotationId,
      quotationCode: row.quotationId ? nomorDokumen("SP", row.quotationId, row.quotationNomor, row.quotationDate) : null,
      clientPoId: row.clientPoId ?? null,
      clientPoNumber: row.clientPoNumber ?? null,
      date: toIsoString(row.date),
      dueDate: toIsoString(row.dueDate),
      paymentMethod: row.paymentMethod,
      attachment: row.attachment,
      subject: row.subject,
      recipientName: row.recipientName,
      recipientCompany: row.recipientCompany,
      recipientAddress: row.recipientAddress,
      introduction: row.introduction,
      terms: row.terms,
      closingNote: row.closingNote,
      signatoryName: row.signatoryName,
      signatoryTitle: row.signatoryTitle,
      signatoryUserId: row.signatoryUserId ?? null,
      subtotal: row.subtotal ?? 0,
      tax: row.tax ?? 0,
      total,
      amountPaid,
      outstandingAmount,
      status,
      items: itemRows
        .filter((item) => item.invoiceId === row.id)
        .map((item) => ({
          id: item.id,
          description: item.description,
          qty: item.qty,
          unit: item.unit,
          unitPrice: item.unitPrice,
          amount: item.amount,
        })),
    };
  });
}

export async function getExpenses() {
  const rows = await db.select().from(expenses).orderBy(desc(expenses.id));

  return rows.map((row) => ({
    id: row.id,
    date: toIsoString(row.date),
    category: row.category,
    description: row.description,
    amount: row.amount,
    taxMode: row.taxMode,
    taxPercent: row.taxPercent ?? 0,
    taxAmount: row.taxAmount ?? 0,
    baseAmount: row.baseAmount ?? row.amount,
    status: row.status,
    projectId: row.projectId,
    paymentAccountCode: row.paymentAccountCode,
  }));
}

export async function getPayments(): Promise<PaymentListItem[]> {
  const rows = await db
    .select({
      id: payments.id,
      nomor: payments.nomor,
      invoiceNomor: invoices.nomor,
      invoiceDate: invoices.date,
      invoiceId: payments.invoiceId,
      clientId: payments.clientId,
      clientName: clients.name,
      amount: payments.amount,
      paymentMethod: payments.paymentMethod,
      paymentAccountCode: payments.paymentAccountCode,
      date: payments.date,
      referenceCode: payments.referenceCode,
      signatoryUserId: payments.signatoryUserId,
      signatoryName: payments.signatoryName,
      signatoryTitle: payments.signatoryTitle,
    })
    .from(payments)
    .innerJoin(clients, eq(payments.clientId, clients.id))
    .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
    .orderBy(desc(payments.id));

  return rows.map((row) => ({
    id: row.id,
    code: nomorDokumen("KW", row.id, row.nomor, row.date),
    kodeLama: kodeId("KW", row.id),
    invoiceId: row.invoiceId,
    invoiceCode: nomorDokumen("INV", row.invoiceId, row.invoiceNomor, row.invoiceDate),
    invoiceKodeLama: kodeId("INV", row.invoiceId),
    clientId: row.clientId,
    clientName: row.clientName,
    amount: row.amount,
    paymentMethod: row.paymentMethod,
    paymentAccountCode: row.paymentAccountCode,
    date: toIsoString(row.date),
    referenceCode: row.referenceCode,
    signatoryUserId: row.signatoryUserId ?? null,
    signatoryName: row.signatoryName ?? null,
    signatoryTitle: row.signatoryTitle ?? null,
  }));
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [leadRows, invoiceRows, accountRows] = await Promise.all([
    db.select({ status: leads.status }).from(leads),
    getInvoices(),
    db
      .select({
        totalRevenue: sql<number>`coalesce(sum(${invoices.total}), 0)`,
      })
      .from(invoices),
  ]);

  const totalLeads = leadRows.length;
  const wonLeads = leadRows.filter((lead) => lead.status === "Won").length;
  const outstandingInvoices = invoiceRows.reduce((sum, invoice) => sum + invoice.outstandingAmount, 0);
  const totalRevenue = accountRows[0]?.totalRevenue ?? 0;

  return {
    totalLeads,
    wonLeads,
    totalRevenue,
    outstandingInvoices,
  };
}
