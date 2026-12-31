-- Penanda tangan penawaran, surat jalan, dan kwitansi dipilih dari daftar user (seperti tagihan, 0029).
-- Kwitansi sebelumnya selalu memakai penanda tangan Setelan, jadi kolom nama & jabatannya baru.
-- Hanya menambah kolom; data lama tidak diubah.
ALTER TABLE `quotations` ADD COLUMN `signatory_user_id` integer REFERENCES `users`(`id`);
--> statement-breakpoint
ALTER TABLE `delivery_orders` ADD COLUMN `signatory_user_id` integer REFERENCES `users`(`id`);
--> statement-breakpoint
ALTER TABLE `payments` ADD COLUMN `signatory_user_id` integer REFERENCES `users`(`id`);
--> statement-breakpoint
ALTER TABLE `payments` ADD COLUMN `signatory_name` text;
--> statement-breakpoint
ALTER TABLE `payments` ADD COLUMN `signatory_title` text;
