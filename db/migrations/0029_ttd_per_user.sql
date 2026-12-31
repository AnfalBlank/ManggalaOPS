-- Penanda tangan dipilih dari daftar user: jabatan & gambar tanda tangan disimpan per user,
-- tagihan mencatat user yang menandatangani. Hanya menambah kolom; data lama tidak diubah.
ALTER TABLE `users` ADD COLUMN `job_title` text;
--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `signature_image` text;
--> statement-breakpoint
ALTER TABLE `invoices` ADD COLUMN `signatory_user_id` integer REFERENCES `users`(`id`);
