export const PROMO_SLIDES = [
  {
    id: 'paket-lengkap',
    title: 'JASA KARTA, Siap Membantu Kebutuhanmu!',
    desc: 'Berbagai layanan praktis dari pemuda Karang Taruna untuk masyarakat Cikancung.',
    cta: 'Lihat Paket',
    action: 'scroll-catalog',
    gradient: 'linear-gradient(125deg, #FF7100 0%, #FF9400 56%, #FFB300 100%)',
  },
  {
    id: 'transportasi-hemat',
    title: 'Ojek & Antar Jemput Cepat Warga!',
    desc: 'Mobilitas harian warga Kecamatan Cikancung cepat, aman, dan ramah di kantong.',
    cta: 'Pesan Sekarang',
    action: 'book-transport',
    gradient: 'linear-gradient(125deg, #0D47A1 0%, #1976D2 58%, #38BDF8 100%)',
  },
  {
    id: 'angkut-barang',
    title: 'Butuh Tenaga Angkut & Pindahan?',
    desc: 'Tim sigap Karang Taruna Kecamatan Cikancung siap bantu angkut barang aman.',
    cta: 'Pesan Jasa',
    action: 'book-angkut',
    gradient: 'linear-gradient(125deg, #059669 0%, #10B981 58%, #34D399 100%)',
  },
];

export const CATEGORY_FILTERS = [
  'Semua Layanan',
  'Transportasi',
  'Belanja & Kuliner',
  'Pengiriman',
  'Kesehatan',
  'Jasa Angkut',
];

export const SERVICES = [
  {
    id: 'srv-ojek',
    name: 'Ojek Lokal Cikancung',
    category: 'Transportasi',
    theme: 'lavender',
    accentColor: '#6D28D9',
    basePrice: 10000,
    duration: '10–30 menit',
    desc: 'Antar jemput cepat area desa, stasiun, pasar, dan terminal sekitar Cikancung.',
    facilities: [
      'Helm standar SNI & jas hujan tersedia',
      'Pengemudi pemuda Karang Taruna terverifikasi',
      'Antar jemput tepat di titik lokasi rumah',
    ],
    terms: [
      'Berlaku untuk seluruh wilayah Kecamatan Cikancung & stasiun terdekat.',
      'Konfirmasi jadwal minimal 15 menit sebelum keberangkatan.',
    ],
    variants: [
      { id: 'ojk-1', name: 'Rute Dekat (Dalam Desa)', eta: '10 menit' },
      { id: 'ojk-2', name: 'Antar Stasiun Cicalengka / Rancaekek', eta: '25 menit' },
      { id: 'ojk-3', name: 'Pulang Pergi Pasar Cikancung', eta: '30 menit' },
    ],
  },
  {
    id: 'srv-sekolah',
    name: 'Antar Jemput Sekolah',
    category: 'Transportasi',
    theme: 'peach',
    accentColor: '#EA580C',
    basePrice: 15000,
    duration: 'Sesuai jam masuk & pulang',
    desc: 'Layanan antar jemput pelajar aman dan tepat waktu oleh petugas terpercaya.',
    facilities: [
      'Pengemudi tetap & dikenal lingkungan RW',
      'Notifikasi saat siswa tiba di sekolah/rumah',
      'Jadwal fleksibel pagi, siang, atau sore',
    ],
    terms: [
      'Wajib mencantumkan nama sekolah dan jam pulang yang jelas.',
      'Pembatalan jadwal harian diinformasikan maksimal 1 jam sebelumnya.',
    ],
    variants: [
      { id: 'skl-1', name: 'Sekali Jalan (Area Cikancung)', eta: 'Sesuai jadwal' },
      { id: 'skl-2', name: 'Paket Antar & Jemput Harian', eta: 'Pagi & Siang' },
      { id: 'skl-3', name: 'Langganan Mingguan (5 Hari)', eta: 'Senin–Jumat' },
    ],
  },
  {
    id: 'srv-pasar',
    name: 'Titip Belanja Pasar',
    category: 'Belanja & Kuliner',
    theme: 'ice',
    accentColor: '#0284C7',
    basePrice: 15000,
    duration: '30–60 menit',
    desc: 'Belanja sayur segar, lauk, dan sembako harian langsung dari Pasar Cikancung.',
    facilities: [
      'Foto bukti struk & kondisi barang belanjaan',
      'Pemilihan bahan segar sesuai permintaan',
      'Antar langsung sampai depan pintu rumah',
    ],
    terms: [
      'Daftar belanjaan dicantumkan jelas pada kolom keperluan.',
      'Dana belanja dapat dibayar COD atau konfirmasi via admin.',
    ],
    variants: [
      { id: 'psr-1', name: 'Belanja Harian (Maks 5 Item)', eta: '30–45 menit' },
      { id: 'psr-2', name: 'Belanja Mingguan / Stok Dapur', eta: '60 menit' },
      { id: 'psr-3', name: 'Belanja Grosir Warung', eta: '1–2 jam' },
    ],
  },
  {
    id: 'srv-kuliner',
    name: 'Pesan Antar Kuliner',
    category: 'Belanja & Kuliner',
    theme: 'mint',
    accentColor: '#059669',
    basePrice: 12000,
    duration: '20–45 menit',
    desc: 'Antar makanan warung, jajanan sore, dan produk kuliner UMKM warga tanpa antre.',
    facilities: [
      'Tas pengantaran higienis & rapi',
      'Bisa titip antre di warung favorit warga',
      'Mendukung pelapak & UMKM Kecamatan Cikancung',
    ],
    terms: [
      'Sebutkan nama warung/penjual dan menu yang dipesan.',
      'Jika menu habis, petugas akan menghubungi Anda terlebih dahulu.',
    ],
    variants: [
      { id: 'kul-1', name: 'Antar Kuliner 1 Lokasi Warung', eta: '20–30 menit' },
      { id: 'kul-2', name: 'Antar Pesanan Katering / Nasi Box', eta: '45 menit' },
      { id: 'kul-3', name: 'Beli & Antar Minuman / Takjil', eta: '25 menit' },
    ],
  },
  {
    id: 'srv-dokumen',
    name: 'Kirim Dokumen & Paket',
    category: 'Pengiriman',
    theme: 'rose',
    accentColor: '#E11D48',
    basePrice: 12000,
    duration: '20–60 menit',
    desc: 'Kurir kilat lokal antar surat, berkas desa, atau paket kecil antar RW dan desa.',
    facilities: [
      'Serah terima aman dengan dokumentasi foto',
      'Pelacakan status langsung via nomor tiket',
      'Bisa antar ke kantor desa atau agen ekspedisi',
    ],
    terms: [
      'Tidak menerima pengiriman barang terlarang atau mudah meledak.',
      'Cantumkan nama & nomor penerima di alamat tujuan.',
    ],
    variants: [
      { id: 'dok-1', name: 'Kirim Berkas / Undangan Kilat', eta: '20 menit' },
      { id: 'dok-2', name: 'Antar Paket ke Ekspedisi / Agen', eta: '30 menit' },
      { id: 'dok-3', name: 'Kurir Multi-Tujuan (Maks 3 Titik)', eta: '60 menit' },
    ],
  },
  {
    id: 'srv-umkm',
    name: 'Kurir UMKM & Toko',
    category: 'Pengiriman',
    theme: 'amber',
    accentColor: '#D97706',
    basePrice: 18000,
    duration: '20–45 menit',
    desc: 'Jasa antar pesanan toko online, laundry, dan galon/gas isi ulang ke rumah.',
    facilities: [
      'Angkut galon air & gas LPG sampai dapur',
      'Layanan pickup & delivery untuk pemilik UMKM',
      'Laporan selesai langsung ke pelanggan & admin',
    ],
    terms: [
      'Untuk layanan isi ulang, siapkan tabung/galon kosong di lokasi.',
      'Pengiriman multi-paket UMKM dapat dijadwalkan harian.',
    ],
    variants: [
      { id: 'umk-1', name: 'Antar Jemput Laundry Warga', eta: '30 menit' },
      { id: 'umk-2', name: 'Antar Galon / Gas LPG 3kg', eta: '20 menit' },
      { id: 'umk-3', name: 'Pengiriman Harian Toko UMKM', eta: '3–5 paket' },
    ],
  },
  {
    id: 'srv-apotek',
    name: 'Tebus Obat & Apotek',
    category: 'Kesehatan',
    theme: 'lavender',
    accentColor: '#6D28D9',
    basePrice: 15000,
    duration: '25–60 menit',
    desc: 'Bantuan antre, tebus resep dokter, dan antar vitamin atau obat dari apotek.',
    facilities: [
      'Prioritas penanganan cepat untuk kebutuhan kesehatan',
      'Foto resep & nota apotek transparan',
      'Pengantaran langsung ke rumah pasien',
    ],
    terms: [
      'Unggah foto resep dokter atau sebutkan nama obat dengan jelas.',
      'Obat keras hanya dapat ditebus sesuai resep resmi apotek/dokter.',
    ],
    variants: [
      { id: 'apt-1', name: 'Beli Obat Bebas / Vitamin Apotek', eta: '25 menit' },
      { id: 'apt-2', name: 'Antre & Tebus Resep Puskesmas/Klinik', eta: '45–60 menit' },
      { id: 'apt-3', name: 'Antar Alat Kesehatan Ringan', eta: '30 menit' },
    ],
  },
  {
    id: 'srv-lansia',
    name: 'Pendampingan Kesehatan',
    category: 'Kesehatan',
    theme: 'peach',
    accentColor: '#EA580C',
    basePrice: 35000,
    duration: '1–3 jam',
    desc: 'Antar dan dampingi kontrol lansia ke puskesmas, klinik, atau posyandu warga.',
    facilities: [
      'Petugas sabar, ramah, dan terlatih mendampingi lansia',
      'Bantu pengambilan nomor antrean & administrasi',
      'Update berkala kondisi & posisi ke keluarga via WA',
    ],
    terms: [
      'Mohon informasikan kondisi mobilitas dan keperluan kontrol.',
      'Siapkan kartu identitas/BPJS pasien sebelum petugas tiba.',
    ],
    variants: [
      { id: 'lns-1', name: 'Antar Kontrol Puskesmas Cikancung', eta: '2 jam' },
      { id: 'lns-2', name: 'Dampingan Ambil Nomor Antrean', eta: '1–2 jam' },
      { id: 'lns-3', name: 'Antar & Tunggu Klinik Sekitar', eta: '3 jam' },
    ],
  },
  {
    id: 'srv-angkut',
    name: 'Angkut Barang & Pindahan',
    category: 'Jasa Angkut',
    theme: 'ice',
    accentColor: '#0284C7',
    basePrice: 50000,
    duration: '1–3 jam',
    desc: 'Tenaga angkut perabot rumah, pindahan kos, hingga bongkar muat barang aman.',
    facilities: [
      'Tim tenaga muda Karang Taruna yang kuat & hati-hati',
      'Opsi tambahan armada pikap untuk pindahan besar',
      'Bantu penataan ulang perabot di lokasi tujuan',
    ],
    terms: [
      'Unggah foto barang yang akan diangkut untuk estimasi jumlah petugas.',
      'Pastikan akses jalan menuju lokasi dapat dilalui kendaraan.',
    ],
    variants: [
      { id: 'ang-1', name: 'Tenaga Angkut Perabot (2 Orang)', eta: '1–2 jam' },
      { id: 'ang-2', name: 'Angkut Barang Besar + Armada Pikap', eta: '2–3 jam' },
      { id: 'ang-3', name: 'Bantu Tata & Pindah Ruangan', eta: '2 jam' },
    ],
  },
];

export const ADMIN_CONTACTS = [
  {
    id: 'adm-ridwan',
    name: 'Ridwan Nur Rohman',
    phoneDisplay: '085320048332',
    waNumber: '6285320048332',
    role: 'Admin JASA KARTA',
  },
  {
    id: 'adm-felipe',
    name: 'Felipe Armando Siboro',
    phoneDisplay: '0895632180100',
    waNumber: '62895632180100',
    role: 'Admin JASA KARTA',
  },
];

export const ORDER_STATUS_FLOW = [
  'Menunggu Konfirmasi',
  'Mencari Anggota',
  'Anggota Ditugaskan',
  'Sedang Diproses',
  'Selesai',
];

export const TRACKING_STAGES = [
  'Pesanan Masuk',
  'Menunggu Konfirmasi',
  'Mencari Anggota',
  'Anggota Ditugaskan',
  'Sedang Diproses',
  'Selesai',
  'Penilaian Customer',
];

export const FAQS = [
  {
    id: 'faq-1',
    q: 'Bagaimana cara memesan jasa Karang Taruna?',
    a: 'Cari atau pilih kategori di bagian TEMUKAN LAYANANMU, klik Detail atau Pesan Sekarang, isi formulir pemesanan, lalu kirim tiket ke WhatsApp Admin.',
  },
  {
    id: 'faq-2',
    q: 'Area mana saja yang dilayani JASA KARTA?',
    a: 'Seluruh 9 desa di wilayah Kecamatan Cikancung (Cikancung, Cikasungka, Ciluluk, Hegarmanah, Mandalasari, Mekarlaksana, Srirahayu, Tanjunglaya, dan sekitarnya).',
  },
  {
    id: 'faq-3',
    q: 'Bagaimana sistem penugasan anggota?',
    a: 'Setelah pesanan masuk, Admin (Ridwan / Felipe) mencari dan mengonfirmasi anggota Karang Taruna yang menyatakan bersedia, lalu mengirimkan info petugas kepada Anda.',
  },
  {
    id: 'faq-4',
    q: 'Jam operasional petugas pelayanan?',
    a: 'Setiap hari pukul 07.00 – 20.00 WIB. Gunakan nomor tiket Anda untuk melacak progres layanan secara langsung.',
  },
];

export const VILLAGES = [
  'Kecamatan Cikancung',
  'Desa Cikancung',
  'Desa Cikasungka',
  'Desa Ciluluk',
  'Desa Hegarmanah',
  'Desa Mandalasari',
  'Desa Mekarlaksana',
  'Desa Srirahayu',
  'Desa Tanjunglaya',
];
