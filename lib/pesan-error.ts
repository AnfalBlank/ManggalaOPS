// Pesan error yang aman ditampilkan ke pengguna. Pesan teknis (database, jaringan, kode) diganti kalimat yang jelas.
const TEKNIS = /libsql|sqlite|sql|fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|socket|undefined|null|TypeError|ReferenceError|Cannot read|\bat\s+\S+\s+\(|stack|HTTP \d{3}|status code|JSON/i;

export function pesanError(error: unknown, cadangan: string): string {
  const pesan = error instanceof Error ? error.message.trim() : typeof error === "string" ? error.trim() : "";
  if (!pesan || pesan.length > 160 || TEKNIS.test(pesan)) return cadangan;
  return pesan;
}
