export type LeadStatus = "New" | "Follow Up" | "Negotiation" | "Won" | "Lost";
export type ProjectStatus = "In Progress" | "Completed" | "On Hold";
export type QuotationStatus = "Draft" | "Sent" | "Accepted" | "Rejected";
export type InvoiceStatus = "Unpaid" | "Partially Paid" | "Paid" | "Overdue";

export type LeadListItem = {
  id: number;
  code: string;
  clientId: number;
  clientName: string;
  contactPerson: string | null;
  phone: string | null;
  serviceName: string;
  estimatedValue: number;
  status: string;
  createdAt: string | null;
};

export type ProjectListItem = {
  id: number;
  code: string;
  leadId: number | null;
  clientId: number;
  clientName: string;
  name: string;
  value: number;
  status: string;
  progress: number;
  startDate: string | null;
  deadline: string | null;
};

export type QuotationItemRow = {
  id: number;
  description: string;
  qty: number;
  unit: string | null;
  unitPrice: number;
  unitCost: number;
  itemCost: number;
  itemMargin: number;
  itemMarginPercentage: number;
  amount: number;
  imageUrl?: string | null;
};

export type QuotationListItem = {
  id: number;
  code: string;
  kodeLama?: string; // QUO-/INV-/PAY-xxxx (ID baris), gak tampil, cuma buat dicari
  clientId: number;
  clientName: string;
  projectId: number | null;
  projectName: string | null;
  date: string | null;
  validUntil: string | null;
  paymentMethod: string | null;
  attachment: string | null;
  subject: string | null;
  recipientName: string | null;
  recipientCompany: string | null;
  recipientAddress: string | null;
  introduction: string | null;
  terms: string | null;
  closingNote: string | null;
  signatoryName: string | null;
  signatoryTitle: string | null;
  signatoryUserId: number | null;
  subtotal: number;
  tax: number;
  total: number;
  subtotalCost: number;
  totalMargin: number;
  marginPercentage: number;
  status: string;
  items: QuotationItemRow[];
};

export type InvoiceItemRow = {
  id: number;
  description: string;
  qty: number;
  unit: string | null;
  unitPrice: number;
  amount: number;
};

export type InvoiceListItem = {
  id: number;
  code: string;
  kodeLama?: string; // QUO-/INV-/PAY-xxxx (ID baris), gak tampil, cuma buat dicari
  clientId: number;
  clientName: string;
  clientPhone: string | null;
  clientEmail: string | null;
  projectId: number | null;
  projectName: string | null;
  quotationId: number | null;
  quotationCode?: string | null;
  clientPoId?: number | null;
  clientPoNumber?: string | null;
  date: string | null;
  dueDate: string | null;
  paymentMethod: string | null;
  attachment: string | null;
  subject: string | null;
  recipientName: string | null;
  recipientCompany: string | null;
  recipientAddress: string | null;
  introduction: string | null;
  terms: string | null;
  closingNote: string | null;
  signatoryName: string | null;
  signatoryTitle: string | null;
  signatoryUserId: number | null;
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  outstandingAmount: number;
  status: string;
  items: InvoiceItemRow[];
  /** Ringkasan penagihan (janji bayar & termin berikutnya), diisi di halaman Tagihan. */
  penagihan?: import("@/lib/penagihan").RingkasanPenagihan;
};

export type PaymentListItem = {
  id: number;
  code: string;
  kodeLama?: string; // QUO-/INV-/PAY-xxxx (ID baris), gak tampil, cuma buat dicari
  invoiceId: number;
  invoiceCode: string;
  invoiceKodeLama?: string;
  clientId: number;
  clientName: string;
  amount: number;
  paymentMethod: string | null;
  paymentAccountCode?: string | null;
  date: string | null;
  referenceCode: string | null;
  signatoryUserId: number | null;
  signatoryName: string | null;
  signatoryTitle: string | null;
};

export type DashboardSummary = {
  totalLeads: number;
  wonLeads: number;
  totalRevenue: number;
  outstandingInvoices: number;
};
