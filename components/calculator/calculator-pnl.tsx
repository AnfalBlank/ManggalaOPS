"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowDownCircle, ArrowUpCircle, Calculator, FolderOpen, Loader2, Save, Trash2 } from "lucide-react";
import { toast, tanyaSimpan } from "@/components/ui/notifikasi";

type EstimationRow = {
  id: number;
  name: string;
  buyPrice: number;
  sellPrice: number;
  qty: number;
  buyIncludePpn: boolean;
  sellIncludePpn: boolean;
  ppnRate: number;
  createdAt?: string | number | null;
};

type Computed = {
  dppBuyUnit: number;
  dppSellUnit: number;
  grossBuyUnit: number;
  grossSellUnit: number;
  totalDppBuy: number;
  totalDppSell: number;
  totalGrossBuy: number;
  totalGrossSell: number;
  ppnMasukan: number;
  ppnKeluaran: number;
  ppnDisetor: number;
  profit: number;
  marginPct: number;
  cashOut: number;
  cashIn: number;
  netCash: number;
};

function compute(buy: number, sell: number, qty: number, ppnRate: number, buyIncPpn: boolean, sellIncPpn: boolean): Computed {
  const ppnFactor = 1 + ppnRate / 100;
  // DPP per unit (price excluding PPN — the "real" net price the company books).
  const dppBuyUnit = buyIncPpn ? buy / ppnFactor : buy;
  const dppSellUnit = sellIncPpn ? sell / ppnFactor : sell;
  // Gross per unit (price including PPN — the actual cash that changes hands).
  const grossBuyUnit = buyIncPpn ? buy : buy * ppnFactor;
  const grossSellUnit = sellIncPpn ? sell : sell * ppnFactor;

  const totalDppBuy = dppBuyUnit * qty;
  const totalDppSell = dppSellUnit * qty;
  const totalGrossBuy = grossBuyUnit * qty;
  const totalGrossSell = grossSellUnit * qty;

  const ppnMasukan = totalDppBuy * (ppnRate / 100);
  const ppnKeluaran = totalDppSell * (ppnRate / 100);
  const ppnDisetor = ppnKeluaran - ppnMasukan;

  // Profit on DPP basis = net economic profit (also equals net cash flow after PPN settlement).
  const profit = totalDppSell - totalDppBuy;
  const marginPct = totalDppSell > 0 ? (profit / totalDppSell) * 100 : 0;

  // Cash flow view: actual money in/out (gross) before PPN settlement.
  const cashOut = totalGrossBuy;
  const cashIn = totalGrossSell;
  const netCash = cashIn - cashOut - ppnDisetor; // equals `profit`

  return {
    dppBuyUnit, dppSellUnit, grossBuyUnit, grossSellUnit,
    totalDppBuy, totalDppSell, totalGrossBuy, totalGrossSell,
    ppnMasukan, ppnKeluaran, ppnDisetor, profit, marginPct,
    cashOut, cashIn, netCash,
  };
}

const formatRupiah = (v: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(v);

export function CalculatorPnL() {
  const [name, setName] = useState("");
  const [buyPrice, setBuyPrice] = useState<number | "">("");
  const [sellPrice, setSellPrice] = useState<number | "">("");
  const [qty, setQty] = useState<number | "">(1);
  const [buyIncludePpn, setBuyIncludePpn] = useState(false);
  const [sellIncludePpn, setSellIncludePpn] = useState(false);
  const [ppnRate, setPpnRate] = useState<number | "">(11);

  const [estimations, setEstimations] = useState<EstimationRow[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchEstimations();
  }, []);

  const fetchEstimations = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/estimations");
      if (res.ok) {
        const data = await res.json();
        setEstimations(data);
      }
    } catch (error) {
      console.error("Failed to fetch estimations", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Nama estimasi wajib diisi");
      return;
    }
    if (!(await tanyaSimpan(editingId !== null ? "Simpan perubahan estimasi?" : "Simpan estimasi baru?"))) return;
    try {
      setSaving(true);
      const isUpdate = editingId !== null;
      const res = await fetch(isUpdate ? `/api/estimations/${editingId}` : "/api/estimations", {
        method: isUpdate ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          buyPrice: Number(buyPrice) || 0,
          sellPrice: Number(sellPrice) || 0,
          qty: Number(qty) || 1,
          buyIncludePpn,
          sellIncludePpn,
          ppnRate: Number(ppnRate) || 0,
        }),
      });

      if (res.ok) {
        toast.success(isUpdate ? "Estimasi diperbarui" : "Estimasi disimpan");
        setName("");
        setEditingId(null);
        fetchEstimations();
      } else {
        const data = await res.json();
        toast.error(data.error || "Gagal menyimpan estimasi");
      }
    } catch {
      toast.error("Ada gangguan, coba lagi");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/estimations/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Estimasi dihapus");
        if (editingId === id) handleNewEstimation();
        fetchEstimations();
      } else {
        toast.error("Gagal menghapus estimasi");
      }
    } catch {
      toast.error("Ada gangguan, coba lagi");
    }
  };

  const handleLoad = (est: EstimationRow) => {
    setName(est.name);
    setBuyPrice(est.buyPrice);
    setSellPrice(est.sellPrice);
    setQty(est.qty);
    setBuyIncludePpn(est.buyIncludePpn);
    setSellIncludePpn(est.sellIncludePpn);
    setPpnRate(est.ppnRate);
    setEditingId(est.id);
    toast.info(`Lagi mengubah "${est.name}". Klik "Simpan perubahan" kalau sudah.`);
  };

  const handleNewEstimation = () => {
    setName("");
    setBuyPrice("");
    setSellPrice("");
    setQty(1);
    setBuyIncludePpn(false);
    setSellIncludePpn(false);
    setPpnRate(11);
    setEditingId(null);
  };

  // ---- LIVE CALCULATIONS ----
  const vBuy = Number(buyPrice) || 0;
  const vSell = Number(sellPrice) || 0;
  const vQty = Math.max(Number(qty) || 1, 1);
  const vPpnRate = Number(ppnRate) || 0;
  const c = compute(vBuy, vSell, vQty, vPpnRate, buyIncludePpn, sellIncludePpn);

  // Format number input field (thousand separator while typing).
  const formatNumberInput = (value: number | "") => {
    if (value === "") return "";
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value);
  };

  const handleNumberChange = (setter: React.Dispatch<React.SetStateAction<number | "">>) => (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const str = e.target.value;
    const normalized = str.replace(/\./g, "").replace(/[^\d]/g, "");
    if (normalized === "") {
      setter("");
      return;
    }
    setter(Number(normalized));
  };

  const kolomHarga = (judul: string, ikon: React.ReactNode, nilai: number | "", ubah: ReturnType<typeof handleNumberChange>, termasuk: boolean, setTermasuk: (v: boolean) => void, catatan: string | null) => (
    <div className="grid content-start gap-2 rounded-lg border bg-muted/30 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">{ikon} {judul}</div>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
        <Input type="text" inputMode="numeric" placeholder="0" aria-label={`${judul} per unit`} className="bg-card pl-9 text-right text-base font-semibold tabular-nums" value={formatNumberInput(nilai)} onChange={ubah} />
      </div>
      <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" className="size-4 rounded border-input accent-[var(--primary)]" checked={termasuk} onChange={(e) => setTermasuk(e.target.checked)} />
        Sudah termasuk PPN {vPpnRate}%
      </label>
      {catatan ? <p className="text-xs text-muted-foreground">{catatan}</p> : null}
    </div>
  );

  const baris = (label: string, nilai: string, kelas = "") => (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium tabular-nums ${kelas}`}>{nilai}</span>
    </div>
  );

  return (
    <div className="grid gap-5">
      <div className="grid items-start gap-5 lg:grid-cols-5">
        {/* ============== INPUT ============== */}
        <section className="surface grid gap-4 p-4 md:p-5 lg:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-foreground"><Calculator className="size-4 text-primary" /> {editingId !== null ? "Ubah estimasi" : "Estimasi baru"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Isi harga per unit. Centang PPN kalau harga yang Anda ketik sudah termasuk PPN.</p>
            </div>
            {editingId !== null ? <Button variant="outline" size="sm" onClick={handleNewEstimation}>Mulai baru</Button> : null}
          </div>

          <div className="grid gap-1.5">
            <Label>Nama estimasi</Label>
            <Input type="text" placeholder="Misal: Pengadaan laptop dinas" value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {kolomHarga("Harga beli", <ArrowUpCircle className="size-4 text-[#b42318]" />, buyPrice, handleNumberChange(setBuyPrice), buyIncludePpn, setBuyIncludePpn,
              vBuy > 0 ? (buyIncludePpn ? `DPP ${formatRupiah(c.dppBuyUnit)}, bayar ke supplier ${formatRupiah(c.grossBuyUnit)}` : `Bayar ke supplier (+PPN) ${formatRupiah(c.grossBuyUnit)}`) : "Dari supplier, per unit")}
            {kolomHarga("Harga jual", <ArrowDownCircle className="size-4 text-[#006c10]" />, sellPrice, handleNumberChange(setSellPrice), sellIncludePpn, setSellIncludePpn,
              vSell > 0 ? (sellIncludePpn ? `DPP ${formatRupiah(c.dppSellUnit)}, tagih ke klien ${formatRupiah(c.grossSellUnit)}` : `Tagih ke klien (+PPN) ${formatRupiah(c.grossSellUnit)}`) : "Ke klien, per unit")}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Jumlah (qty)</Label>
              <Input type="text" inputMode="numeric" placeholder="1" className="tabular-nums" value={formatNumberInput(qty)} onChange={handleNumberChange(setQty)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Tarif PPN (%)</Label>
              <Input type="number" step="0.01" value={ppnRate} onChange={(e) => setPpnRate(e.target.value ? Number(e.target.value) : "")} />
            </div>
          </div>
        </section>

        {/* ============== OUTPUT ============== */}
        <section aria-live="polite" className="surface grid gap-4 p-4 md:p-5 lg:sticky lg:top-20 lg:col-span-2">
          <div className={`rounded-lg p-4 ${c.profit < 0 ? "bg-[#fdecec]" : "bg-[#0b1530] text-white"}`}>
            <div className={`text-sm ${c.profit < 0 ? "text-[#b42318]" : "text-white/70"}`}>{c.profit < 0 ? "Rugi bersih" : "Untung bersih"}</div>
            <div className={`text-3xl font-bold tracking-tight tabular-nums ${c.profit < 0 ? "text-[#b42318]" : ""}`}>{formatRupiah(c.profit)}</div>
            <div className={`mt-1 text-sm ${c.profit < 0 ? "text-[#b42318]" : "text-white/70"}`}>Margin {c.marginPct.toFixed(1)}% dari harga jual tanpa PPN</div>
          </div>

          <div className="grid gap-2">
            <h3 className="text-sm font-semibold text-foreground">Arus kas</h3>
            {baris("Terima dari klien", formatRupiah(c.totalGrossSell))}
            {baris("Bayar ke supplier", `− ${formatRupiah(c.totalGrossBuy)}`)}
            {baris(c.ppnDisetor >= 0 ? "Setor PPN ke negara" : "PPN lebih bayar", c.ppnDisetor >= 0 ? `− ${formatRupiah(c.ppnDisetor)}` : `+ ${formatRupiah(Math.abs(c.ppnDisetor))}`)}
          </div>

          <div className="grid gap-2 border-t pt-4">
            <h3 className="text-sm font-semibold text-foreground">PPN</h3>
            {baris("PPN keluaran (dari jual)", formatRupiah(c.ppnKeluaran))}
            {baris("PPN masukan (dari beli, pengurang)", `− ${formatRupiah(c.ppnMasukan)}`)}
            <div className="flex items-baseline justify-between gap-3 rounded-md bg-muted/60 px-2.5 py-1.5 text-sm font-semibold">
              <span>{c.ppnDisetor >= 0 ? "Harus disetor" : "Bisa dikompensasi"}</span>
              <span className="tabular-nums">{formatRupiah(Math.abs(c.ppnDisetor))}</span>
            </div>
          </div>

          <details className="group border-t pt-3 text-sm">
            <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">Rincian DPP (dasar pengenaan pajak)</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div><div className="text-muted-foreground">DPP beli per unit</div><div className="font-semibold tabular-nums">{formatRupiah(c.dppBuyUnit)}</div></div>
              <div><div className="text-muted-foreground">DPP jual per unit</div><div className="font-semibold tabular-nums">{formatRupiah(c.dppSellUnit)}</div></div>
              <div><div className="text-muted-foreground">Total DPP beli</div><div className="font-semibold tabular-nums">{formatRupiah(c.totalDppBuy)}</div></div>
              <div><div className="text-muted-foreground">Total DPP jual</div><div className="font-semibold tabular-nums">{formatRupiah(c.totalDppSell)}</div></div>
            </div>
          </details>

          <Button onClick={handleSave} disabled={saving} className="w-full">
            {saving ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
            {editingId !== null ? "Simpan perubahan" : "Simpan estimasi"}
          </Button>
        </section>
      </div>
      {/* ============== HISTORY ============== */}
      <Card>
        <CardHeader>
          <CardTitle>Riwayat estimasi</CardTitle>
          <CardDescription>Estimasi yang pernah disimpan, buat patokan penawaran.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center py-8 text-muted-foreground">
              <Loader2 className="size-6 animate-spin mr-2" /> Memuat data...
            </div>
          ) : estimations.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm border border-dashed rounded-lg">
              Belum ada estimasi yang disimpan.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {estimations.map((est) => {
                const ec = compute(est.buyPrice, est.sellPrice, est.qty, est.ppnRate, est.buyIncludePpn, est.sellIncludePpn);
                return (
                  <div key={est.id} className={`p-4 rounded-lg border flex flex-col justify-between transition-colors ${editingId === est.id ? "border-primary ring-1 ring-primary/30" : "hover:border-primary/50"}`}>
                    <div className="space-y-1 mb-3">
                      <h4 className="font-semibold text-sm line-clamp-2 min-h-[2.5em]" title={est.name}>{est.name}</h4>
                      <p className="text-[11px] text-muted-foreground">Qty {est.qty} · PPN {est.ppnRate}%</p>
                      <p className="text-[10px] text-muted-foreground">
                        Beli {est.buyIncludePpn ? "sudah" : "belum"} PPN · Jual {est.sellIncludePpn ? "sudah" : "belum"} PPN
                      </p>
                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t text-[11px]">
                        <div>
                          <p className="text-muted-foreground">Untung bersih</p>
                          <p className={`font-semibold text-sm tabular-nums ${ec.profit < 0 ? "text-[#b42318]" : "text-foreground"}`}>
                            {formatRupiah(ec.profit)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-muted-foreground">Margin</p>
                          <p className="font-medium text-sm">{ec.marginPct.toFixed(1)}%</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <Button variant={editingId === est.id ? "default" : "outline"} size="sm" className="flex-1 text-xs" onClick={() => handleLoad(est)}>
                        <FolderOpen className="size-3 mr-2" /> {editingId === est.id ? "Lagi diubah" : "Buka"}
                      </Button>
                      <ConfirmDialog
                        trigger={<Button variant="ghost" size="sm" className="text-rose-500 hover:bg-rose-50 hover:text-rose-600 px-2" aria-label="Hapus estimasi" title="Hapus estimasi"><Trash2 className="size-4" /></Button>}
                        title={`Hapus estimasi "${est.name}"?`}
                        description="Estimasi akan dihapus permanen."
                        confirmText="Hapus"
                        variant="destructive"
                        onConfirm={() => handleDelete(est.id)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
