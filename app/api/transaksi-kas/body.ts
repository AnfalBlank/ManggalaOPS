import { ensure, nullableTrim, trimString } from "@/lib/api-helpers";
import { parseMoneyInput } from "@/lib/money";
import { tanggalTransaksiDariForm } from "@/lib/tanggal-lokal";
import type { InputTransaksiKas, JenisTransaksiKas } from "@/lib/transaksi-kas";

export function bacaBodyTransaksiKas(body: Record<string, unknown>): InputTransaksiKas {
  const date = tanggalTransaksiDariForm(body.date);
  ensure(date, "Tanggal tidak valid");
  ensure(date.getTime() <= Date.now() + 60_000, "Tanggal tidak boleh di masa depan");
  return {
    date,
    jenis: trimString(body.jenis, 20) as JenisTransaksiKas,
    accountCode: trimString(body.accountCode, 20),
    lawanAccountCode: trimString(body.lawanAccountCode, 20),
    amount: parseMoneyInput(body.amount as string | number),
    description: trimString(body.description, 300),
    referenceCode: nullableTrim(body.referenceCode, 100),
  };
}
