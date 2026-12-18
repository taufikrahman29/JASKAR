import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'jaskar-data')
  : process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const DB_PATH = path.join(DATA_DIR, 'jaskar.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });

export { IS_VERCEL };

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export { DATA_DIR, UPLOADS_DIR, BACKUPS_DIR, DB_PATH };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'member')),
      display_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      wa_number TEXT NOT NULL,
      unit TEXT DEFAULT '',
      specialty TEXT DEFAULT '',
      village TEXT DEFAULT 'Kecamatan Cikancung',
      avatar_url TEXT DEFAULT '',
      status_avail TEXT DEFAULT 'siap',
      available INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      customer_wa TEXT NOT NULL,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      category TEXT NOT NULL,
      package_id TEXT NOT NULL,
      package_label TEXT NOT NULL,
      village TEXT NOT NULL,
      address TEXT NOT NULL,
      schedule_date TEXT NOT NULL,
      schedule_time TEXT NOT NULL,
      description TEXT NOT NULL,
      notes TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      status TEXT NOT NULL,
      admin_id TEXT DEFAULT '',
      admin_name TEXT DEFAULT '',
      admin_wa TEXT DEFAULT '',
      assigned_member_id TEXT DEFAULT '',
      assigned_member_name TEXT DEFAULT '',
      assigned_member_unit TEXT DEFAULT '',
      assigned_member_phone TEXT DEFAULT '',
      internal_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      note TEXT DEFAULT '',
      actor_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS willingness_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      member_id TEXT NOT NULL,
      response TEXT NOT NULL DEFAULT 'pending' CHECK(response IN ('pending', 'willing', 'declined')),
      note TEXT DEFAULT '',
      requested_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(order_id, member_id),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER UNIQUE NOT NULL,
      ticket_code TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      package_label TEXT NOT NULL,
      assigned_member_id TEXT DEFAULT '',
      assigned_member_name TEXT DEFAULT '',
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT DEFAULT '',
      feedback TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'hidden')),
      admin_reply TEXT DEFAULT '',
      followed_up INTEGER DEFAULT 0,
      moderated_by TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      target_tab TEXT DEFAULT 'pesanan',
      ticket_code TEXT DEFAULT '',
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_threads (
      id TEXT PRIMARY KEY,
      sender TEXT NOT NULL,
      role TEXT NOT NULL,
      unread INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id TEXT NOT NULL,
      sender_type TEXT NOT NULL CHECK(sender_type IN ('me', 'them')),
      text TEXT NOT NULL,
      time_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES chat_threads(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      target_ticket TEXT DEFAULT '',
      detail TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      category TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('approved', 'hidden')),
      source TEXT NOT NULL DEFAULT 'admin',
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bot_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ppob_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_code TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      operator TEXT NOT NULL,
      target_number TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      base_cost INTEGER NOT NULL DEFAULT 0,
      sell_price INTEGER NOT NULL DEFAULT 0,
      margin INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'QRIS',
      status TEXT NOT NULL DEFAULT 'Menunggu Konfirmasi',
      customer_name TEXT DEFAULT '',
      customer_wa TEXT DEFAULT '',
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ppob_favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      target_number TEXT NOT NULL,
      operator TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      customer_wa TEXT NOT NULL,
      service_type TEXT NOT NULL,
      description TEXT NOT NULL,
      address TEXT NOT NULL,
      schedule_date TEXT NOT NULL,
      schedule_time TEXT NOT NULL,
      budget_estimate TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Menunggu Konfirmasi Admin',
      quoted_price INTEGER NOT NULL DEFAULT 0,
      extra_fee INTEGER NOT NULL DEFAULT 0,
      customer_approved INTEGER NOT NULL DEFAULT 0,
      assigned_member_id TEXT DEFAULT '',
      assigned_member_name TEXT DEFAULT '',
      assigned_member_phone TEXT DEFAULT '',
      admin_note TEXT DEFAULT '',
      history_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_code TEXT UNIQUE NOT NULL,
      ref_type TEXT NOT NULL DEFAULT 'order',
      ref_code TEXT NOT NULL,
      service_name TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_wa TEXT DEFAULT '',
      service_fee INTEGER NOT NULL DEFAULT 0,
      extra_fee INTEGER NOT NULL DEFAULT 0,
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      discount INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL DEFAULT 0,
      method TEXT NOT NULL DEFAULT 'CASH',
      status TEXT NOT NULL DEFAULT 'Belum Memilih Pembayaran',
      proof_url TEXT DEFAULT '',
      paid_nominal INTEGER NOT NULL DEFAULT 0,
      admin_note TEXT DEFAULT '',
      cash_received_by TEXT DEFAULT '',
      cash_received_at TEXT DEFAULT '',
      verified_by TEXT DEFAULT '',
      verified_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing jaskar.db
  ensureColumn('users', 'avatar_url', "TEXT DEFAULT ''");
  ensureColumn('users', 'status_avail', "TEXT DEFAULT 'siap'");
  ensureColumn('orders', 'destination', "TEXT DEFAULT ''");
  ensureColumn('orders', 'service_details_json', "TEXT DEFAULT '{}'");
  ensureColumn('orders', 'payment_method', "TEXT DEFAULT 'CASH'");
  ensureColumn('orders', 'payment_status', "TEXT DEFAULT 'Belum Memilih Pembayaran'");
  ensureColumn('orders', 'quoted_price', 'INTEGER DEFAULT 0');
  ensureColumn('orders', 'vehicle_number', "TEXT DEFAULT ''");
  ensureColumn('orders', 'trip_note', "TEXT DEFAULT ''");
  ensureColumn('orders', 'pickup_lat', 'REAL DEFAULT NULL');
  ensureColumn('orders', 'pickup_lng', 'REAL DEFAULT NULL');
  ensureColumn('orders', 'pickup_map_url', "TEXT DEFAULT ''");
  ensureColumn('reviews', 'assigned_member_id', "TEXT DEFAULT ''");
  ensureColumn('reviews', 'assigned_member_name', "TEXT DEFAULT ''");
  ensureColumn('reviews', 'feedback', "TEXT DEFAULT ''");
  ensureColumn('reviews', 'admin_reply', "TEXT DEFAULT ''");
  ensureColumn('reviews', 'followed_up', 'INTEGER DEFAULT 0');

  const revSchema = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'reviews'`)
    .get();
  if (revSchema?.sql && !revSchema.sql.includes("'hidden'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN IMMEDIATE;
      CREATE TABLE reviews_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER UNIQUE NOT NULL,
        ticket_code TEXT UNIQUE NOT NULL,
        customer_name TEXT NOT NULL,
        package_label TEXT NOT NULL,
        assigned_member_id TEXT DEFAULT '',
        assigned_member_name TEXT DEFAULT '',
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT DEFAULT '',
        feedback TEXT DEFAULT '',
        photo_url TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'hidden', 'rejected')),
        admin_reply TEXT DEFAULT '',
        followed_up INTEGER DEFAULT 0,
        moderated_by TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      );
      INSERT INTO reviews_new (
        id, order_id, ticket_code, customer_name, package_label,
        assigned_member_id, assigned_member_name, rating, comment, feedback,
        photo_url, status, admin_reply, followed_up, moderated_by, created_at
      )
      SELECT
        id, order_id, ticket_code, customer_name, package_label,
        assigned_member_id, assigned_member_name, rating, comment, feedback,
        photo_url, status, admin_reply, followed_up, moderated_by, created_at
      FROM reviews;
      DROP TABLE reviews;
      ALTER TABLE reviews_new RENAME TO reviews;
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }
}

export function seedUsersAndThreads() {
  const now = new Date().toISOString();
  const masterAdminPass = process.env.JASKAR_MASTER_PASS || 'Ketuajaskar';
  const adminDefaultPass = process.env.JASKAR_ADMIN_PASS || 'Ketuajaskar';
  const memberDefaultPass = process.env.JASKAR_MEMBER_PASS || 'JaskarAnggota#2026';

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (
      id, username, password_hash, role, display_name, phone, wa_number,
      unit, specialty, village, avatar_url, status_avail, available, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Upsert master hidden admin credentials so kartacikancung26 / Ketuajaskar is always active
  const existingMaster = db
    .prepare(`SELECT id FROM users WHERE username = ?`)
    .get('kartacikancung26');

  if (!existingMaster) {
    insertUser.run(
      'adm-ketua',
      'kartacikancung26',
      hashPassword(masterAdminPass),
      'admin',
      'Ketua Admin JASA KARTA',
      '085320048332',
      '6285320048332',
      'Pengurus Pusat Karang Taruna',
      'Manajemen Layanan, Anggota & Moderasi Ulasan',
      'Kecamatan Cikancung',
      '',
      'siap',
      1,
      now
    );
  }

  const seedAccounts = [
    {
      id: 'adm-ridwan',
      username: 'ridwan',
      pass: adminDefaultPass,
      role: 'admin',
      display_name: 'Ridwan Nur Rohman',
      phone: '085320048332',
      wa_number: '6285320048332',
      unit: 'Admin JASA KARTA',
      specialty: 'Koordinator Layanan & Penugasan',
      village: 'Kecamatan Cikancung',
      status_avail: 'siap',
      available: 1,
    },
    {
      id: 'adm-felipe',
      username: 'felipe',
      pass: adminDefaultPass,
      role: 'admin',
      display_name: 'Felipe Armando Siboro',
      phone: '0895632180100',
      wa_number: '62895632180100',
      unit: 'Admin JASA KARTA',
      specialty: 'Koordinator Operasional & Pelanggan',
      village: 'Kecamatan Cikancung',
      status_avail: 'siap',
      available: 1,
    },
    {
      id: 'mem-dedi',
      username: 'dedi',
      pass: memberDefaultPass,
      role: 'member',
      display_name: 'Kang Dedi Pratama',
      phone: '081322441101',
      wa_number: '6281322441101',
      unit: 'Karang Taruna RW 02',
      specialty: 'Jasa Angkut & Pengiriman',
      village: 'Desa Cikancung',
      status_avail: 'siap',
      available: 1,
    },
    {
      id: 'mem-rizal',
      username: 'rizal',
      pass: memberDefaultPass,
      role: 'member',
      display_name: 'Kang Rizal Fauzi',
      phone: '085291003320',
      wa_number: '6285291003320',
      unit: 'Karang Taruna RW 04',
      specialty: 'Transportasi & Belanja Pasar',
      village: 'Desa Ciluluk',
      status_avail: 'siap',
      available: 1,
    },
    {
      id: 'mem-asep',
      username: 'asep',
      pass: memberDefaultPass,
      role: 'member',
      display_name: 'Kang Asep Hidayat',
      phone: '082118884510',
      wa_number: '6282118884510',
      unit: 'Karang Taruna RW 01',
      specialty: 'Kurir UMKM & Pindahan',
      village: 'Desa Hegarmanah',
      status_avail: 'siap',
      available: 1,
    },
    {
      id: 'mem-rina',
      username: 'rina',
      pass: memberDefaultPass,
      role: 'member',
      display_name: 'Teh Rina Marlina',
      phone: '085720097781',
      wa_number: '6285720097781',
      unit: 'Karang Taruna RW 05',
      specialty: 'Kesehatan & Pendampingan',
      village: 'Desa Mandalasari',
      status_avail: 'siap',
      available: 1,
    },
    {
      id: 'mem-yogi',
      username: 'yogi',
      pass: memberDefaultPass,
      role: 'member',
      display_name: 'Kang Yogi Permana',
      phone: '089655018890',
      wa_number: '6289655018890',
      unit: 'Karang Taruna RW 03',
      specialty: 'Ojek Lokal & Antar Sekolah',
      village: 'Desa Cikasungka',
      status_avail: 'siap',
      available: 1,
    },
  ];

  for (const acc of seedAccounts) {
    insertUser.run(
      acc.id,
      acc.username,
      hashPassword(acc.pass),
      acc.role,
      acc.display_name,
      acc.phone,
      acc.wa_number,
      acc.unit,
      acc.specialty,
      acc.village,
      '',
      acc.status_avail,
      acc.available,
      now
    );
  }

  const threadCount = db.prepare('SELECT COUNT(*) AS cnt FROM chat_threads').get().cnt;
  if (threadCount === 0) {
    const insertThread = db.prepare(
      'INSERT INTO chat_threads (id, sender, role, unread, updated_at) VALUES (?, ?, ?, ?, ?)'
    );
    const insertMsg = db.prepare(
      'INSERT INTO chat_messages (thread_id, sender_type, text, time_label, created_at) VALUES (?, ?, ?, ?, ?)'
    );

    insertThread.run(
      'thr-admin',
      'Admin Karang Taruna Cikancung',
      'Posko Layanan Resmi',
      1,
      now
    );
    insertMsg.run(
      'thr-admin',
      'them',
      'Sampurasun warga Cikancung! Silakan ajukan pesanan lewat formulir atau tanyakan layanan kepada admin Ridwan & Felipe di sini.',
      'Posko',
      now
    );

    insertThread.run(
      'thr-promo',
      'Info Warga JASA KARTA',
      'Informasi Layanan',
      0,
      now
    );
    insertMsg.run(
      'thr-promo',
      'them',
      'Seluruh layanan JASA KARTA Kecamatan Cikancung beroperasi setiap hari pukul 07.00 – 20.00 WIB.',
      'Info',
      now
    );
  }

  // Seed default Bot configuration if not present
  const insertBotCfg = db.prepare(
    `INSERT OR IGNORE INTO bot_config (key, value, updated_at) VALUES (?, ?, ?)`
  );
  insertBotCfg.run('auto_reply_enabled', '1', now);
  insertBotCfg.run('active_duty_admin_id', 'adm-ridwan', now);
  insertBotCfg.run('payment_merchant_name', 'JASA KARTA CIKANCUNG', now);
  insertBotCfg.run('payment_qris_image_url', '', now);
  insertBotCfg.run('payment_qris_enabled', '1', now);
  insertBotCfg.run('payment_cash_enabled', '1', now);
  insertBotCfg.run('bot_name', 'Bot Asisten JASA KARTA', now);
  insertBotCfg.run(
    'welcome_message',
    'Sampurasun! Saya Bot Asisten JASA KARTA Kecamatan Cikancung. Anda bisa cek progres tiket (contoh: JK-2612-0001), melihat 9 layanan kami, rating kepuasan pelanggan, atau hubungi Admin Ridwan & Felipe.',
    now
  );
  insertBotCfg.run(
    'custom_faqs',
    JSON.stringify([
      {
        id: 'bot-faq-1',
        keyword: 'jam buka, operasional, buka jam, kapan',
        answer:
          'Layanan JASA KARTA Kecamatan Cikancung buka setiap hari pukul 07.00 – 20.00 WIB untuk seluruh 9 desa.',
      },
      {
        id: 'bot-faq-2',
        keyword: 'cara pesan, booking, order, pemesanan',
        answer:
          'Pilih layanan di menu Beranda (TEMUKAN LAYANANMU), klik Pesan Sekarang, lengkapi formulir & lokasi desa, lalu kirim untuk mendapatkan Nomor Tiket otomatis.',
      },
    ]),
    now
  );
}

export function generateUniqueTicketCode() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const prefix = `JK-${yy}${mm}-`;

  const row = db
    .prepare(
      `SELECT ticket_code FROM orders WHERE ticket_code LIKE ? ORDER BY id DESC LIMIT 1`
    )
    .get(`${prefix}%`);

  let nextSeq = 1;
  if (row?.ticket_code) {
    const tail = row.ticket_code.slice(prefix.length);
    const parsed = Number.parseInt(tail, 10);
    if (!Number.isNaN(parsed)) nextSeq = parsed + 1;
  }
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}
