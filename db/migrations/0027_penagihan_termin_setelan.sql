-- Catatan penagihan & janji bayar per tagihan, jadwal termin pembayaran, dan setelan kunci-nilai (NPWP perusahaan untuk e-Faktur Coretax).
-- Hanya menambah tabel baru; tabel & data lama tidak diubah.
CREATE TABLE IF NOT EXISTS `invoice_notes` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `invoice_id` integer NOT NULL REFERENCES `invoices`(`id`),
  `note` text NOT NULL,
  `promise_date` integer,
  `created_by` integer REFERENCES `users`(`id`),
  `created_at` integer
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `invoice_notes_invoice_idx` ON `invoice_notes` (`invoice_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `invoice_terms` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `invoice_id` integer NOT NULL REFERENCES `invoices`(`id`),
  `sequence` integer NOT NULL,
  `label` text NOT NULL,
  `amount` real NOT NULL,
  `due_date` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `invoice_terms_invoice_idx` ON `invoice_terms` (`invoice_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `app_kv` (
  `key` text PRIMARY KEY NOT NULL,
  `value` text,
  `updated_at` integer
);
