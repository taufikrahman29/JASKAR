<?php

namespace Database\Seeders;

use App\Models\ApplicationSetting;
use App\Models\ChatMessage;
use App\Models\ChatThread;
use App\Models\Driver;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServicePackage;
use App\Models\User;
use App\Support\JaskarCatalog;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['name' => 'super_admin', 'label' => 'Super Admin', 'description' => 'Akses penuh seluruh sistem, pengguna, dan pengaturan'],
            ['name' => 'admin', 'label' => 'Admin', 'description' => 'Manajemen pesanan, layanan, anggota, pembayaran, dan ulasan'],
            ['name' => 'operator', 'label' => 'Operator', 'description' => 'Pemrosesan pesanan harian, PPOB, dan verifikasi dasar'],
            ['name' => 'member', 'label' => 'Anggota', 'description' => 'Petugas Karang Taruna pelaksana layanan lapangan'],
            ['name' => 'driver', 'label' => 'JASKAR Driver', 'description' => 'Mitra pengemudi ojek JASA KARTA'],
            ['name' => 'customer', 'label' => 'Pelanggan', 'description' => 'Warga pengguna layanan JASA KARTA'],
        ];

        $roleModels = [];
        foreach ($roles as $r) {
            $roleModels[$r['name']] = Role::updateOrCreate(['name' => $r['name']], $r);
        }

        $permissions = [
            ['name' => 'manage_users', 'label' => 'Kelola Pengguna & Role', 'module' => 'users'],
            ['name' => 'manage_services', 'label' => 'Kelola Layanan & Harga', 'module' => 'services'],
            ['name' => 'manage_orders', 'label' => 'Kelola Pesanan & Penugasan', 'module' => 'orders'],
            ['name' => 'manage_payments', 'label' => 'Verifikasi Pembayaran', 'module' => 'payments'],
            ['name' => 'manage_reviews', 'label' => 'Moderasi Ulasan', 'module' => 'reviews'],
            ['name' => 'manage_settings', 'label' => 'Pengaturan Aplikasi & Bot', 'module' => 'settings'],
            ['name' => 'view_reports', 'label' => 'Lihat Laporan Transaksi', 'module' => 'reports'],
            ['name' => 'execute_assignments', 'label' => 'Terima & Jalankan Tugas', 'module' => 'member'],
            ['name' => 'create_orders', 'label' => 'Buat Pesanan & Ulasan', 'module' => 'customer'],
        ];

        $permIds = [];
        foreach ($permissions as $p) {
            $perm = Permission::updateOrCreate(['name' => $p['name']], $p);
            $permIds[$p['name']] = $perm->id;
        }

        $roleModels['super_admin']->permissions()->sync(array_values($permIds));
        $roleModels['admin']->permissions()->sync([
            $permIds['manage_services'], $permIds['manage_orders'], $permIds['manage_payments'],
            $permIds['manage_reviews'], $permIds['manage_settings'], $permIds['view_reports'],
        ]);
        $roleModels['operator']->permissions()->sync([
            $permIds['manage_orders'], $permIds['manage_payments'], $permIds['view_reports'],
        ]);
        $roleModels['member']->permissions()->sync([$permIds['execute_assignments']]);
        $roleModels['customer']->permissions()->sync([$permIds['create_orders']]);

        // Seed Categories
        $catMap = [];
        foreach (JaskarCatalog::categories() as $cat) {
            $c = ServiceCategory::updateOrCreate(
                ['slug' => $cat['slug']],
                ['name' => $cat['name'], 'sort_order' => $cat['sort_order'], 'is_active' => true]
            );
            $catMap[$cat['name']] = $c->id;
        }

        // Seed Services & Packages
        foreach (JaskarCatalog::services() as $idx => $srv) {
            $catId = $catMap[$srv['category']] ?? array_values($catMap)[0];
            $service = Service::updateOrCreate(
                ['legacy_id' => $srv['id']],
                [
                    'category_id' => $catId,
                    'category_name' => $srv['category'],
                    'name' => $srv['name'],
                    'theme' => $srv['theme'],
                    'accent_color' => $srv['accentColor'],
                    'base_price' => $srv['basePrice'],
                    'duration' => $srv['duration'],
                    'available' => $srv['available'],
                    'description' => $srv['desc'],
                    'facilities_json' => $srv['facilities'],
                    'terms_json' => $srv['terms'],
                    'sort_order' => $idx + 1,
                ]
            );

            foreach ($srv['variants'] as $var) {
                ServicePackage::updateOrCreate(
                    ['legacy_id' => $var['id']],
                    [
                        'service_id' => $service->id,
                        'name' => $var['name'],
                        'eta' => $var['eta'],
                        'price' => $srv['basePrice'],
                        'is_active' => true,
                    ]
                );
            }
        }

        // Seed Default Admin & Member Users (idempotent)
        $masterPass = env('JASKAR_MASTER_PASS', 'Ketuajaskar');
        $adminPass = env('JASKAR_ADMIN_PASS', 'Ketuajaskar');
        $memberPass = env('JASKAR_MEMBER_PASS', 'JaskarAnggota#2026');

        $defaultUsers = [
            [
                'legacy_id' => 'adm-ketua',
                'username' => 'kartacikancung26',
                'password' => $masterPass,
                'role' => 'admin',
                'display_name' => 'Ketua Admin JASA KARTA',
                'phone' => '085199324870',
                'wa_number' => '6285199324870',
                'unit' => 'Pengurus Pusat Karang Taruna',
                'specialty' => 'Manajemen Layanan, Anggota & Moderasi Ulasan',
                'village' => 'Kecamatan Cikancung',
            ],
            [
                'legacy_id' => 'adm-ridwan',
                'username' => 'ridwan',
                'password' => $adminPass,
                'role' => 'admin',
                'display_name' => 'Ridwan Nur Rohman',
                'phone' => '085199324870',
                'wa_number' => '6285199324870',
                'unit' => 'Admin JASA KARTA',
                'specialty' => 'Koordinator Layanan & Penugasan',
                'village' => 'Kecamatan Cikancung',
            ],
            [
                'legacy_id' => 'adm-felipe',
                'username' => 'felipe',
                'password' => $adminPass,
                'role' => 'admin',
                'display_name' => 'Felipe Armando Siboro',
                'phone' => '085199324870',
                'wa_number' => '6285199324870',
                'unit' => 'Admin JASA KARTA',
                'specialty' => 'Koordinator Operasional & Pelanggan',
                'village' => 'Kecamatan Cikancung',
            ],
            [
                'legacy_id' => 'mem-dedi',
                'username' => 'dedi',
                'password' => $memberPass,
                'role' => 'member',
                'display_name' => 'Kang Dedi Pratama',
                'phone' => '081322441101',
                'wa_number' => '6281322441101',
                'unit' => 'Karang Taruna RW 02',
                'specialty' => 'Jasa Angkut & Pengiriman',
                'village' => 'Desa Cikancung',
            ],
            [
                'legacy_id' => 'mem-rizal',
                'username' => 'rizal',
                'password' => $memberPass,
                'role' => 'member',
                'display_name' => 'Kang Rizal Fauzi',
                'phone' => '085291003320',
                'wa_number' => '6285291003320',
                'unit' => 'Karang Taruna RW 04',
                'specialty' => 'Transportasi & Belanja Pasar',
                'village' => 'Desa Ciluluk',
            ],
            [
                'legacy_id' => 'mem-asep',
                'username' => 'asep',
                'password' => $memberPass,
                'role' => 'member',
                'display_name' => 'Kang Asep Hidayat',
                'phone' => '082118884510',
                'wa_number' => '6282118884510',
                'unit' => 'Karang Taruna RW 01',
                'specialty' => 'Kurir UMKM & Pindahan',
                'village' => 'Desa Hegarmanah',
            ],
            [
                'legacy_id' => 'mem-rina',
                'username' => 'rina',
                'password' => $memberPass,
                'role' => 'member',
                'display_name' => 'Teh Rina Marlina',
                'phone' => '085720097781',
                'wa_number' => '6285720097781',
                'unit' => 'Karang Taruna RW 05',
                'specialty' => 'Kesehatan & Pendampingan',
                'village' => 'Desa Mandalasari',
            ],
            [
                'legacy_id' => 'mem-yogi',
                'username' => 'yogi',
                'password' => $memberPass,
                'role' => 'member',
                'display_name' => 'Kang Yogi Permana',
                'phone' => '089655018890',
                'wa_number' => '6289655018890',
                'unit' => 'Karang Taruna RW 03',
                'specialty' => 'Ojek Lokal & Antar Sekolah',
                'village' => 'Desa Cikasungka',
            ],
        ];

        foreach ($defaultUsers as $u) {
            User::firstOrCreate(
                ['username' => $u['username']],
                [
                    'legacy_id' => $u['legacy_id'],
                    'name' => $u['display_name'],
                    'display_name' => $u['display_name'],
                    'email' => $u['username'] . '@jaskar.local',
                    'password' => Hash::make($u['password']),
                    'role_id' => $roleModels[$u['role']]->id ?? null,
                    'role' => $u['role'],
                    'phone' => $u['phone'],
                    'wa_number' => $u['wa_number'],
                    'unit' => $u['unit'],
                    'specialty' => $u['specialty'],
                    'village' => $u['village'],
                    'avatar_url' => '',
                    'status_avail' => 'siap',
                    'available' => true,
                ]
            );
        }

        // Seed Default Chat Threads
        if (ChatThread::count() === 0) {
            $t1 = ChatThread::create([
                'id' => 'thr-admin',
                'sender' => 'Admin Karang Taruna Cikancung',
                'role' => 'Posko Layanan Resmi',
                'unread' => 1,
            ]);
            ChatMessage::create([
                'thread_id' => $t1->id,
                'sender_type' => 'them',
                'text' => 'Sampurasun warga Cikancung! Silakan ajukan pesanan lewat formulir atau tanyakan layanan kepada admin Ridwan & Felipe di sini.',
                'time_label' => 'Posko',
            ]);

            $t2 = ChatThread::create([
                'id' => 'thr-promo',
                'sender' => 'Info Warga JASA KARTA',
                'role' => 'Informasi Layanan',
                'unread' => 0,
            ]);
            ChatMessage::create([
                'thread_id' => $t2->id,
                'sender_type' => 'them',
                'text' => 'Seluruh layanan JASA KARTA Kecamatan Cikancung beroperasi setiap hari pukul 07.00 – 20.00 WIB.',
                'time_label' => 'Info',
            ]);
        }

        // Seed Default Bot & Payment Config
        $defaultConfigs = [
            'auto_reply_enabled' => '1',
            'active_duty_admin_id' => 'adm-official',
            'admin_duty_schedule' => 'Setiap Hari 07.00 - 20.00 WIB',
            'official_admin_wa' => '6285199324870',
            'official_admin_name' => 'Admin Resmi JASKAR',
            'gps_max_accuracy_meters' => '150',
            'payment_merchant_name' => 'JASA KARTA CIKANCUNG',
            'payment_qris_image_url' => '',
            'payment_qris_enabled' => '0',
            'payment_cash_enabled' => '1',
            'bot_name' => 'Bot Asisten JASA KARTA',
            'welcome_message' => 'Sampurasun! Saya Bot Asisten JASA KARTA Kecamatan Cikancung. Anda bisa cek progres tiket (contoh: JK-2612-0001), melihat 9 layanan kami, rating kepuasan pelanggan, atau hubungi Admin Ridwan & Felipe.',
            'custom_faqs' => json_encode([
                [
                    'id' => 'bot-faq-1',
                    'keyword' => 'jam buka, operasional, buka jam, kapan',
                    'answer' => 'Layanan JASA KARTA Kecamatan Cikancung buka setiap hari pukul 07.00 – 20.00 WIB untuk seluruh 9 desa.',
                ],
                [
                    'id' => 'bot-faq-2',
                    'keyword' => 'cara pesan, booking, order, pemesanan',
                    'answer' => 'Pilih layanan di menu Beranda (TEMUKAN LAYANANMU), klik Pesan Sekarang, lengkapi formulir & lokasi desa, lalu kirim untuk mendapatkan Nomor Tiket otomatis.',
                ],
            ]),
        ];

        foreach ($defaultConfigs as $key => $val) {
            ApplicationSetting::firstOrCreate(['key' => $key], ['value' => $val]);
        }

        // Seed official initial driver account (Drivercikancung1)
        $drvUser = User::firstOrCreate(
            ['username' => 'drivercikancung1'],
            [
                'legacy_id' => 'drv-cikancung1',
                'name' => 'Driver Cikancung 1',
                'display_name' => 'Driver Cikancung 1',
                'email' => 'drivercikancung1@driver.jaskar.local',
                'password' => Hash::make('Drivercikancung1'),
                'role_id' => $roleModels['driver']->id ?? null,
                'role' => 'driver',
                'phone' => '6285199324870',
                'wa_number' => '6285199324870',
                'unit' => 'Motor',
                'specialty' => 'Honda',
                'village' => 'Kecamatan Cikancung',
                'avatar_url' => '',
                'status_avail' => 'offline',
                'available' => true,
            ]
        );
        Driver::firstOrCreate(
            ['user_id' => $drvUser->id],
            [
                'full_name' => 'Driver Cikancung 1',
                'wa_number' => '6285199324870',
                'avatar_url' => '',
                'vehicle_type' => 'Motor',
                'vehicle_brand' => 'Honda',
                'plate_number' => 'D 1001 JSK',
                'is_active' => true,
                'is_online' => false,
                'is_willing' => false,
            ]
        );

        // Seed 38 Karang Taruna Cikancung JASKAR Driver accounts (#1 Ridwan & #6 Felipe already seeded as admin)
        $jaskarBatchDrivers = [
            ['username' => 'yakub', 'name' => 'Muhamad Yakub', 'phone' => '6288971458865'],
            ['username' => 'mridwan', 'name' => 'Muhamad Ridwan', 'phone' => '6281211833380'],
            ['username' => 'rilvan', 'name' => 'Rilvan Fadilah', 'phone' => '6281394769139'],
            ['username' => 'taufik', 'name' => 'Taufik Rahman', 'phone' => '6282214139962'],
            ['username' => 'agil', 'name' => 'Agil Mulyana', 'phone' => '62889404656'],
            ['username' => 'jajang', 'name' => 'Jajang Nurjaman', 'phone' => ''],
            ['username' => 'ahmadrosidin', 'name' => 'Ahmad Rosidin', 'phone' => '6282318628254'],
            ['username' => 'abdulah', 'name' => 'Abdulah Algifari', 'phone' => '6289528262090'],
            ['username' => 'ariindra', 'name' => 'Ari Indra', 'phone' => ''],
            ['username' => 'budimulyadi', 'name' => 'Budi Mulyadi', 'phone' => ''],
            ['username' => 'bayu', 'name' => 'Bayu Moch. Ridwan', 'phone' => '6285157523385'],
            ['username' => 'dadan', 'name' => 'Dadan Dandy', 'phone' => '6288220958099'],
            ['username' => 'jamil', 'name' => 'Muhamad Jamil', 'phone' => ''],
            ['username' => 'yari', 'name' => 'Yari Ardiansyah', 'phone' => '6282117998570'],
            ['username' => 'rafli', 'name' => 'Rafli Ariesta', 'phone' => '628982684144'],
            ['username' => 'rizkifauzan', 'name' => 'Rizki Fauzan', 'phone' => ''],
            ['username' => 'robby', 'name' => 'Robby Riandi', 'phone' => '62882001081778'],
            ['username' => 'yuda', 'name' => 'Yuda Maulana', 'phone' => '6283192217608'],
            ['username' => 'budiburhanudin', 'name' => 'Budi Burhanudin', 'phone' => '628997057607'],
            ['username' => 'asepmuhidin', 'name' => 'Asep Muhidin', 'phone' => ''],
            ['username' => 'lukman', 'name' => 'Lukman Hakim', 'phone' => '6285856781985'],
            ['username' => 'cepdikdik', 'name' => 'Cep Dik Dik P. T', 'phone' => '62896068895'],
            ['username' => 'ayi', 'name' => 'Ayi Saepudin', 'phone' => '6283194692799'],
            ['username' => 'djyusup', 'name' => 'D.J. Yusup', 'phone' => ''],
            ['username' => 'ahmadsolahudin', 'name' => 'Ahmad Solahudin', 'phone' => ''],
            ['username' => 'wilham', 'name' => 'Wilham Rifqi Rifaldy', 'phone' => '628814516820'],
            ['username' => 'iwan', 'name' => 'Iwan Setiawan', 'phone' => ''],
            ['username' => 'nuril', 'name' => 'Nuril Akbar H', 'phone' => '6288218994357'],
            ['username' => 'ujang', 'name' => 'Ujang Saepuloh', 'phone' => '6289656589533'],
            ['username' => 'asephendra', 'name' => 'Asep Hendra Pamungkas', 'phone' => '62895346245897'],
            ['username' => 'suwadi', 'name' => 'Suwadi', 'phone' => '628954266910'],
            ['username' => 'irwandi', 'name' => 'Irwandi Hadiansyah', 'phone' => '6283174874093'],
            ['username' => 'gian', 'name' => 'Gian Permana Putra', 'phone' => ''],
            ['username' => 'popo', 'name' => 'Popo Saprudin', 'phone' => '62895359758295'],
            ['username' => 'obi', 'name' => 'Obi Salam', 'phone' => ''],
            ['username' => 'misbahul', 'name' => 'Misbahul Munir', 'phone' => ''],
            ['username' => 'rafi', 'name' => 'Rafi Cahya Sumirat', 'phone' => '6285871547798'],
            ['username' => 'alfi', 'name' => 'Alfi Nur Rizki', 'phone' => '6288224562911'],
        ];

        $batchPassHash = Hash::make('Jaskar#2026');
        foreach ($jaskarBatchDrivers as $idx => $item) {
            $u = User::firstOrCreate(
                ['username' => $item['username']],
                [
                    'legacy_id' => 'drv-kt-' . ($idx + 1),
                    'name' => $item['name'],
                    'display_name' => $item['name'],
                    'email' => $item['username'] . '@driver.jaskar.local',
                    'password' => $batchPassHash,
                    'role_id' => $roleModels['driver']->id ?? null,
                    'role' => 'driver',
                    'phone' => $item['phone'],
                    'wa_number' => $item['phone'],
                    'unit' => 'Motor',
                    'specialty' => 'Mitra Driver Karang Taruna',
                    'village' => 'Kecamatan Cikancung',
                    'avatar_url' => '',
                    'status_avail' => 'offline',
                    'available' => true,
                ]
            );
            Driver::firstOrCreate(
                ['user_id' => $u->id],
                [
                    'full_name' => $item['name'],
                    'wa_number' => $item['phone'],
                    'avatar_url' => '',
                    'vehicle_type' => 'Motor',
                    'vehicle_brand' => '',
                    'plate_number' => '',
                    'is_active' => true,
                    'is_online' => false,
                    'is_willing' => false,
                ]
            );
        }
    }
}
