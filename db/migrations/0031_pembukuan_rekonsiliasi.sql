-- Pembukuan: transaksi kas lain-lain, mutasi rekening (rekonsiliasi bank), saldo rekening koran per bulan, dan tutup buku bulanan.
-- Hanya menambah tabel & akun baru; data lama tidak diubah.
CREATE TABLE IF NOT EXISTS `transaksi_kas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` integer NOT NULL,
	`jenis` text NOT NULL,
	`account_code` text NOT NULL REFERENCES `accounts`(`code`),
	`lawan_account_code` text NOT NULL REFERENCES `accounts`(`code`),
	`amount` real NOT NULL,
	`description` text NOT NULL,
	`reference_code` text,
	`created_by` integer REFERENCES `users`(`id`),
	`created_at` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `mutasi_bank` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account_code` text NOT NULL REFERENCES `accounts`(`code`),
	`date` integer NOT NULL,
	`description` text NOT NULL,
	`amount` real NOT NULL,
	`balance` real,
	`status` text DEFAULT 'baru' NOT NULL,
	`journal_id` integer REFERENCES `journals`(`id`),
	`import_key` text NOT NULL,
	`created_by` integer REFERENCES `users`(`id`),
	`created_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `mutasi_bank_import_key_unique` ON `mutasi_bank` (`import_key`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `mutasi_bank_akun_tanggal` ON `mutasi_bank` (`account_code`, `date`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `rekonsiliasi_bank` (
	`account_code` text NOT NULL REFERENCES `accounts`(`code`),
	`periode` text NOT NULL,
	`saldo_bank` real NOT NULL,
	`catatan` text,
	`updated_by` integer REFERENCES `users`(`id`),
	`updated_at` integer,
	PRIMARY KEY(`account_code`, `periode`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `tutup_buku` (
	`periode` text PRIMARY KEY NOT NULL,
	`ditutup_at` integer NOT NULL,
	`ditutup_oleh` integer REFERENCES `users`(`id`),
	`ringkasan` text
);
--> statement-breakpoint
INSERT OR IGNORE INTO `accounts` (`code`, `name`, `type`, `normal_balance`) VALUES ('4003', 'Pendapatan Lain-lain (Bunga dll.)', 'Revenue', 'Credit');
--> statement-breakpoint
INSERT OR IGNORE INTO `accounts` (`code`, `name`, `type`, `normal_balance`) VALUES ('5003', 'Beban Bank & Pajak Bunga', 'Expense', 'Debit');
--> statement-breakpoint
INSERT OR IGNORE INTO `accounts` (`code`, `name`, `type`, `normal_balance`) VALUES ('3002', 'Prive / Penarikan Modal', 'Equity', 'Debit');
