-- Daftar supplier, jenis PO klien (pengadaan barang / proyek), dan catatan barang PO mana yang udah dibeli.
-- Cuma nambah tabel & kolom (boleh kosong), data lama gak diubah. PO lama dianggap jenis "proyek".
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `contact_person` text,
  `phone` text,
  `email` text,
  `address` text,
  `notes` text,
  `created_at` integer
);
--> statement-breakpoint
ALTER TABLE `client_pos` ADD `jenis` text DEFAULT 'proyek';
--> statement-breakpoint
ALTER TABLE `supplier_pos` ADD `supplier_id` integer REFERENCES `suppliers`(`id`);
--> statement-breakpoint
ALTER TABLE `supplier_po_items` ADD `client_po_item_id` integer REFERENCES `client_po_items`(`id`);
--> statement-breakpoint
ALTER TABLE `expenses` ADD `supplier_id` integer REFERENCES `suppliers`(`id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `expense_po_items` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `expense_id` integer NOT NULL REFERENCES `expenses`(`id`),
  `client_po_item_id` integer NOT NULL REFERENCES `client_po_items`(`id`),
  `qty` integer NOT NULL
);
