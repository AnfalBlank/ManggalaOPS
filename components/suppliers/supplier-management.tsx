"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

import { TableFilterBar } from "@/components/filters/table-filter-bar";
import { denganFormSegar, useKirimSekali } from "@/components/forms/form-segar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import type { SupplierBaris } from "@/lib/supplier";

async function kirim(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan");
  return data;
}

type SupplierDialogProps = { supplier?: SupplierBaris };

function SupplierDialogForm({ supplier, onSelesai }: SupplierDialogProps & { onSelesai: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, kirim: kirimSekali } = useKirimSekali();
  const [isi, setIsi] = useState({
    name: supplier?.name ?? "",
    contactPerson: supplier?.contactPerson ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    notes: supplier?.notes ?? "",
  });
  const ubah = (patch: Partial<typeof isi>) => setIsi((l) => ({ ...l, ...patch }));
  const tutup = () => {
    setOpen(false);
    onSelesai();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : tutup())}>
      <DialogTrigger
        render={
          supplier ? (
            <Button variant="outline" size="sm">Ubah</Button>
          ) : (
            <Button className="gap-2">
              <Plus className="size-4" /> Tambah supplier
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{supplier ? "Ubah supplier" : "Tambah supplier"}</DialogTitle>
          <DialogDescription>Data ini otomatis keisi waktu buat PO ke supplier.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Nama supplier / toko <span className="text-rose-600">*</span></Label>
            <Input value={isi.name} onChange={(e) => ubah({ name: e.target.value })} placeholder="Contoh: PT. Sumber Elektrik" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1.5">
              <Label>Kontak (Up.)</Label>
              <Input value={isi.contactPerson} onChange={(e) => ubah({ contactPerson: e.target.value })} />
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Label>Telepon</Label>
              <Input value={isi.phone} onChange={(e) => ubah({ phone: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Email</Label>
            <Input type="email" value={isi.email} onChange={(e) => ubah({ email: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label>Alamat</Label>
            <Textarea rows={2} value={isi.address} onChange={(e) => ubah({ address: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label>Catatan</Label>
            <Textarea rows={2} value={isi.notes} onChange={(e) => ubah({ notes: e.target.value })} placeholder="Contoh: barang yang biasa dibeli, rekening, tempo bayar" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={tutup}>Batal</Button>
          <Button
            disabled={loading || !isi.name.trim()}
            onClick={() =>
              kirimSekali(async () => {
                if (!(await tanyaSimpan(supplier ? "Simpan perubahan supplier?" : "Tambah supplier baru?"))) return;
                try {
                  await kirim(supplier ? `/api/suppliers/${supplier.id}` : "/api/suppliers", supplier ? "PATCH" : "POST", isi);
                  toast.success(supplier ? "Supplier diperbarui" : "Supplier ditambahkan");
                  tutup();
                  router.refresh();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Gagal");
                }
              })
            }
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null} Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SupplierDialog = denganFormSegar(SupplierDialogForm, (p) => p.supplier ?? null);

export function SupplierManagement({ suppliers, bisaHapus, initialQuery = "" }: { suppliers: SupplierBaris[]; bisaHapus: boolean; initialQuery?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const tampil = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? suppliers.filter((s) => `${s.name} ${s.contactPerson ?? ""} ${s.phone ?? ""} ${s.address ?? ""} ${s.notes ?? ""}`.toLowerCase().includes(q)) : suppliers;
  }, [query, suppliers]);

  return (
    <div className="space-y-4 rounded-xl border bg-white p-4 shadow-sm md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="md:flex-1">
          <TableFilterBar value={query} onChange={setQuery} placeholder="Cari supplier, kontak, alamat..." />
        </div>
        <SupplierDialog />
      </div>
      {suppliers.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">Belum ada supplier. Tambah di sini, atau ketik nama supplier waktu buat PO ke supplier / catat belanja.</p>
      ) : (
        <div className="w-full overflow-x-auto rounded-xl border">
          <Table className="min-w-[760px]">
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead>Kontak</TableHead>
                <TableHead className="text-right">PO ke supplier</TableHead>
                <TableHead className="text-right">Belanja</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tampil.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="max-w-[260px]">
                    <p className="font-medium text-slate-900">{s.name}</p>
                    {s.address ? <p className="truncate text-xs text-muted-foreground">{s.address}</p> : null}
                  </TableCell>
                  <TableCell>
                    <p>{s.contactPerson ?? "-"}</p>
                    <p className="text-xs text-muted-foreground">{[s.phone, s.email].filter(Boolean).join(" · ") || "-"}</p>
                  </TableCell>
                  <TableCell className="text-right">
                    <p className="tabular-nums">{formatCurrency(s.totalPo)}</p>
                    <p className="text-xs text-muted-foreground">{s.jumlahPo} PO</p>
                  </TableCell>
                  <TableCell className="text-right">
                    <p className="tabular-nums">{formatCurrency(s.totalBelanja)}</p>
                    <p className="text-xs text-muted-foreground">{s.jumlahBelanja} nota</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <SupplierDialog supplier={s} />
                      {bisaHapus && s.jumlahPo === 0 && s.jumlahBelanja === 0 ? (
                        <ConfirmDialog
                          trigger={<Button variant="outline" size="sm" className="text-destructive">Hapus</Button>}
                          title={`Hapus supplier "${s.name}"?`}
                          description="Supplier ini belum pernah dipakai, jadi aman dihapus."
                          confirmText="Hapus"
                          variant="destructive"
                          onConfirm={async () => {
                            try {
                              await kirim(`/api/suppliers/${s.id}`, "DELETE");
                              toast.success("Supplier dihapus");
                              router.refresh();
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : "Gagal");
                            }
                          }}
                        />
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
