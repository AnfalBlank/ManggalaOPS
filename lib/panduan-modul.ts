import type { Panduan } from "@/lib/panduan";

// Panduan modul selain Kas & pengeluaran dan Akuntansi (ada di panduan-keuangan.ts).
// Urutan mengikuti menu samping.

const ALUR = "Alur kerja lengkap: Calon klien → Penawaran → Catat PO klien → PO ke supplier → Surat jalan → Tagihan → Pembayaran masuk.";

export const PANDUAN_LAIN: Panduan[] = [
  {
    kunci: "beranda",
    awalan: ["/"],
    judul: "Beranda",
    ringkas: "Ringkasan harian dan daftar hal yang perlu Anda kerjakan hari ini.",
    fungsi:
      "Halaman pertama setelah masuk. Menampilkan daftar tugas sesuai jabatan Anda (Yang perlu dikerjakan), angka penting periode terpilih, alur penjualan, aktivitas terbaru, dan proyek yang sedang berjalan.",
    peran: "Semua jabatan. Angka uang hanya tampil untuk Admin dan Keuangan.",
    bagian: [
      {
        judul: "Cara memakai daftar tugas",
        langkah: [
          "Lihat panel Yang perlu dikerjakan. Tugas diurutkan dari yang paling mendesak; yang berlabel MENDESAK kerjakan lebih dulu.",
          "Klik sebuah tugas untuk langsung membuka halaman yang tepat (tagihan, rekonsiliasi, PO, dan lain-lain).",
          "Tugas dibuat otomatis dari data. Begitu urusannya beres (misalnya tagihan sudah dibayar dan dicatat), tugasnya hilang sendiri. Tidak perlu dicentang.",
          "Klik Lihat semua bila tugasnya lebih dari 6.",
        ],
      },
      {
        judul: "Membaca angka",
        langkah: [
          "Pilih periode di atas: Bulan ini, Bulan lalu, Tahun ini, atau 12 bulan.",
          "Klik kartu angka (Uang masuk, Uang keluar, Piutang, dan lain-lain) untuk membuka rinciannya.",
        ],
      },
    ],
    tanyaJawab: [
      {
        tanya: "Tugas apa saja yang muncul?",
        jawab:
          "Keuangan/Admin: tagihan telat atau segera jatuh tempo, janji bayar klien, PO yang sudah dikirim tapi belum ditagih, utang supplier, permintaan pengeluaran, mutasi bank yang belum tercatat, pembayaran yang belum dicek ke rekening, rekonsiliasi dan tutup buku bulan lalu. Sales: penawaran yang hampir habis masa berlakunya, PO yang perlu dikirim. Manajer proyek: tenggat proyek dan PO yang perlu dikirim.",
      },
      {
        tanya: "Tugas tagihan telat masih muncul padahal klien sudah bayar.",
        jawab: "Pembayarannya belum dicatat. Catat di menu Pembayaran masuk, tugasnya akan hilang.",
      },
    ],
  },
  {
    kunci: "klien",
    awalan: ["/clients"],
    judul: "Klien",
    ringkas: "Data induk klien yang dipakai di semua modul.",
    fungsi:
      "Menyimpan data klien (nama perusahaan, kontak, PIC, nomor HP, email, NPWP, alamat). Data ini dipakai otomatis oleh calon klien, penawaran, proyek, tagihan, pembayaran, dan pengingat WhatsApp.",
    peran: "Semua bisa melihat. Tambah/ubah: Admin dan Sales. Hapus: Admin.",
    bagian: [
      {
        judul: "Menambah atau mengubah klien",
        langkah: [
          "Klik Tambah klien, isi nama klien/perusahaan dan data kontak, lalu simpan.",
          "Untuk memperbaiki data, klik Ubah pada baris klien.",
          "Pastikan No. HP benar dan aktif WhatsApp, karena dipakai untuk tombol Ingatkan di Tagihan.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Klien tidak bisa dihapus.", jawab: "Klien itu masih dipakai di penawaran, proyek, atau tagihan. Data yang sudah punya transaksi sengaja tidak bisa dihapus." },
      { tanya: "Muncul error saat menyimpan klien.", jawab: "Hanya Admin dan Sales yang boleh menambah atau mengubah klien. Minta bantuan salah satunya." },
    ],
  },
  {
    kunci: "calon",
    awalan: ["/leads"],
    judul: "Calon klien",
    ringkas: "Mencatat prospek dari kontak pertama sampai deal.",
    fungsi: "Tempat sales mencatat peluang penjualan, perkiraan nilainya, dan perkembangannya (Baru, Follow up, Negosiasi, Deal, Gagal).",
    peran: "Admin dan Sales.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Klik Tambah calon klien, pilih klien (tambah dulu di menu Klien bila belum ada), isi kebutuhan dan perkiraan nilai.",
          "Ubah status langsung di tabel setiap ada perkembangan.",
          "Bila klien minta harga, klik Buat penawaran. Draf penawaran dibuat; lengkapi detailnya di halaman Penawaran.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Tombol Buat penawaran tidak bisa diklik.", jawab: "Statusnya Gagal. Ubah statusnya dulu bila peluangnya hidup lagi." },
      { tanya: "Apa arti Tingkat deal?", jawab: "Persentase calon klien yang berhasil menjadi Deal dibanding semua calon klien pada periode terpilih." },
    ],
  },
  {
    kunci: "penawaran",
    awalan: ["/quotations"],
    judul: "Penawaran",
    ringkas: "Membuat surat penawaran harga, PDF-nya, dan mencatat PO bila klien setuju.",
    fungsi: `Membuat penawaran harga lengkap dengan modal dan margin per barang, mencetak PDF, dan memantau jawabannya. ${ALUR}`,
    peran: "Admin dan Sales.",
    bagian: [
      {
        judul: "Membuat penawaran",
        langkah: [
          "Klik Buat penawaran, pilih klien, cara bayar (CBD atau Termin), masa berlaku, dan pajak.",
          "Isi barang/jasa: harga jual dan modal. Margin dihitung otomatis; centang bila harga yang diisi sudah termasuk PPN.",
          "Isi surat, syarat, dan penanda tangan sudah terisi otomatis dari Setelan; ubah bila perlu. Klik Simpan penawaran.",
          "Klik Lihat PDF untuk mengunduh dan mengirim ke klien, lalu ubah status menjadi Terkirim.",
        ],
      },
      {
        judul: "Saat klien setuju",
        langkah: [
          "Setelah klien mengirim PO atau kontrak, klik Catat PO klien pada baris penawaran.",
          "Status penawaran otomatis menjadi Diterima dan PO klien terbentuk. Proses berikutnya dilanjutkan di menu PO klien.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Penawaran tidak bisa diubah lagi.", jawab: "Penawaran yang sudah Diterima dikunci supaya sama dengan PO klien." },
      { tanya: "Ada tanda \"Modal belum diisi\".", jawab: "Harga modal barang belum diisi, jadi margin/untung tidak bisa dihitung. Isi lewat Ubah." },
      { tanya: "Bagaimana menghitung harga sebelum membuat penawaran?", jawab: "Pakai menu Kalkulator untung untuk simulasi harga beli, harga jual, dan PPN." },
    ],
  },
  {
    kunci: "kalkulator",
    awalan: ["/calculator"],
    judul: "Kalkulator untung",
    ringkas: "Simulasi untung dan PPN sebelum memasang harga.",
    fungsi: "Menghitung untung bersih, PPN keluaran/masukan, dan arus kas dari harga beli dan harga jual. Tidak memengaruhi data lain.",
    peran: "Semua jabatan.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Isi harga beli dan harga jual, tandai masing-masing apakah sudah termasuk PPN.",
          "Isi jumlah (qty) dan tarif PPN. Hasilnya langsung tampil.",
          "Beri nama lalu klik Simpan estimasi bila ingin dipakai lagi. Estimasi tersimpan ada di Riwayat estimasi.",
          "Klik Mulai baru untuk mengosongkan form.",
        ],
      },
    ],
    tanyaJawab: [{ tanya: "Apakah estimasi otomatis jadi penawaran?", jawab: "Tidak. Kalkulator hanya alat hitung; penawaran tetap dibuat di menu Penawaran." }],
  },
  {
    kunci: "po-klien",
    awalan: ["/po"],
    judul: "PO klien",
    ringkas: "PO atau kontrak dari klien, dan sampai mana tiap PO sudah berjalan.",
    fungsi: `Pusat pengerjaan pesanan klien. Dari satu PO Anda membuat PO ke supplier, surat jalan, tagihan, dan mencatat belanja, lalu melihat untungnya. ${ALUR}`,
    peran: "Semua bisa melihat. Catat PO: Admin, Keuangan, Sales. Tagihan dan belanja: Admin dan Keuangan. Surat jalan: Admin, Sales, Manajer proyek.",
    bagian: [
      {
        judul: "Mencatat PO",
        langkah: [
          "Klik Catat PO klien, pilih penawaran yang disetujui, isi nomor PO dari klien, dan unggah filenya bila ada.",
          "Pilih jenis: Pengadaan barang, Proyek / jasa baru (proyek dibuat otomatis), atau Masuk proyek yang ada.",
        ],
      },
      {
        judul: "Menjalankan PO (buka detail PO)",
        langkah: [
          "Buat PO ke supplier untuk barang yang perlu dibeli. Setelah disimpan sebagai draf, terbitkan di menu PO ke supplier.",
          "Buat surat jalan saat barang dikirim. Boleh kirim sebagian.",
          "Buat tagihan setelah barang terkirim. Boleh ditagih sebagian (termin).",
          "Catat belanja untuk biaya lain terkait PO ini; bagian Belanja & untung menunjukkan untung kotornya.",
          "Setelah semua terkirim dan lunas, status PO menjadi Selesai. Tutup PO bila pesanan dibatalkan atau dianggap selesai.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Apa arti status seperti \"Terkirim, belum ditagih\"?", jawab: "Itu posisi PO saat ini: barang sudah sampai ke klien tapi tagihannya belum dibuat. Status lain menunjukkan langkah berikutnya yang perlu dikerjakan." },
      { tanya: "PO tidak bisa dihapus.", jawab: "Hanya Admin yang bisa menghapus, dan hanya bila PO belum punya surat jalan, tagihan, atau PO supplier." },
    ],
  },
  {
    kunci: "po-supplier",
    awalan: ["/po-supplier"],
    judul: "PO ke supplier",
    ringkas: "Pesanan pembelian ke supplier, barang datang, dan pembayarannya.",
    fungsi: "Membuat PO ke supplier (untuk PO klien, stok, atau kebutuhan kantor), mengirim PDF-nya, mencatat barang yang diterima, dan membayar. Juga tempat mengajukan pembelian di luar PO.",
    peran: "Semua bisa melihat. Buat/ubah: Admin, Keuangan, Sales. Bayar: Admin dan Keuangan. Sales dan Manajer proyek bisa Ajukan pembelian.",
    bagian: [
      {
        judul: "Alur PO supplier",
        langkah: [
          "Klik Buat PO supplier, pilih supplier, isi barang dan harga. PO klien boleh dikosongkan. Tersimpan sebagai Draf.",
          "Klik Terbitkan bila sudah benar. Kirim PDF lewat menu baris (Kirim lewat WhatsApp / email). Lampirkan PDF-nya sendiri di WhatsApp.",
          "Saat barang datang, klik Terima barang dan isi jumlah yang diterima (boleh sebagian).",
          "Klik Bayar untuk mencatat pembayaran ke supplier. Form pengeluaran terbuka sudah terisi.",
        ],
      },
      {
        judul: "Pembelian tanpa PO (kantor, entertain, barang)",
        langkah: [
          "Admin/Keuangan: klik Pengeluaran / pembelian untuk langsung mencatat yang sudah dibayar.",
          "Sales/Manajer proyek: klik Ajukan pembelian. Permintaan masuk ke Keuangan untuk disetujui di menu Kas & pengeluaran.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Salah isi PO yang sudah terbit.", jawab: "Buka menu baris, pilih Kembalikan ke draf, ubah, lalu terbitkan lagi. Bila batal, pilih Batalkan PO." },
      { tanya: "Status bayar belum Lunas padahal sudah transfer.", jawab: "Pembayarannya belum dicatat. Klik Bayar pada PO tersebut." },
    ],
  },
  {
    kunci: "surat-jalan",
    awalan: ["/delivery-orders"],
    judul: "Surat jalan",
    ringkas: "Surat jalan pengiriman barang ke klien.",
    fungsi: "Membuat dan memantau surat jalan: penerima, alamat kirim, barang, kendaraan, dan sopir. PDF-nya dibawa saat pengiriman. Surat jalan juga bisa dibuat dari detail PO klien atau dari Tagihan.",
    peran: "Semua bisa melihat. Buat/ubah: Admin, Sales, Manajer proyek.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Sebaiknya buat dari detail PO klien (Buat surat jalan) supaya sisa barang terhitung otomatis.",
          "Bila membuat dari sini, klik Buat surat jalan, pilih klien, isi penerima, alamat, dan barang.",
          "Klik Lihat PDF untuk dicetak dan dibawa sopir.",
          "Ubah status: Dalam pengiriman saat berangkat, Terkirim saat diterima klien.",
        ],
      },
    ],
    tanyaJawab: [{ tanya: "Kenapa PO masih \"Dikirim sebagian\"?", jawab: "Jumlah barang di surat jalan belum menutup semua barang di PO. Buat surat jalan lagi untuk sisanya." }],
  },
  {
    kunci: "supplier",
    awalan: ["/suppliers"],
    judul: "Supplier",
    ringkas: "Data induk supplier dan toko.",
    fungsi: "Menyimpan data supplier (kontak, telepon, email, alamat). Dipakai otomatis saat membuat PO ke supplier dan saat mengirim PO lewat WhatsApp/email. Tabel juga menunjukkan jumlah PO dan total belanja per supplier.",
    peran: "Admin, Keuangan, Sales. Hapus: Admin dan Keuangan.",
    bagian: [{ judul: "Cara pakai", langkah: ["Klik Tambah supplier, isi minimal nama supplier/toko, lalu simpan.", "Lengkapi telepon dan email supaya PO bisa langsung dikirim."] }],
    tanyaJawab: [{ tanya: "Supplier tidak bisa dihapus.", jawab: "Supplier yang sudah pernah dipakai di PO tidak bisa dihapus, supaya riwayat belanja tetap utuh." }],
  },
  {
    kunci: "proyek",
    awalan: ["/projects"],
    judul: "Proyek",
    ringkas: "Memantau proyek yang berjalan, progres, dan tenggatnya.",
    fungsi: "Mencatat proyek/jasa untuk klien beserta nilai kontrak, progres, dan tenggat. Proyek juga dibuat otomatis saat mencatat PO klien jenis Proyek / jasa baru.",
    peran: "Admin, Sales, Manajer proyek. Ringkasan uang di detail proyek hanya untuk Admin dan Keuangan.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Klik Proyek baru, pilih klien, isi nama, nilai kontrak, dan tenggat.",
          "Perbarui Progres (%) secara berkala lewat Ubah.",
          "Ubah status menjadi Selesai bila proyek rampung, atau Ditunda bila berhenti sementara.",
          "Klik Detail untuk melihat penawaran, tagihan, dan pembayaran yang terkait.",
        ],
      },
    ],
    tanyaJawab: [{ tanya: "Proyek 100% tapi masih muncul di tugas Beranda.", jawab: "Statusnya masih Berjalan. Ubah menjadi Selesai." }],
  },
  {
    kunci: "tagihan",
    awalan: ["/invoices"],
    judul: "Tagihan",
    ringkas: "Menagih klien dan memantau yang belum dibayar.",
    fungsi: "Membuat tagihan (invoice) dan PDF-nya, mengatur jadwal termin, mencatat hasil penagihan dan janji bayar klien, serta mengirim pengingat WhatsApp.",
    peran: "Admin dan Keuangan.",
    bagian: [
      {
        judul: "Membuat tagihan",
        langkah: [
          "Untuk pesanan yang punya PO, buat tagihan dari detail PO klien supaya tidak tertagih dua kali.",
          "Bila membuat di sini, klik Buat tagihan, isi tanggal terbit, jatuh tempo, barang, dan PPN.",
          "Klik Lihat PDF untuk dikirim ke klien.",
        ],
      },
      {
        judul: "Menagih (follow up)",
        langkah: [
          "Klik Penagihan. Di tab Catatan & janji bayar, tulis hasil menghubungi klien dan tanggal janji bayar bila ada.",
          "Di tab Jadwal termin, atur pembayaran bertahap (misalnya 50/50 atau 30/70).",
          "Klik Ingatkan untuk membuka pesan pengingat WhatsApp yang sudah tersusun, pilih jenis pesannya, lalu Buka di WhatsApp.",
          "Saat uang masuk, catat di menu Pembayaran masuk. Status tagihan berubah otomatis.",
        ],
      },
      {
        judul: "Menghapus tagihan yang salah sekaligus",
        langkah: [
          "Centang kotak di kiri tagihan yang mau dihapus (hanya tagihan yang belum ada pembayarannya). Kotak di judul kolom memilih semua di halaman ini.",
          "Klik Hapus tagihan terpilih, periksa jumlah dan totalnya, lalu konfirmasi.",
          "Tagihan beserta jurnal piutang & pendapatannya hilang. Tagihan yang tidak bisa dihapus (sudah dibayar atau bulannya sudah ditutup buku) dilewati dan disebutkan di pesan.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Tagihan tidak bisa dihapus.", jawab: "Tagihan yang sudah punya pembayaran tidak bisa dihapus. Hapus pembayarannya dulu bila memang salah." },
      { tanya: "Tombol Ingatkan gagal karena nomor HP.", jawab: "Nomor HP klien kosong atau salah. Perbaiki di menu Klien." },
      { tanya: "Tidak bisa mengubah tanggal atau nilai tagihan lama.", jawab: "Bulan tagihan itu sudah ditutup buku. Minta Admin membuka kembali di Akuntansi → Tutup buku bila perlu koreksi." },
    ],
  },
  {
    kunci: "pembayaran",
    awalan: ["/payments"],
    judul: "Pembayaran masuk",
    ringkas: "Mencatat uang masuk dari klien dan mencetak kwitansi.",
    fungsi: "Setiap uang dari klien dicatat di sini: masuk ke rekening mana, tanggal berapa, untuk tagihan apa. Pencatatan otomatis masuk jurnal, melunasi tagihan, dan memperbarui status PO.",
    peran: "Admin dan Keuangan.",
    bagian: [
      {
        judul: "Mencatat pembayaran",
        langkah: [
          "Klik Catat pembayaran, pilih tagihan yang dibayar.",
          "Isi Tanggal uang masuk sesuai tanggal di rekening koran (bukan tanggal mencatat). Ini penting supaya saldo per bulan cocok dengan bank.",
          "Pilih Masuk ke akun sesuai rekening yang menerima (Kas, Mandiri, BCA, dan lain-lain).",
          "Bila klien baru membayar sebagian, pilih Bayar sebagian dan isi nominalnya.",
          "Isi cara bayar dan nomor referensi/bukti transfer, lalu simpan. Kwitansi PDF bisa diunduh dari baris pembayaran.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Muncul peringatan pembayaran dobel.", jawab: "Sudah ada pembayaran dengan nominal sama di hari yang sama untuk tagihan itu. Periksa dulu; lanjutkan hanya bila memang dua pembayaran berbeda." },
      { tanya: "Bagaimana memastikan pembayaran benar-benar masuk rekening?", jawab: "Tempel mutasi bank di Akuntansi → Rekonsiliasi bank. Pembayaran yang cocok dengan mutasi akan tercek otomatis." },
      { tanya: "Salah pilih rekening atau tanggal.", jawab: "Klik Ubah pada baris pembayaran. Tidak bisa bila bulannya sudah ditutup buku." },
    ],
  },
  {
    kunci: "laporan",
    awalan: ["/reports"],
    judul: "Laporan",
    ringkas: "Laporan siap unduh: pengeluaran, penjualan, proyek, pajak, untung per PO.",
    fungsi: "Memilih periode dan filter, lalu mengunduh laporan sebagai PDF, CSV (Excel), atau teks. Isi unduhan selalu sama dengan yang tampil di layar.",
    peran: "Admin dan Keuangan (semua laporan). Manajer proyek: laporan Proyek.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Pilih periode (Bulan ini, Bulan lalu, 3 bulan, Tahun ini, dan lain-lain) dan klien bila perlu.",
          "Pilih laporan: Pengeluaran, Penjualan & tagihan, Proyek, Pajak (PPN), atau Untung/rugi per PO & per proyek.",
          "Klik Unduh PDF, CSV, atau Teks.",
        ],
      },
    ],
    tanyaJawab: [
      { tanya: "Laporan laba rugi, neraca, dan arus kas ada di mana?", jawab: "Di menu Akuntansi." },
      { tanya: "Pengeluaran berstatus Menunggu tidak masuk laporan.", jawab: "Benar. Hanya pengeluaran Disetujui yang dihitung sebagai uang keluar." },
    ],
  },
  {
    kunci: "pengguna",
    awalan: ["/users"],
    judul: "Pengguna",
    ringkas: "Mengatur akun tim dan jabatannya.",
    fungsi: "Menambah akun, mengatur jabatan (Admin, Keuangan, Sales, Manajer proyek), dan mengganti password. Jabatan menentukan menu dan tugas yang tampil untuk tiap orang.",
    peran: "Admin.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Klik Tambah pengguna, isi nama, email, jabatan, dan password (minimal 8 karakter).",
          "Untuk ganti password atau jabatan, klik Ubah. Kosongkan password bila tidak ingin menggantinya.",
          "Hapus akun orang yang sudah keluar; akunnya langsung keluar dari semua perangkat.",
        ],
      },
    ],
    tanyaJawab: [{ tanya: "Apa beda jabatan?", jawab: "Admin: semua menu. Keuangan: tagihan, pembayaran, kas, akuntansi, laporan. Sales: klien, calon klien, penawaran, PO, proyek. Manajer proyek: proyek, PO, surat jalan." }],
  },
  {
    kunci: "log",
    awalan: ["/audit-log"],
    judul: "Log aktivitas",
    ringkas: "Siapa mengubah apa, dan kapan.",
    fungsi: "Catatan 500 aktivitas terakhir: data yang dibuat, diubah, atau dihapus, termasuk login, tutup/buka buku, beserta nama pengguna dan alamat IP.",
    peran: "Admin.",
    bagian: [{ judul: "Cara pakai", langkah: ["Cari berdasarkan nama, aksi, atau IP.", "Saring jenis data (Penawaran, Tagihan, Klien, dan lain-lain).", "Lihat kolom Detail untuk nilai yang berubah."] }],
    tanyaJawab: [{ tanya: "Ada yang menghapus data tanpa izin?", jawab: "Cari jenis data dan kata \"dihapus\" untuk melihat siapa dan kapan." }],
  },
  {
    kunci: "setelan",
    awalan: ["/settings"],
    judul: "Setelan",
    ringkas: "Data perusahaan, nilai bawaan dokumen, dan tanda tangan PDF.",
    fungsi: "Mengatur kop surat semua PDF, PPN bawaan, masa berlaku penawaran, jatuh tempo tagihan, penanda tangan, tanda tangan dan stempel, serta akun jurnal otomatis.",
    peran: "Admin.",
    bagian: [
      {
        judul: "Cara pakai",
        langkah: [
          "Ubah bagian yang diperlukan (Data perusahaan, Penawaran & tagihan, Tanda tangan PDF, Akun jurnal otomatis).",
          "Klik Simpan setelan. Gambar tanda tangan/stempel baru berlaku setelah disimpan.",
          "Perubahan berlaku untuk dokumen yang dibuat atau diunduh sesudahnya.",
        ],
      },
    ],
    tanyaJawab: [{ tanya: "Akun jurnal otomatis sebaiknya diubah?", jawab: "Jangan diubah tanpa berdiskusi dengan bagian keuangan, karena menentukan ke akun mana transaksi dijurnal." }],
  },
  {
    kunci: "notifikasi",
    awalan: ["/notifications"],
    judul: "Notifikasi",
    ringkas: "Riwayat pemberitahuan dari sistem.",
    fungsi: "Daftar 200 notifikasi terakhir sesuai jabatan Anda, misalnya penawaran diterima, tagihan baru, pembayaran masuk, dan permintaan pengeluaran baru.",
    peran: "Semua jabatan.",
    bagian: [{ judul: "Cara pakai", langkah: ["Klik notifikasi untuk membuka datanya.", "Klik Tandai semua sudah dibaca untuk membersihkan penanda baru.", "Ikon lonceng di atas menampilkan notifikasi terbaru."] }],
    tanyaJawab: [],
  },
];
