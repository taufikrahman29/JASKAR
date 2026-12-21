<?php

namespace App\Support;

class JaskarCatalog
{
    public static function categories(): array
    {
        return [
            ['slug' => 'pulsa-digital', 'name' => 'Pulsa & Digital', 'sort_order' => 1],
            ['slug' => 'kebersihan', 'name' => 'Kebersihan', 'sort_order' => 2],
            ['slug' => 'transportasi', 'name' => 'Transportasi', 'sort_order' => 3],
            ['slug' => 'belanja-kuliner', 'name' => 'Belanja & Kuliner', 'sort_order' => 4],
            ['slug' => 'pengiriman', 'name' => 'Pengiriman', 'sort_order' => 5],
            ['slug' => 'kesehatan', 'name' => 'Kesehatan', 'sort_order' => 6],
            ['slug' => 'jasa-angkut', 'name' => 'Jasa Angkut', 'sort_order' => 7],
            ['slug' => 'build-supply', 'name' => 'Build & Supply', 'sort_order' => 8],
        ];
    }

    public static function services(): array
    {
        return [
            [
                'id' => 'srv-pulsa',
                'name' => 'JASKAR PULSA',
                'category' => 'Pulsa & Digital',
                'theme' => 'ice',
                'accentColor' => '#0B63F6',
                'basePrice' => 6000,
                'duration' => '1–5 menit',
                'available' => true,
                'desc' => 'Isi pulsa semua operator, paket data internet, token listrik PLN, dan voucher game lebih mudah.',
                'facilities' => [
                    'Deteksi operator otomatis & format nomor HP/PLN',
                    'Kode transaksi unik & struk pembayaran digital',
                    'Simpan nomor favorit & fitur beli ulang cepat',
                ],
                'terms' => [
                    'Pastikan nomor HP atau ID Pelanggan PLN sudah benar sebelum bayar.',
                    'Transaksi diproses setelah verifikasi pembayaran oleh admin/provider.',
                ],
                'variants' => [
                    ['id' => 'pls-1', 'name' => 'Pulsa Reguler Semua Operator', 'eta' => '1–5 menit'],
                    ['id' => 'pls-2', 'name' => 'Paket Data Internet Harian / Bulanan', 'eta' => '1–5 menit'],
                    ['id' => 'pls-3', 'name' => 'Token Listrik PLN Prabayar', 'eta' => '1–5 menit'],
                ],
            ],
            [
                'id' => 'srv-kebersihan',
                'name' => 'JASA KEBERSIHAN',
                'category' => 'Kebersihan',
                'theme' => 'mint',
                'accentColor' => '#059669',
                'basePrice' => null,
                'duration' => '1–4 jam',
                'available' => true,
                'desc' => 'Layanan kebersihan rumah, kamar mandi, halaman, kos, kantor, hingga pasca-acara — Bersih, Rapi, Nyaman.',
                'facilities' => [
                    'Checklist pekerjaan rapi & dokumentasi sebelum-sesudah',
                    'Pilihan paket Basic, Standard, hingga Premium',
                    'Penjadwalan fleksibel (harian, mingguan, bulanan)',
                ],
                'terms' => [
                    'Harga ditentukan berdasarkan luas & kondisi lokasi setelah estimasi admin.',
                    'Unggah foto kondisi lokasi untuk mempermudah estimasi tim.',
                ],
                'variants' => [
                    ['id' => 'kbr-1', 'name' => 'Paket Basic (Bersih Ringan / 1 Ruangan)', 'eta' => '1–2 jam'],
                    ['id' => 'kbr-2', 'name' => 'Paket Standard (Rumah / Kamar Mandi / Halaman)', 'eta' => '2–3 jam'],
                    ['id' => 'kbr-3', 'name' => 'Paket Premium (Menyeluruh / Pasca-Acara)', 'eta' => '3–4 jam'],
                ],
            ],
            [
                'id' => 'srv-ojek',
                'name' => 'Ojek Lokal Cikancung',
                'category' => 'Transportasi',
                'theme' => 'lavender',
                'accentColor' => '#6D28D9',
                'basePrice' => 10000,
                'duration' => '10–30 menit',
                'available' => true,
                'desc' => 'Antar jemput cepat area desa, stasiun, pasar, dan terminal sekitar Cikancung.',
                'facilities' => [
                    'Helm standar SNI & jas hujan tersedia',
                    'Pengemudi pemuda Karang Taruna terverifikasi',
                    'Antar jemput tepat di titik lokasi rumah',
                ],
                'terms' => [
                    'Berlaku untuk seluruh wilayah Kecamatan Cikancung & stasiun terdekat.',
                    'Konfirmasi jadwal minimal 15 menit sebelum keberangkatan.',
                ],
                'variants' => [
                    ['id' => 'ojk-1', 'name' => 'Rute Dekat (Dalam Desa)', 'eta' => '10 menit'],
                    ['id' => 'ojk-2', 'name' => 'Antar Stasiun Cicalengka / Rancaekek', 'eta' => '25 menit'],
                    ['id' => 'ojk-3', 'name' => 'Pulang Pergi Pasar Cikancung', 'eta' => '30 menit'],
                ],
            ],
            [
                'id' => 'srv-sekolah',
                'name' => 'Antar Jemput Sekolah',
                'category' => 'Transportasi',
                'theme' => 'peach',
                'accentColor' => '#EA580C',
                'basePrice' => 15000,
                'duration' => 'Sesuai jam masuk & pulang',
                'available' => true,
                'desc' => 'Layanan antar jemput pelajar aman dan tepat waktu oleh petugas terpercaya.',
                'facilities' => [
                    'Pengemudi tetap & dikenal lingkungan RW',
                    'Notifikasi saat siswa tiba di sekolah/rumah',
                    'Jadwal fleksibel pagi, siang, atau sore',
                ],
                'terms' => [
                    'Wajib mencantumkan nama sekolah dan jam pulang yang jelas.',
                    'Pembatalan jadwal harian diinformasikan maksimal 1 jam sebelumnya.',
                ],
                'variants' => [
                    ['id' => 'skl-1', 'name' => 'Sekali Jalan (Area Cikancung)', 'eta' => 'Sesuai jadwal'],
                    ['id' => 'skl-2', 'name' => 'Paket Antar & Jemput Harian', 'eta' => 'Pagi & Siang'],
                    ['id' => 'skl-3', 'name' => 'Langganan Mingguan (5 Hari)', 'eta' => 'Senin–Jumat'],
                ],
            ],
            [
                'id' => 'srv-pasar',
                'name' => 'Titip Belanja Pasar',
                'category' => 'Belanja & Kuliner',
                'theme' => 'ice',
                'accentColor' => '#0284C7',
                'basePrice' => 15000,
                'duration' => '30–60 menit',
                'available' => true,
                'desc' => 'Belanja sayur segar, lauk, dan sembako harian langsung dari Pasar Cikancung.',
                'facilities' => [
                    'Foto bukti struk & kondisi barang belanjaan',
                    'Pemilihan bahan segar sesuai permintaan',
                    'Antar langsung sampai depan pintu rumah',
                ],
                'terms' => [
                    'Daftar belanjaan dicantumkan jelas pada kolom keperluan.',
                    'Dana belanja dapat dibayar COD atau konfirmasi via admin.',
                ],
                'variants' => [
                    ['id' => 'psr-1', 'name' => 'Belanja Harian (Maks 5 Item)', 'eta' => '30–45 menit'],
                    ['id' => 'psr-2', 'name' => 'Belanja Mingguan / Stok Dapur', 'eta' => '60 menit'],
                    ['id' => 'psr-3', 'name' => 'Belanja Grosir Warung', 'eta' => '1–2 jam'],
                ],
            ],
            [
                'id' => 'srv-kuliner',
                'name' => 'Pesan Antar Kuliner',
                'category' => 'Belanja & Kuliner',
                'theme' => 'mint',
                'accentColor' => '#059669',
                'basePrice' => 12000,
                'duration' => '20–45 menit',
                'available' => true,
                'desc' => 'Antar makanan warung, jajanan sore, dan produk kuliner UMKM warga tanpa antre.',
                'facilities' => [
                    'Tas pengantaran higienis & rapi',
                    'Bisa titip antre di warung favorit warga',
                    'Mendukung pelapak & UMKM Kecamatan Cikancung',
                ],
                'terms' => [
                    'Sebutkan nama warung/penjual dan menu yang dipesan.',
                    'Jika menu habis, petugas akan menghubungi Anda terlebih dahulu.',
                ],
                'variants' => [
                    ['id' => 'kul-1', 'name' => 'Antar Kuliner 1 Lokasi Warung', 'eta' => '20–30 menit'],
                    ['id' => 'kul-2', 'name' => 'Antar Pesanan Katering / Nasi Box', 'eta' => '45 menit'],
                    ['id' => 'kul-3', 'name' => 'Beli & Antar Minuman / Takjil', 'eta' => '25 menit'],
                ],
            ],
            [
                'id' => 'srv-dokumen',
                'name' => 'Kirim Dokumen & Paket',
                'category' => 'Pengiriman',
                'theme' => 'rose',
                'accentColor' => '#E11D48',
                'basePrice' => 12000,
                'duration' => '20–60 menit',
                'available' => true,
                'desc' => 'Kurir kilat lokal antar surat, berkas desa, atau paket kecil antar RW dan desa.',
                'facilities' => [
                    'Serah terima aman dengan dokumentasi foto',
                    'Pelacakan status langsung via nomor tiket',
                    'Bisa antar ke kantor desa atau agen ekspedisi',
                ],
                'terms' => [
                    'Tidak menerima pengiriman barang terlarang atau mudah meledak.',
                    'Cantumkan nama & nomor penerima di alamat tujuan.',
                ],
                'variants' => [
                    ['id' => 'dok-1', 'name' => 'Kirim Berkas / Undangan Kilat', 'eta' => '20 menit'],
                    ['id' => 'dok-2', 'name' => 'Antar Paket ke Ekspedisi / Agen', 'eta' => '30 menit'],
                    ['id' => 'dok-3', 'name' => 'Kurir Multi-Tujuan (Maks 3 Titik)', 'eta' => '60 menit'],
                ],
            ],
            [
                'id' => 'srv-umkm',
                'name' => 'Kurir UMKM & Toko',
                'category' => 'Pengiriman',
                'theme' => 'amber',
                'accentColor' => '#D97706',
                'basePrice' => 18000,
                'duration' => '20–45 menit',
                'available' => true,
                'desc' => 'Jasa antar pesanan toko online, laundry, dan galon/gas isi ulang ke rumah.',
                'facilities' => [
                    'Angkut galon air & gas LPG sampai dapur',
                    'Layanan pickup & delivery untuk pemilik UMKM',
                    'Laporan selesai langsung ke pelanggan & admin',
                ],
                'terms' => [
                    'Untuk layanan isi ulang, siapkan tabung/galon kosong di lokasi.',
                    'Pengiriman multi-paket UMKM dapat dijadwalkan harian.',
                ],
                'variants' => [
                    ['id' => 'umk-1', 'name' => 'Antar Jemput Laundry Warga', 'eta' => '30 menit'],
                    ['id' => 'umk-2', 'name' => 'Antar Galon / Gas LPG 3kg', 'eta' => '20 menit'],
                    ['id' => 'umk-3', 'name' => 'Pengiriman Harian Toko UMKM', 'eta' => '3–5 paket'],
                ],
            ],
            [
                'id' => 'srv-apotek',
                'name' => 'Tebus Obat & Apotek',
                'category' => 'Kesehatan',
                'theme' => 'lavender',
                'accentColor' => '#6D28D9',
                'basePrice' => 15000,
                'duration' => '25–60 menit',
                'available' => true,
                'desc' => 'Bantuan antre, tebus resep dokter, dan antar vitamin atau obat dari apotek.',
                'facilities' => [
                    'Prioritas penanganan cepat untuk kebutuhan kesehatan',
                    'Foto resep & nota apotek transparan',
                    'Pengantaran langsung ke rumah pasien',
                ],
                'terms' => [
                    'Unggah foto resep dokter atau sebutkan nama obat dengan jelas.',
                    'Obat keras hanya dapat ditebus sesuai resep resmi apotek/dokter.',
                ],
                'variants' => [
                    ['id' => 'apt-1', 'name' => 'Beli Obat Bebas / Vitamin Apotek', 'eta' => '25 menit'],
                    ['id' => 'apt-2', 'name' => 'Antre & Tebus Resep Puskesmas/Klinik', 'eta' => '45–60 menit'],
                    ['id' => 'apt-3', 'name' => 'Antar Alat Kesehatan Ringan', 'eta' => '30 menit'],
                ],
            ],
            [
                'id' => 'srv-lansia',
                'name' => 'Pendampingan Kesehatan',
                'category' => 'Kesehatan',
                'theme' => 'peach',
                'accentColor' => '#EA580C',
                'basePrice' => 35000,
                'duration' => '1–3 jam',
                'available' => true,
                'desc' => 'Antar dan dampingi kontrol lansia ke puskesmas, klinik, atau posyandu warga.',
                'facilities' => [
                    'Petugas sabar, ramah, dan terlatih mendampingi lansia',
                    'Bantu pengambilan nomor antrean & administrasi',
                    'Update berkala kondisi & posisi ke keluarga via WA',
                ],
                'terms' => [
                    'Mohon informasikan kondisi mobilitas dan keperluan kontrol.',
                    'Siapkan kartu identitas/BPJS pasien sebelum petugas tiba.',
                ],
                'variants' => [
                    ['id' => 'lns-1', 'name' => 'Antar Kontrol Puskesmas Cikancung', 'eta' => '2 jam'],
                    ['id' => 'lns-2', 'name' => 'Dampingan Ambil Nomor Antrean', 'eta' => '1–2 jam'],
                    ['id' => 'lns-3', 'name' => 'Antar & Tunggu Klinik Sekitar', 'eta' => '3 jam'],
                ],
            ],
            [
                'id' => 'srv-angkut',
                'name' => 'Angkut Barang & Pindahan',
                'category' => 'Jasa Angkut',
                'theme' => 'ice',
                'accentColor' => '#0284C7',
                'basePrice' => 50000,
                'duration' => '1–3 jam',
                'available' => true,
                'desc' => 'Tenaga angkut perabot rumah, pindahan kos, hingga bongkar muat barang aman.',
                'facilities' => [
                    'Tim tenaga muda Karang Taruna yang kuat & hati-hati',
                    'Opsi tambahan armada pikap untuk pindahan besar',
                    'Bantu penataan ulang perabot di lokasi tujuan',
                ],
                'terms' => [
                    'Unggah foto barang yang akan diangkut untuk estimasi jumlah petugas.',
                    'Pastikan akses jalan menuju lokasi dapat dilalui kendaraan.',
                ],
                'variants' => [
                    ['id' => 'ang-1', 'name' => 'Tenaga Angkut Perabot (2 Orang)', 'eta' => '1–2 jam'],
                    ['id' => 'ang-2', 'name' => 'Angkut Barang Besar + Armada Pikap', 'eta' => '2–3 jam'],
                    ['id' => 'ang-3', 'name' => 'Bantu Tata & Pindah Ruangan', 'eta' => '2 jam'],
                ],
            ],
            [
                'id' => 'srv-lainnya',
                'name' => 'Jasa Lainnya (Custom)',
                'category' => 'Jasa Angkut',
                'theme' => 'lavender',
                'accentColor' => '#7C3AED',
                'basePrice' => null,
                'duration' => 'Sesuai Konfirmasi Admin',
                'available' => true,
                'desc' => 'Ajukan kebutuhan jasa khusus di luar daftar layanan — admin memeriksa, menentukan biaya & petugas.',
                'facilities' => [
                    'Fleksibel untuk kebutuhan mendesak atau khusus warga',
                    'Harga disepakati terlebih dahulu sebelum pekerjaan dimulai',
                    'Petugas ditugaskan hanya setelah persetujuan Admin & Customer',
                ],
                'terms' => [
                    'Permintaan belum dianggap diterima sebelum mendapatkan persetujuan admin.',
                    'Customer menyetujui estimasi harga sebelum petugas bekerja.',
                ],
                'variants' => [
                    ['id' => 'cus-1', 'name' => 'Pengajuan Jasa Khusus (Konfirmasi Admin)', 'eta' => 'Menunggu Admin'],
                ],
            ],
            [
                'id' => 'srv-build',
                'name' => 'Build & Supply Cikancung',
                'category' => 'Build & Supply',
                'theme' => 'amber',
                'accentColor' => '#B45309',
                'basePrice' => 75000,
                'duration' => '2–6 jam',
                'available' => true,
                'desc' => 'Layanan perbaikan ringan rumah, instalasi perlengkapan, dan pengadaan material lokal.',
                'facilities' => [
                    'Tukang & tenaga bantu Karang Taruna berpengalaman',
                    'Bisa sekalian pengadaan material toko bangunan terdekat',
                    'Estimasi biaya transparan sebelum pengerjaan',
                ],
                'terms' => [
                    'Konsultasikan kebutuhan perbaikan atau material via catatan pesanan.',
                ],
                'variants' => [
                    ['id' => 'bld-1', 'name' => 'Perbaikan Ringan & Instalasi Rumah', 'eta' => '2–3 jam'],
                    ['id' => 'bld-2', 'name' => 'Antar & Bongkar Material Bangunan', 'eta' => '1–3 jam'],
                ],
            ],
        ];
    }

    public static function pulsaProducts(): array
    {
        return [
            ['id' => 'p-5', 'category' => 'pulsa', 'name' => 'Pulsa 5.000', 'baseCost' => 5500, 'price' => 6500],
            ['id' => 'p-10', 'category' => 'pulsa', 'name' => 'Pulsa 10.000', 'baseCost' => 10300, 'price' => 11500],
            ['id' => 'p-20', 'category' => 'pulsa', 'name' => 'Pulsa 20.000', 'baseCost' => 20100, 'price' => 21500],
            ['id' => 'p-25', 'category' => 'pulsa', 'name' => 'Pulsa 25.000', 'baseCost' => 25000, 'price' => 26500],
            ['id' => 'p-50', 'category' => 'pulsa', 'name' => 'Pulsa 50.000', 'baseCost' => 49500, 'price' => 51500],
            ['id' => 'p-100', 'category' => 'pulsa', 'name' => 'Pulsa 100.000', 'baseCost' => 98500, 'price' => 101500],
            ['id' => 'd-3gb', 'category' => 'data', 'name' => 'Data 3 GB / 7 Hari', 'baseCost' => 13500, 'price' => 15500],
            ['id' => 'd-7gb', 'category' => 'data', 'name' => 'Data 7 GB / 30 Hari', 'baseCost' => 27000, 'price' => 30000],
            ['id' => 'd-15gb', 'category' => 'data', 'name' => 'Data 15 GB / 30 Hari', 'baseCost' => 46000, 'price' => 50000],
            ['id' => 'd-30gb', 'category' => 'data', 'name' => 'Data 30 GB / 30 Hari', 'baseCost' => 75000, 'price' => 80000],
            ['id' => 'pln-20', 'category' => 'pln', 'name' => 'Token PLN 20.000', 'baseCost' => 20500, 'price' => 22500],
            ['id' => 'pln-50', 'category' => 'pln', 'name' => 'Token PLN 50.000', 'baseCost' => 50500, 'price' => 52500],
            ['id' => 'pln-100', 'category' => 'pln', 'name' => 'Token PLN 100.000', 'baseCost' => 100500, 'price' => 102500],
            ['id' => 'pln-200', 'category' => 'pln', 'name' => 'Token PLN 200.000', 'baseCost' => 200500, 'price' => 203000],
            ['id' => 'g-ml86', 'category' => 'game', 'name' => 'Mobile Legends 86 Diamonds', 'baseCost' => 19500, 'price' => 22000],
            ['id' => 'g-ff140', 'category' => 'game', 'name' => 'Free Fire 140 Diamonds', 'baseCost' => 18500, 'price' => 21000],
            ['id' => 'g-pubg60', 'category' => 'game', 'name' => 'PUBG Mobile 60 UC', 'baseCost' => 14000, 'price' => 16500],
            ['id' => 't-25', 'category' => 'transfer', 'name' => 'Pulsa Transfer 25.000', 'baseCost' => 23500, 'price' => 25500],
            ['id' => 't-50', 'category' => 'transfer', 'name' => 'Pulsa Transfer 50.000', 'baseCost' => 47000, 'price' => 49500],
        ];
    }
}

