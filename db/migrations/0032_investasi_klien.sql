-- Investasi Manggala ke klien: dana ditempatkan (aset) + return bulanan (pendapatan).
-- Hanya menambah tabel, kolom, dan akun baru; data lama tidak diubah.
CREATE TABLE IF NOT EXISTS `investasi` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_id` integer REFERENCES `clients`(`id`),
	`nama` text NOT NULL,
	`pokok` real NOT NULL,
	`persen_bulanan` real NOT NULL,
	`tanggal_mulai` integer NOT NULL,
	`status` text DEFAULT 'aktif' NOT NULL,
	`catatan` text,
	`created_by` integer REFERENCES `users`(`id`),
	`created_at` integer
);
--> statement-breakpoint
ALTER TABLE `transaksi_kas` ADD `investasi_id` integer REFERENCES `investasi`(`id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `transaksi_kas_investasi` ON `transaksi_kas` (`investasi_id`);
--> statement-breakpoint
INSERT OR IGNORE INTO `accounts` (`code`, `name`, `type`, `normal_balance`) VALUES ('1401', 'Investasi ke Klien', 'Asset', 'Debit');
--> statement-breakpoint
INSERT OR IGNORE INTO `accounts` (`code`, `name`, `type`, `normal_balance`) VALUES ('4004', 'Pendapatan Return Investasi', 'Revenue', 'Credit');
