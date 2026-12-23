// Filter per klien di daftar (dipakai di komponen klien & halaman server).
export type PilihanFilter = { label: string; value: string };
export type BarisKlien = { clientId?: number | null; clientName?: string | null };

/** Pilihan filter klien dari baris yang ada di tabel (cuma klien yang punya data), urut nama. */
export function opsiKlien(rows: BarisKlien[]): PilihanFilter[] {
  const unik = new Map<string, string>();
  for (const r of rows) {
    if (!r.clientName) continue;
    const kunci = r.clientId != null ? String(r.clientId) : r.clientName;
    if (!unik.has(kunci)) unik.set(kunci, r.clientName);
  }
  const daftar = [...unik.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "id"));
  return [{ label: "Semua klien", value: "all" }, ...daftar];
}

export function cocokKlien(row: BarisKlien, klien: string) {
  if (!klien || klien === "all") return true;
  return row.clientId != null ? String(row.clientId) === klien : row.clientName === klien;
}
