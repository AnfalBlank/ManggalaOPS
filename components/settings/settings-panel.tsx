"use client";

import { useState } from "react";
import { BookOpenCheck, Building2, FileText, PenLine } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ProgressCard } from "@/components/ui/progress-card";
import { useUnggah } from "@/lib/unggah";

type SettingsData = {
  companyName: string;
  companyEmail: string | null;
  companyPhone: string | null;
  companyAddress: string | null;
  defaultTaxPercent: number;
  quotationValidityDays: number;
  invoiceDueDays: number;
  defaultPaymentMethod: string;
  defaultSignatoryName: string;
  defaultSignatoryTitle: string;
  defaultCashAccountCode: string;
  defaultBankMandiriAccountCode: string;
  defaultBankBcaAccountCode: string;
  defaultReceivableAccountCode: string;
  defaultFixedAssetAccountCode: string;
  defaultLiabilityAccountCode: string;
  defaultEquityAccountCode: string;
  defaultProjectRevenueAccountCode: string;
  defaultNonProjectRevenueAccountCode: string;
  defaultOperationalExpenseAccountCode: string;
  defaultProjectExpenseAccountCode: string;
  financeApprovalRequired: boolean;
  allowUserSelfReset: boolean;
  signatureImageUrl: string | null;
  stampImageUrl: string | null;
  quotationSignatoryName: string;
  quotationSignatoryTitle: string;
  quotationSignatureImageUrl: string | null;
};

type GambarKey = "signatureImageUrl" | "stampImageUrl" | "quotationSignatureImageUrl";

// Satu kolom upload gambar (ttd/stempel): pratinjau, pilih file, hapus.
function KolomGambar({ label, nilai, onUbah }: { label: string; nilai: string | null; onUbah: (url: string | null) => void }) {
  const { keadaan, mulai, batal, tutup, sibuk: mengunggah } = useUnggah();
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="flex flex-wrap items-center gap-3">
        {nilai ? (
          <img src={nilai.replace(/^\/uploads\//, "/api/uploads/")} alt={label} className="h-14 max-w-40 rounded border bg-white object-contain p-1" />
        ) : <span className="text-xs italic text-muted-foreground">Belum ada gambar</span>}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="text-xs"
          disabled={mengunggah}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            const url = await mulai(file);
            if (url) {
              onUbah(url);
              toast.success("Gambar terunggah. Tekan Simpan setelan agar kepakai.");
            }
          }}
        />
        {nilai ? <Button type="button" variant="outline" size="sm" onClick={() => onUbah(null)}>Hapus gambar</Button> : null}
      </div>
      <ProgressCard keadaan={keadaan} onBatal={batal} onTutup={tutup} />
    </div>
  );
}

const accountOptions = [
  { code: "1001", name: "Kas", type: "Asset" },
  { code: "1002", name: "Bank Mandiri", type: "Asset" },
  { code: "1003", name: "Bank BCA", type: "Asset" },
  { code: "1101", name: "Piutang Usaha", type: "Asset" },
  { code: "1201", name: "Aset Tetap", type: "Asset" },
  { code: "2001", name: "Hutang Usaha", type: "Liability" },
  { code: "3001", name: "Modal", type: "Equity" },
  { code: "4001", name: "Pendapatan Project", type: "Revenue" },
  { code: "4002", name: "Pendapatan Non Project", type: "Revenue" },
  { code: "5001", name: "Beban Operasional", type: "Expense" },
  { code: "5002", name: "Beban Project", type: "Expense" },
];

export function SettingsPanel({ initialSettings, accountOptions: dbAccountOptions }: { initialSettings: SettingsData; accountOptions?: { code: string; name: string; type: string }[] }) {
  const [settings, setSettings] = useState<SettingsData>(initialSettings);
  const [saving, setSaving] = useState(false);
  const accounts = dbAccountOptions && dbAccountOptions.length > 0 ? dbAccountOptions : accountOptions;

  const update = <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const save = async () => {
    if (!(await tanyaSimpan("Simpan setelan?", "Setelan baru dipakai di dokumen dan jurnal berikutnya."))) return;
    try {
      setSaving(true);
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan setelan");
      setSettings(payload.data);
      toast.success("Setelan disimpan");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan setelan");
    } finally {
      setSaving(false);
    }
  };

  const pilihAkun = (label: string, key: keyof SettingsData) => (
    <div className="grid gap-1.5" key={key}>
      <Label>{label}</Label>
      <Select value={settings[key] as string} onValueChange={(value) => update(key, value as never)}>
        <SelectTrigger className="w-full">
          <SelectValue>{(v: string) => { const a = accounts.find((x) => x.code === v); return a ? `${a.code} - ${a.name}` : v; }}</SelectValue>
        </SelectTrigger>
        <SelectContent>{accounts.map((account) => <SelectItem key={account.code} value={account.code}>{account.code} - {account.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="grid gap-5">
      <Bagian ikon={<Building2 className="size-4" />} judul="Data perusahaan" keterangan="Muncul di kop PDF penawaran, tagihan, surat jalan, dan kwitansi.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2"><Label>Nama perusahaan</Label><Input value={settings.companyName} onChange={(e) => update("companyName", e.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Email perusahaan</Label><Input type="email" value={settings.companyEmail ?? ""} onChange={(e) => update("companyEmail", e.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Telepon</Label><Input value={settings.companyPhone ?? ""} onChange={(e) => update("companyPhone", e.target.value)} /></div>
          <div className="grid gap-1.5 sm:col-span-2"><Label>Alamat</Label><Textarea rows={3} value={settings.companyAddress ?? ""} onChange={(e) => update("companyAddress", e.target.value)} /></div>
        </div>
      </Bagian>

      <Bagian ikon={<FileText className="size-4" />} judul="Penawaran & tagihan" keterangan="Isian bawaan tiap kali buat penawaran atau tagihan baru. Masih bisa diubah per dokumen.">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-1.5"><Label>PPN bawaan (%)</Label><Input type="number" value={settings.defaultTaxPercent} onChange={(e) => update("defaultTaxPercent", Number(e.target.value) || 0)} /></div>
          <div className="grid gap-1.5"><Label>Penawaran berlaku (hari, maks 14)</Label><Input type="number" min={1} max={14} value={settings.quotationValidityDays} onChange={(e) => update("quotationValidityDays", Number(e.target.value) || 0)} /></div>
          <div className="grid gap-1.5"><Label>Jatuh tempo tagihan (hari)</Label><Input type="number" value={settings.invoiceDueDays} onChange={(e) => update("invoiceDueDays", Number(e.target.value) || 0)} /></div>
          <div className="grid gap-1.5"><Label>Cara bayar bawaan</Label><Select value={settings.defaultPaymentMethod} onValueChange={(value) => update("defaultPaymentMethod", value ?? "CBD")}><SelectTrigger className="w-full"><SelectValue>{(v: string) => ({ CBD: "CBD (bayar sebelum kirim)", Term: "Tempo" } as Record<string, string>)[v] ?? v}</SelectValue></SelectTrigger><SelectContent><SelectItem value="CBD">CBD (bayar sebelum kirim)</SelectItem><SelectItem value="Term">Tempo</SelectItem><SelectItem value="Transfer">Transfer</SelectItem></SelectContent></Select></div>
          <div className="grid gap-1.5"><Label>Penanda tangan tagihan & kwitansi</Label><Input value={settings.defaultSignatoryName} onChange={(e) => update("defaultSignatoryName", e.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Jabatannya</Label><Input value={settings.defaultSignatoryTitle} onChange={(e) => update("defaultSignatoryTitle", e.target.value)} /></div>
        </div>
      </Bagian>

      <Bagian ikon={<PenLine className="size-4" />} judul="Tanda tangan PDF" keterangan="PNG latar transparan paling rapi. Tanda tangan dan stempel boleh jadi satu gambar.">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="grid content-start gap-4 rounded-lg border bg-muted/30 p-4">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Di PDF penawaran</h4>
              <p className="text-xs text-muted-foreground">Nama dan jabatan bisa beda dari penanda tangan tagihan.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5"><Label>Nama</Label><Input value={settings.quotationSignatoryName} onChange={(e) => update("quotationSignatoryName", e.target.value)} /></div>
              <div className="grid gap-1.5"><Label>Jabatan</Label><Input value={settings.quotationSignatoryTitle} onChange={(e) => update("quotationSignatoryTitle", e.target.value)} /></div>
            </div>
            <KolomGambar label="Tanda tangan" nilai={settings.quotationSignatureImageUrl} onUbah={(url) => update("quotationSignatureImageUrl" as GambarKey, url)} />
          </div>
          <div className="grid content-start gap-4 rounded-lg border bg-muted/30 p-4">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Di PDF tagihan & kwitansi</h4>
              <p className="text-xs text-muted-foreground">Atas nama {settings.defaultSignatoryName || "penanda tangan tagihan"}. Kosong berarti PDF tanpa tanda tangan.</p>
            </div>
            <KolomGambar label="Tanda tangan" nilai={settings.signatureImageUrl} onUbah={(url) => update("signatureImageUrl" as GambarKey, url)} />
            <KolomGambar label="Stempel" nilai={settings.stampImageUrl} onUbah={(url) => update("stampImageUrl" as GambarKey, url)} />
          </div>
        </div>
      </Bagian>

      <Bagian ikon={<BookOpenCheck className="size-4" />} judul="Akun jurnal otomatis" keterangan="Akun yang dipakai waktu pembayaran, tagihan, dan pengeluaran dijurnal otomatis. Ubah hanya kalau daftar akunnya diganti.">
        <div className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-3">
            {pilihAkun("Kas", "defaultCashAccountCode")}
            {pilihAkun("Bank Mandiri", "defaultBankMandiriAccountCode")}
            {pilihAkun("Bank BCA", "defaultBankBcaAccountCode")}
          </div>
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            {pilihAkun("Piutang", "defaultReceivableAccountCode")}
            {pilihAkun("Aset tetap", "defaultFixedAssetAccountCode")}
            {pilihAkun("Utang", "defaultLiabilityAccountCode")}
            {pilihAkun("Modal", "defaultEquityAccountCode")}
          </div>
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            {pilihAkun("Pendapatan proyek", "defaultProjectRevenueAccountCode")}
            {pilihAkun("Pendapatan non-proyek", "defaultNonProjectRevenueAccountCode")}
            {pilihAkun("Beban operasional", "defaultOperationalExpenseAccountCode")}
            {pilihAkun("Beban proyek", "defaultProjectExpenseAccountCode")}
          </div>
          <p className="rounded-lg bg-primary/[0.05] px-3 py-2 text-xs text-muted-foreground">PPN di tagihan masuk ke akun 2101 (PPN keluaran). PPN dari faktur belanja masuk ke akun 1301 (PPN masukan).</p>
        </div>
      </Bagian>

      <div className="sticky bottom-3 z-20 rounded-xl border bg-card/95 px-4 py-3 shadow-[0_8px_24px_-8px_rgb(16_26_51/0.25)] backdrop-blur">
        <div className="flex items-center justify-end gap-3">
          <span className="hidden text-sm text-muted-foreground sm:inline">Perubahan baru kepakai setelah disimpan.</span>
          <Button disabled={saving} onClick={save} className="max-sm:w-full">{saving ? "Menyimpan..." : "Simpan setelan"}</Button>
        </div>
      </div>
    </div>
  );
}

// Satu kelompok setelan: judul + keterangan di kiri, isian di kanan (di HP bertumpuk).
function Bagian({ ikon, judul, keterangan, children }: { ikon: React.ReactNode; judul: string; keterangan: string; children: React.ReactNode }) {
  return (
    <section className="surface grid gap-4 p-4 md:grid-cols-[220px_1fr] md:gap-8 md:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">{ikon}</span>
          {judul}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{keterangan}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}