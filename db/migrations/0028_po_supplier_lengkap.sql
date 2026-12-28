-- @bangun-ulang
-- PO supplier: boleh tanpa PO klien (beli stok/keperluan kantor) dan penerimaan barang bertahap.
-- SQLite tidak bisa melepas NOT NULL lewat ALTER, jadi tabel supplier_pos dibangun ulang dengan data disalin utuh.
CREATE TABLE `supplier_pos_baru` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_po_id` integer REFERENCES `client_pos`(`id`),
	`supplier_name` text NOT NULL,
	`supplier_contact` text,
	`supplier_phone` text,
	`supplier_address` text,
	`date` integer NOT NULL,
	`expected_date` integer,
	`payment_terms` text,
	`notes` text,
	`subtotal` real DEFAULT 0,
	`tax` real DEFAULT 0,
	`total` real DEFAULT 0,
	`status` text DEFAULT 'Draft',
	`created_by` integer REFERENCES `users`(`id`),
	`created_at` integer,
	`nomor` text,
	`supplier_id` integer REFERENCES `suppliers`(`id`)
);
--> statement-breakpoint
INSERT INTO `supplier_pos_baru` (`id`, `client_po_id`, `supplier_name`, `supplier_contact`, `supplier_phone`, `supplier_address`, `date`, `expected_date`, `payment_terms`, `notes`, `subtotal`, `tax`, `total`, `status`, `created_by`, `created_at`, `nomor`, `supplier_id`)
SELECT `id`, `client_po_id`, `supplier_name`, `supplier_contact`, `supplier_phone`, `supplier_address`, `date`, `expected_date`, `payment_terms`, `notes`, `subtotal`, `tax`, `total`, `status`, `created_by`, `created_at`, `nomor`, `supplier_id` FROM `supplier_pos`;
--> statement-breakpoint
DROP TABLE `supplier_pos`;
--> statement-breakpoint
ALTER TABLE `supplier_pos_baru` RENAME TO `supplier_pos`;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `supplier_pos_nomor_unique` ON `supplier_pos` (`nomor`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `supplier_po_receipts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`supplier_po_id` integer NOT NULL REFERENCES `supplier_pos`(`id`),
	`supplier_po_item_id` integer NOT NULL REFERENCES `supplier_po_items`(`id`),
	`qty` integer NOT NULL,
	`date` integer NOT NULL,
	`note` text,
	`created_by` integer REFERENCES `users`(`id`),
	`created_at` integer
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `supplier_po_receipts_po_idx` ON `supplier_po_receipts` (`supplier_po_id`);
