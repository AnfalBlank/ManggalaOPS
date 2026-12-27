import { and, asc, eq, gt, gte, inArray, lte } from "drizzle-orm";

import { db } from "@/db";
import { appKv, clients, invoiceItems, invoices } from "@/db/schema";
import { ensure } from "@/lib/api-helpers";
import { kunciTanggal } from "@/lib/masa-berlaku";
import { nomorDokumen } from "@/lib/nomor-dokumen";

// Ekspor Faktur Pajak Keluaran ke format XML impor Coretax DJP (TaxInvoiceBulk, template converter v1.5).
// Aturan yang dipakai:
// - Kode transaksi 04 (DPP Nilai Lain 11/12, PMK 131/2024) untuk penyerahan dalam negeri ke pembeli bukan pemungut.
// - DPP Nilai Lain = DPP × 11/12, tarif 12%, PPN = DPP Nilai Lain × 12% (efektif 11% dari harga jual).
// - DPP, DPP Nilai Lain, dan PPN dibulatkan ke rupiah penuh (PER-11/PJ/2025 ps. 129); desimal ditolak saat impor.
// - NPWP 15 digit diubah ke 16 digit dengan awalan "0"; NITKU = NPWP16 + "000000" (kantor pusat).
// - Kode barang/jasa umum "000000"; satuan memakai kode UM.xxxx.
// Hasil impor tetap perlu dicek di Coretax (menu Impor Data → status upload) sebelum faktur diterbitkan.

const KV_NPWP = "company_npwp";
const KV_NITKU = "company_nitku";

export type IdentitasPajak = { npwp: string | null; nitku: string | null };

export async function getIdentitasPajak(): Promise<IdentitasPajak> {
  const rows = await db.select().from(appKv).where(inArray(appKv.key, [KV_NPWP, KV_NITKU]));
  const ambil = (k: string) => rows.find((r) => r.key === k)?.value ?? null;
  return { npwp: ambil(KV_NPWP), nitku: ambil(KV_NITKU) };
}

/** NPWP 15/16 digit (boleh bertitik/strip) → 16 digit, atau null kalau tidak valid. */
export function npwp16(mentah: string | null | undefined): string | null {
  const d = String(mentah ?? "").replace(/\D/g, "");
  if (d.length === 16) return d;
  if (d.length === 15) return `0${d}`;
  return null;
}

export async function simpanIdentitasPajak(npwpMentah: string, nitkuMentah: string | null) {
  const npwp = npwp16(npwpMentah);
  ensure(npwp, "NPWP perusahaan harus 15 atau 16 digit");
  const nitkuDigit = String(nitkuMentah ?? "").replace(/\D/g, "");
  ensure(!nitkuDigit || nitkuDigit.length === 22, "NITKU harus 22 digit (NPWP 16 digit + 6 digit kode tempat usaha)");
  const nitku = nitkuDigit || `${npwp}000000`;
  const now = new Date();
  for (const [key, value] of [
    [KV_NPWP, npwp],
    [KV_NITKU, nitku],
  ] as const) {
    await db.insert(appKv).values({ key, value, updatedAt: now }).onConflictDoUpdate({ target: appKv.key, set: { value, updatedAt: now } });
  }
  return { npwp, nitku };
}

// Satuan di tagihan → kode satuan Coretax.
const SATUAN: [RegExp, string][] = [
  [/^(unit|unt)$/, "UM.0018"],
  [/^(pcs|pc|buah|bh|piece|biji)$/, "UM.0021"],
  [/^set$/, "UM.0019"],
  [/^(lembar|lbr|sheet)$/, "UM.0020"],
  [/^(box|boks|kotak)$/, "UM.0022"],
  [/^(dus|karton|carton|ctn)$/, "UM.0037"],
  [/^(lusin|dozen|dz)$/, "UM.0017"],
  [/^(kg|kilogram)$/, "UM.0003"],
  [/^(gr|gram)$/, "UM.0004"],
  [/^(ton|metrik ton)$/, "UM.0001"],
  [/^(liter|ltr|l)$/, "UM.0007"],
  [/^(m|meter|mtr)$/, "UM.0013"],
  [/^(m2|meter persegi)$/, "UM.0012"],
  [/^(m3|meter kubik|kubik)$/, "UM.0034"],
  [/^(cm|sentimeter)$/, "UM.0015"],
  [/^(roll|rol)$/, "UM.0039"],
  [/^drum$/, "UM.0036"],
  [/^kwh$/, "UM.0038"],
  [/^(jam|hour)$/, "UM.0027"],
  [/^(hari|day)$/, "UM.0026"],
  [/^(minggu|week)$/, "UM.0025"],
  [/^(bulan|bln|month)$/, "UM.0024"],
  [/^(tahun|thn|year)$/, "UM.0023"],
  [/^(kegiatan|activity|job|pekerjaan)$/, "UM.0030"],
  [/^(laporan|report)$/, "UM.0031"],
];
// Satuan yang menandakan jasa (Opt "B"); selain itu dianggap barang (Opt "A").
const SATUAN_JASA = new Set(["UM.0023", "UM.0024", "UM.0025", "UM.0026", "UM.0027", "UM.0028", "UM.0030", "UM.0031"]);
const KATA_JASA = /\b(jasa|instalasi|pemasangan|service|servis|perbaikan|maintenance|pemeliharaan|konsultan|konsultasi|pelatihan|training|sewa|survey|survei)\b/i;

export function kodeSatuan(unit: string | null | undefined) {
  const u = String(unit ?? "").trim().toLowerCase();
  return SATUAN.find(([re]) => re.test(u))?.[1] ?? "UM.0033"; // Lainnya
}

const xml = (v: string | number | null | undefined) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // karakter kontrol tidak boleh ada di XML
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

const bulat = (n: number) => Math.round(n); // pembulatan rupiah: < 0,5 ke bawah, ≥ 0,5 ke atas
const angka = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

export type BarisFaktur = {
  invoiceId: number;
  nomor: string;
  tanggal: string;
  klien: string;
  npwpPembeli: string | null;
  dpp: number;
  dppNilaiLain: number;
  ppn: number;
  ppnTagihan: number;
  masalah: string[];
};

export type HasilCoretax = {
  identitas: IdentitasPajak;
  faktur: BarisFaktur[];
  siap: number;
  total: { dpp: number; dppNilaiLain: number; ppn: number };
  xml: string | null;
};

const WIB = (kunci: string, akhir = false) => new Date(`${kunci}T${akhir ? "23:59:59.999" : "00:00:00"}+07:00`);

export async function siapkanCoretax(mulai: string, sampai: string): Promise<HasilCoretax> {
  ensure(/^\d{4}-\d{2}-\d{2}$/.test(mulai) && /^\d{4}-\d{2}-\d{2}$/.test(sampai), "Periode tidak valid");
  ensure(mulai <= sampai, "Tanggal awal harus sebelum tanggal akhir");

  const [identitas, daftar] = await Promise.all([
    getIdentitasPajak(),
    db
      .select({
        id: invoices.id,
        nomor: invoices.nomor,
        date: invoices.date,
        subtotal: invoices.subtotal,
        tax: invoices.tax,
        clientName: clients.name,
        npwp: clients.npwp,
        address: clients.address,
        email: clients.email,
      })
      .from(invoices)
      .innerJoin(clients, eq(clients.id, invoices.clientId))
      .where(and(gte(invoices.date, WIB(mulai)), lte(invoices.date, WIB(sampai, true)), gt(invoices.tax, 0)))
      .orderBy(asc(invoices.date), asc(invoices.id)),
  ]);

  const itemRows = daftar.length
    ? await db.select().from(invoiceItems).where(inArray(invoiceItems.invoiceId, daftar.map((d) => d.id))).orderBy(asc(invoiceItems.id))
    : [];

  const npwpPenjual = npwp16(identitas.npwp);
  const nitkuPenjual = identitas.nitku && /^\d{22}$/.test(identitas.nitku) ? identitas.nitku : npwpPenjual ? `${npwpPenjual}000000` : null;

  const faktur: BarisFaktur[] = [];
  const blokXml: string[] = [];

  for (const inv of daftar) {
    const nomor = nomorDokumen("INV", inv.id, inv.nomor, inv.date);
    const items = itemRows.filter((i) => i.invoiceId === inv.id);
    const npwpPembeli = npwp16(inv.npwp);
    const masalah: string[] = [];
    if (!npwpPembeli) masalah.push(inv.npwp ? "NPWP klien bukan 15/16 digit" : "NPWP klien belum diisi");
    if (!inv.address?.trim()) masalah.push("Alamat klien belum diisi");
    if (items.length === 0) masalah.push("Tagihan tidak punya rincian barang/jasa");

    const subtotalItem = items.reduce((s, i) => s + Number(i.amount ?? 0), 0);
    // Kalau jumlah rincian beda dengan DPP tagihan (mis. ada potongan), nilai per baris disesuaikan proporsional.
    const faktor = subtotalItem > 0 && Math.abs(subtotalItem - Number(inv.subtotal ?? 0)) > 1 ? Number(inv.subtotal ?? 0) / subtotalItem : 1;

    let dpp = 0;
    let dppLain = 0;
    let ppn = 0;
    const barisXml = items.map((it) => {
      const taxBase = bulat(Number(it.amount ?? 0) * faktor);
      const otherTaxBase = bulat((taxBase * 11) / 12);
      const vat = bulat(otherTaxBase * 0.12);
      dpp += taxBase;
      dppLain += otherTaxBase;
      ppn += vat;
      const satuan = kodeSatuan(it.unit);
      const opt = SATUAN_JASA.has(satuan) || KATA_JASA.test(it.description) ? "B" : "A";
      const qty = Number(it.qty ?? 0) || 1;
      const harga = Math.round(((Number(it.unitPrice ?? 0) * faktor) + Number.EPSILON) * 100) / 100;
      const diskon = Math.max(0, bulat(harga * qty - taxBase));
      return [
        "        <GoodService>",
        `          <Opt>${opt}</Opt>`,
        "          <Code>000000</Code>",
        `          <Name>${xml(it.description.replace(/\s+/g, " ").trim().slice(0, 500))}</Name>`,
        `          <Unit>${satuan}</Unit>`,
        `          <Price>${angka(harga)}</Price>`,
        `          <Qty>${qty}</Qty>`,
        `          <TotalDiscount>${diskon}</TotalDiscount>`,
        `          <TaxBase>${taxBase}</TaxBase>`,
        `          <OtherTaxBase>${otherTaxBase}</OtherTaxBase>`,
        "          <VATRate>12</VATRate>",
        `          <VAT>${vat}</VAT>`,
        "          <STLGRate>0</STLGRate>",
        "          <STLG>0</STLG>",
        "        </GoodService>",
      ].join("\n");
    });

    const tanggal = kunciTanggal(new Date(inv.date));
    faktur.push({ invoiceId: inv.id, nomor, tanggal, klien: inv.clientName, npwpPembeli, dpp, dppNilaiLain: dppLain, ppn, ppnTagihan: Number(inv.tax ?? 0), masalah });

    if (masalah.length === 0) {
      blokXml.push(
        [
          "    <TaxInvoice>",
          `      <TaxInvoiceDate>${tanggal}</TaxInvoiceDate>`,
          "      <TaxInvoiceOpt>Normal</TaxInvoiceOpt>",
          "      <TrxCode>04</TrxCode>",
          "      <AddInfo/>",
          "      <CustomDoc/>",
          "      <CustomDocMonthYear/>",
          `      <RefDesc>${xml(nomor)}</RefDesc>`,
          "      <FacilityStamp/>",
          `      <SellerIDTKU>${nitkuPenjual ?? ""}</SellerIDTKU>`,
          `      <BuyerTin>${npwpPembeli}</BuyerTin>`,
          "      <BuyerDocument>TIN</BuyerDocument>",
          "      <BuyerCountry>IDN</BuyerCountry>",
          "      <BuyerDocumentNumber/>",
          `      <BuyerName>${xml(inv.clientName)}</BuyerName>`,
          `      <BuyerAdress>${xml(inv.address?.replace(/\s+/g, " ").trim())}</BuyerAdress>`,
          inv.email?.trim() ? `      <BuyerEmail>${xml(inv.email.trim())}</BuyerEmail>` : "      <BuyerEmail/>",
          `      <BuyerIDTKU>${npwpPembeli}000000</BuyerIDTKU>`,
          "      <ListOfGoodService>",
          ...barisXml,
          "      </ListOfGoodService>",
          "    </TaxInvoice>",
        ].join("\n"),
      );
    }
  }

  const siapList = faktur.filter((f) => f.masalah.length === 0);
  const total = siapList.reduce((t, f) => ({ dpp: t.dpp + f.dpp, dppNilaiLain: t.dppNilaiLain + f.dppNilaiLain, ppn: t.ppn + f.ppn }), { dpp: 0, dppNilaiLain: 0, ppn: 0 });

  const isiXml =
    npwpPenjual && blokXml.length > 0
      ? [
          '<?xml version="1.0" encoding="utf-8"?>',
          '<TaxInvoiceBulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="TaxInvoice.xsd">',
          `  <TIN>${npwpPenjual}</TIN>`,
          "  <ListOfTaxInvoice>",
          ...blokXml,
          "  </ListOfTaxInvoice>",
          "</TaxInvoiceBulk>",
          "",
        ].join("\n")
      : null;

  return { identitas, faktur, siap: siapList.length, total, xml: isiXml };
}
