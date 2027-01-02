import type { Panduan } from "@/lib/panduan";

// Panduan modul keuangan: tagihan, pembayaran, kas & pengeluaran, akuntansi.

export const PANDUAN_AKUNTANSI: Panduan = {
  kunci: "akuntansi",
  awalan: ["/accounting"],
  judul: "Akuntansi",
  ringkas: "Menyamakan saldo aplikasi dengan rekening asli, memantau arus kas, dan mengunci buku tiap bulan.",
  fungsi:
    "Semua uang masuk dan keluar otomatis tercatat sebagai jurnal (debit = kredit). Di modul ini Anda mencocokkan saldo tiap rekening dengan rekening koran bank, melihat kesehatan arus kas per bulan, mencatat transaksi kas lain (biaya bank, bunga, pindah dana, modal), lalu menutup buku supaya angka bulan itu tidak bisa diubah lagi.",
  peran: "Admin dan Keuangan. Buka kembali bulan yang sudah ditutup hanya Admin.",
  bagian: [
    {
      judul: "Rekonsiliasi bank (lakukan tiap awal bulan)",
      langkah: [
        "Buka tab Rekonsiliasi bank, pilih bulan yang mau dicek (biasanya bulan lalu).",
        "Di tiap rekening, isi saldo akhir sesuai rekening koran / internet banking pada tanggal terakhir bulan itu, lalu Simpan. Kolom Selisih langsung menunjukkan beda saldo buku dan saldo bank.",
        "Klik Tempel mutasi pada rekening, lalu salin tabel mutasi dari internet banking dan tempel (atau pilih file CSV). Periksa pratinjau, lalu simpan. Aplikasi otomatis mencocokkan mutasi dengan catatan yang nominalnya sama dan tanggalnya berselisih paling lama 3 hari.",
        "Mutasi yang belum cocok muncul di daftar \"Mutasi rekening belum tercatat\". Untuk tiap baris pilih: Pasangkan (kalau sebenarnya sudah tercatat), Pembayaran customer, Pengeluaran, Biaya bank / lainnya, atau Abaikan. Form akan terisi otomatis dari mutasinya.",
        "Cek juga daftar \"Ada di buku, tidak ada di mutasi\": biasanya salah tanggal, salah rekening, atau catatan dobel.",
        "Selesai bila status rekening Cocok: saldo sama dan tidak ada mutasi yang tersisa.",
      ],
    },
    {
      judul: "Menyamakan saldo dengan kondisi sebenarnya",
      langkah: [
        "Bersihkan dulu tagihan yang salah (misalnya penawaran yang tidak sengaja jadi tagihan): di menu Tagihan centang tagihannya, lalu klik Hapus tagihan terpilih.",
        "Catat pembayaran klien dan pengeluaran yang memang belum tercatat.",
        "Di tab Rekonsiliasi bank pilih bulannya, klik Sesuaikan ke saldo aktual. Tanggalnya otomatis hari terakhir bulan itu (misalnya 31 Des 2026).",
        "Isi saldo sebenarnya tiap rekening dari rekening koran. Kolom Selisih menunjukkan bedanya dengan aplikasi. Yang sudah benar boleh dikosongkan.",
        "Isi juga total piutang yang benar (jumlah tagihan klien yang memang belum dibayar) bila masih berbeda setelah tagihan yang salah dihapus.",
        "Modal boleh diisi nilai yang benar. Kalau dikosongkan, semua selisih masuk ke Modal. Kalau diisi, Modal dikoreksi ke nilai itu dan sisa selisih masuk ke Laba ditahan (akumulasi untung/rugi yang belum tercatat).",
        "Klik Simpan penyesuaian. Semua koreksi dicatat sebagai satu jurnal yang selalu seimbang. Saldo rekening koran bulan itu ikut terisi sehingga rekonsiliasi langsung Cocok.",
        "Lanjutkan ke tab Tutup buku untuk mengunci bulan tersebut.",
      ],
    },
    {
      judul: "Transaksi kas lain",
      langkah: [
        "Di tab Rekonsiliasi bank, klik Transaksi kas lain untuk mencatat uang yang bukan pembayaran klien atau pengeluaran biasa.",
        "Pilih jenisnya: biaya administrasi bank, pajak bunga, bunga bank, pindah dana antar rekening, setor modal, penarikan pemilik, atau masuk/keluar lain-lain.",
        "Isi tanggal, rekening, nominal, dan keterangan. Jurnalnya dibuat otomatis.",
      ],
    },
    {
      judul: "Investasi ke klien (return bulanan)",
      langkah: [
        "Buka tab Investasi ke klien, klik Catat investasi. Isi klien, nilai pokok, return per bulan (misalnya 6%), tanggal dana dikirim, dan rekening sumber dana.",
        "Dana itu tercatat sebagai aset Investasi ke klien, bukan biaya, jadi laba tidak berkurang. Saldo rekening berkurang sesuai nominalnya.",
        "Setiap return masuk, klik Terima return pada investasinya. Nominal terisi otomatis (persen × sisa pokok); sesuaikan bila berbeda, pilih rekening dan tanggal masuknya. Dicatat sebagai pendapatan.",
        "Kalau klien mengembalikan dana pokok (sebagian atau semua), klik Pengembalian pokok. Ini bukan pendapatan; sisa pokok berkurang.",
        "Kalau menambah dana, klik Tambah dana. Begitu pokok kembali semua, investasi otomatis ditandai Selesai dan pengingat return berhenti (kalau pengembalian itu dihapus, investasi aktif lagi).",
        "Bukti bayar untuk klien: buka Riwayat investasi, klik ikon kwitansi di baris Return diterima atau Pengembalian pokok, pilih penanda tangan, lalu Lihat kwitansi.",
        "Untuk menagih klien, klik Cetak tagihan, pilih bulannya, lalu Lihat PDF. Tunggakan bulan sebelumnya bisa ikut dicantumkan. Mencetak tagihan tidak mengubah pembukuan; bulan itu otomatis Lunas setelah returnnya dicatat lewat Terima return.",
        "Investasi yang returnnya belum masuk ditandai \"Return kurang N bulan\" dan muncul sebagai tugas di Beranda.",
      ],
    },
    {
      judul: "Arus kas bulanan",
      langkah: [
        "Buka tab Arus kas bulanan untuk melihat 12 bulan terakhir: saldo awal, uang masuk, uang keluar, dan saldo akhir.",
        "Kotak di atas menilai kesehatan kas (Sehat / Waspada / Bahaya) dan perkiraan berapa bulan saldo cukup bila pengeluaran tetap seperti rata-rata 3 bulan terakhir.",
        "Pilih sebuah bulan untuk melihat rincian masuk/keluar per kategori dan per rekening. Pindah dana antar rekening sendiri tidak dihitung sebagai masuk/keluar.",
      ],
    },
    {
      judul: "Tutup buku",
      langkah: [
        "Buka tab Tutup buku dan pilih bulan. Daftar syarat menunjukkan apa yang masih kurang.",
        "Syaratnya: bulannya sudah lewat, bulan sebelumnya sudah ditutup, jurnal seimbang, dan semua rekening berstatus Cocok di rekonsiliasi.",
        "Klik Tutup buku. Setelah itu semua transaksi bertanggal di bulan tersebut dan sebelumnya tidak bisa ditambah, diubah, atau dihapus.",
        "Kalau ternyata perlu koreksi, Admin bisa membuka kembali bulan terakhir yang ditutup dengan menuliskan alasannya (tercatat di log aktivitas).",
      ],
    },
  ],
  tanyaJawab: [
    {
      tanya: "Kenapa saldo di aplikasi beda dengan saldo bank?",
      jawab:
        "Penyebab paling umum: pembayaran klien belum dicatat, pengeluaran belum dicatat atau salah rekening, biaya admin/bunga bank belum dicatat, atau tanggal pembayaran salah. Tempel mutasi bank di tab Rekonsiliasi: semua yang belum tercatat akan terlihat beserta tombol untuk mencatatnya.",
    },
    {
      tanya: "Format mutasi apa yang bisa ditempel?",
      jawab:
        "Tabel dari internet banking atau file CSV Mandiri/BCA. Minimal ada kolom tanggal, keterangan, dan nominal (atau kolom debit/kredit terpisah). Baris yang sama tidak akan masuk dua kali walau ditempel ulang.",
    },
    {
      tanya: "Muncul pesan \"Buku sudah ditutup sampai …\" saat menyimpan.",
      jawab:
        "Tanggal transaksinya jatuh di bulan yang sudah ditutup. Pakai tanggal di bulan yang masih terbuka, atau minta Admin membuka kembali bulan tersebut di tab Tutup buku.",
    },
    {
      tanya: "Tagihan Desember belum dibayar dan jatuh tempo Januari. Boleh tutup buku Desember?",
      jawab:
        "Boleh. Tutup buku hanya mengunci tanggal dan nilai transaksi bulan itu. Tagihannya tetap terbuka sebagai piutang; saat klien membayar di Januari, catat pembayarannya dengan tanggal Januari dan tagihan Desember itu akan lunas.",
    },
    {
      tanya: "Modal awal saya salah / saldo awal tidak bisa disimpan karena harus seimbang.",
      jawab:
        "Di form saldo awal, Modal dihitung otomatis (total aset − utang), jadi selalu seimbang. Untuk membetulkan modal dan piutang yang sekarang, pakai Sesuaikan ke saldo aktual: isi saldo rekening, piutang, dan modal yang benar. Sisa selisihnya masuk ke Laba ditahan.",
    },
    {
      tanya: "Dana investasi ke klien dulu dicatat sebagai pengeluaran. Bagaimana?",
      jawab:
        "Hapus pengeluaran itu di Kas & pengeluaran, lalu catat ulang lewat tab Investasi ke klien dengan tanggal dan rekening yang sama. Dengan begitu dana tersebut menjadi aset, bukan biaya, dan laba tidak terpotong.",
    },
    {
      tanya: "Apakah tutup buku wajib tiap bulan?",
      jawab:
        "Sangat disarankan, paling lambat tanggal 10 bulan berikutnya. Tanpa tutup buku, angka bulan lalu masih bisa berubah kalau ada yang mengedit transaksi lama. Pengingatnya muncul di Beranda.",
    },
  ],
};

export const PANDUAN_KAS: Panduan = {
  kunci: "kas",
  awalan: ["/finance"],
  judul: "Kas & pengeluaran",
  ringkas: "Catat semua uang keluar, ajukan pembelian, dan setujui permintaan pengeluaran.",
  fungsi:
    "Tempat mencatat setiap pengeluaran perusahaan, baik untuk proyek/PO klien maupun untuk kebutuhan kantor (ATK, entertain, transport, pembelian barang). Pengeluaran yang sudah disetujui langsung masuk jurnal dan mengurangi saldo rekening yang dipilih.",
  peran: "Admin dan Keuangan mencatat & menyetujui. Peran lain bisa mengajukan permintaan pengeluaran.",
  bagian: [
    {
      judul: "Mencatat pengeluaran yang sudah dibayar",
      langkah: [
        "Klik Pengeluaran / pembelian.",
        "Pilih jenis kebutuhan dengan tombol cepat (Barang kantor, Entertain, Pembelian barang, Transport, Operasional, Proyek).",
        "Isi keterangan, nominal, tanggal bayar, dan rekening yang dipakai membayar. Proyek, PO klien, dan supplier boleh dikosongkan kalau tidak terkait.",
        "Pilih pajak bila ada (PPN), lampirkan bukti/nota bila perlu, lalu Simpan.",
        "Bila saldo rekening di aplikasi tidak cukup, muncul peringatan. Tetap boleh disimpan bila memang sudah dibayar; biasanya tandanya ada uang masuk yang belum dicatat.",
      ],
    },
    {
      judul: "Mengajukan & menyetujui permintaan",
      langkah: [
        "Sales / manajer proyek: klik Ajukan pembelian, isi kebutuhan dan perkiraan nominal, lalu kirim. Statusnya Menunggu dan belum mengurangi kas.",
        "Keuangan / Admin mendapat notifikasi dan tugas di Beranda.",
        "Pada baris berstatus Menunggu, klik Putuskan: pilih Setujui & bayar (isi rekening dan tanggal bayar) atau Tolak.",
        "Setelah disetujui, pengeluaran masuk jurnal dan arus kas.",
      ],
    },
  ],
  tanyaJawab: [
    {
      tanya: "Kenapa pengeluaran saya tidak mengurangi saldo?",
      jawab: "Hanya pengeluaran berstatus Disetujui yang mengurangi kas. Yang Menunggu atau Ditolak tidak dijurnal.",
    },
    {
      tanya: "Pengeluaran untuk kantor, tidak ada proyeknya. Bagaimana?",
      jawab: "Kosongkan saja proyek, klien, dan PO. Pilih jenis Barang kantor / Entertain / Operasional. Tetap tercatat sebagai biaya operasional.",
    },
    {
      tanya: "Biaya admin bank atau bunga dicatat di mana?",
      jawab: "Di Akuntansi → Rekonsiliasi bank → Transaksi kas lain, bukan di sini.",
    },
    {
      tanya: "Tidak bisa mengubah pengeluaran lama.",
      jawab: "Bulannya kemungkinan sudah ditutup buku. Minta Admin membuka kembali bulan tersebut bila benar-benar perlu koreksi.",
    },
  ],
};
