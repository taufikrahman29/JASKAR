import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import {
  BACKUPS_DIR,
  DB_PATH,
  IS_VERCEL,
  UPLOADS_DIR,
  db,
  generateUniqueTicketCode,
  hashPassword,
  initSchema,
  seedUsersAndThreads,
  verifyPassword,
} from './db.js';
import { ADMIN_CONTACTS, PULSA_PRODUCTS, SERVICES } from '../src/data/mockData.js';

initSchema();
seedUsersAndThreads();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const SESSION_COOKIE = 'jaskar_sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24;
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.JASKAR_SESSION_SECRET ||
  `jaskar-cikancung-2026-${process.env.JASKAR_MASTER_PASS || 'Ketuajaskar'}`;

function createSignedToken(user, expiresAt) {
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, role: user.role, exp: expiresAt }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.uid || !parsed?.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    if (k) map[k] = v;
  }
  return map;
}

function attachUser(req, _res, next) {
  const cookies = parseCookies(req);
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7).trim()
    : '';
  const token = bearer || cookies[SESSION_COOKIE];
  if (!token) {
    req.user = null;
    return next();
  }

  let userRow = null;
  const signed = verifySignedToken(token);
  if (signed) {
    userRow = db
      .prepare(
        `SELECT id, username, role, display_name, phone, wa_number,
                unit, specialty, village, avatar_url, status_avail, available
         FROM users WHERE id = ?`
      )
      .get(signed.uid);
  } else {
    const row = db
      .prepare(
        `SELECT s.token, s.expires_at, u.id, u.username, u.role, u.display_name, u.phone, u.wa_number,
                u.unit, u.specialty, u.village, u.avatar_url, u.status_avail, u.available
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token);

    if (!row || row.expires_at < Date.now()) {
      if (row) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      req.user = null;
      return next();
    }
    userRow = row;
  }

  if (!userRow) {
    req.user = null;
    return next();
  }

  req.user = {
    id: userRow.id,
    username: userRow.username,
    role: userRow.role,
    display_name: userRow.display_name,
    phone: userRow.phone,
    wa_number: userRow.wa_number,
    unit: userRow.unit,
    specialty: userRow.specialty,
    village: userRow.village,
    avatar_url: userRow.avatar_url,
    status_avail: userRow.status_avail || 'siap',
    available: Boolean(userRow.available),
  };
  req.sessionToken = token;
  return next();
}

app.use(attachUser);

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    }
    if (req.user.role !== role) {
      return res.status(403).json({ error: `Akses ditolak. Memerlukan peran ${role}.` });
    }
    return next();
  };
}

function nowTimeLabel() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

function addNotification(title, body, targetTab = 'pesanan', ticketCode = '') {
  try {
    db.prepare(
      `INSERT INTO notifications (title, body, target_tab, ticket_code, is_read, created_at)
       VALUES (?, ?, ?, ?, 0, ?)`
    ).run(title, body, targetTab, ticketCode, new Date().toISOString());
  } catch {
    // non-critical notification write
  }
}

function addAdminChatNote(text) {
  try {
    const now = new Date().toISOString();
    const timeLabel = nowTimeLabel();
    db.prepare(
      `INSERT INTO chat_messages (thread_id, sender_type, text, time_label, created_at)
       VALUES ('thr-admin', 'them', ?, ?, ?)`
    ).run(text, timeLabel, now);
    db.prepare(
      `UPDATE chat_threads SET unread = 1, updated_at = ? WHERE id = 'thr-admin'`
    ).run(now);
  } catch {
    // non-critical chat note write
  }
}

function logActivity(actorId, actorName, action, targetTicket = '', detail = '') {
  try {
    db.prepare(
      `INSERT INTO admin_activity_logs (actor_id, actor_name, action, target_ticket, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(actorId, actorName, action, targetTicket, detail, new Date().toISOString());
  } catch {
    // non-critical audit log write
  }
}

function hydrateOrder(orderRow, includeInternal = false) {
  if (!orderRow) return null;
  const history = db
    .prepare(
      `SELECT id, status, note, actor_name, created_at FROM order_status_history WHERE order_id = ? ORDER BY id ASC`
    )
    .all(orderRow.id);

  const willingness = db
    .prepare(
      `SELECT w.member_id, w.response, w.note, w.requested_by, w.updated_at,
              u.display_name, u.unit, u.specialty, u.phone, u.status_avail, u.available
       FROM willingness_requests w
       JOIN users u ON u.id = w.member_id
       WHERE w.order_id = ?`
    )
    .all(orderRow.id);

  const review = db
    .prepare(
      `SELECT id, ticket_code, customer_name, package_label, assigned_member_id, assigned_member_name,
              rating, comment, feedback, photo_url, status, admin_reply, followed_up, created_at
       FROM reviews WHERE order_id = ?`
    )
    .get(orderRow.id);

  return {
    id: orderRow.id,
    ticketCode: orderRow.ticket_code,
    customerName: orderRow.customer_name,
    customerWa: orderRow.customer_wa,
    serviceId: orderRow.service_id,
    serviceName: orderRow.service_name,
    category: orderRow.category,
    packageId: orderRow.package_id,
    packageLabel: orderRow.package_label,
    village: orderRow.village,
    address: orderRow.address,
    destination: orderRow.destination || '',
    pickupLat: orderRow.pickup_lat ?? null,
    pickupLng: orderRow.pickup_lng ?? null,
    pickupMapUrl: orderRow.pickup_map_url || '',
    serviceDetails: (() => {
      try {
        return JSON.parse(orderRow.service_details_json || '{}');
      } catch {
        return {};
      }
    })(),
    scheduleDate: orderRow.schedule_date,
    scheduleTime: orderRow.schedule_time,
    description: orderRow.description,
    notes: orderRow.notes,
    photoUrl: orderRow.photo_url,
    status: orderRow.status,
    adminId: orderRow.admin_id,
    adminName: orderRow.admin_name,
    adminWa: orderRow.admin_wa,
    assignedMemberId: orderRow.assigned_member_id,
    assignedMemberName: orderRow.assigned_member_name,
    assignedMemberUnit: orderRow.assigned_member_unit,
    assignedMemberPhone: orderRow.assigned_member_phone,
    vehicleNumber: orderRow.vehicle_number || '',
    tripNote: orderRow.trip_note || '',
    internalNotes: includeInternal ? orderRow.internal_notes : undefined,
    paymentMethod: orderRow.payment_method || 'CASH',
    paymentStatus: orderRow.payment_status || 'Belum Memilih Pembayaran',
    quotedPrice: Number(orderRow.quoted_price || 0),
    payment:
      db
        .prepare('SELECT * FROM payments WHERE ref_code = ? ORDER BY id DESC LIMIT 1')
        .get(orderRow.ticket_code) || null,
    createdAt: orderRow.created_at,
    updatedAt: orderRow.updated_at,
    history,
    willingnessRequests: willingness,
    review: review || null,
  };
}

function getPaymentConfig() {
  const rows = db
    .prepare(`SELECT key, value FROM bot_config WHERE key LIKE 'payment_%'`)
    .all();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    merchantName: map.payment_merchant_name || 'JASA KARTA CIKANCUNG',
    qrisImageUrl: map.payment_qris_image_url || '',
    qrisEnabled: map.payment_qris_enabled !== '0',
    cashEnabled: map.payment_cash_enabled !== '0',
  };
}

function hydrateCustomRequest(row) {
  if (!row) return null;
  let history = [];
  try {
    history = JSON.parse(row.history_json || '[]');
  } catch {
    history = [];
  }
  const payment =
    db
      .prepare('SELECT * FROM payments WHERE ref_code = ? ORDER BY id DESC LIMIT 1')
      .get(row.request_code) || null;
  return {
    id: row.id,
    requestCode: row.request_code,
    customerName: row.customer_name,
    customerWa: row.customer_wa,
    serviceType: row.service_type,
    description: row.description,
    address: row.address,
    scheduleDate: row.schedule_date,
    scheduleTime: row.schedule_time,
    budgetEstimate: row.budget_estimate || '',
    photoUrl: row.photo_url || '',
    status: row.status,
    quotedPrice: Number(row.quoted_price || 0),
    extraFee: Number(row.extra_fee || 0),
    customerApproved: Boolean(row.customer_approved),
    assignedMemberId: row.assigned_member_id || '',
    assignedMemberName: row.assigned_member_name || '',
    assignedMemberPhone: row.assigned_member_phone || '',
    adminNote: row.admin_note || '',
    history,
    payment,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/* ==================== SERVICE SATISFACTION & BOT HELPERS ==================== */

function getActiveDutyAdminId() {
  const row = db
    .prepare(`SELECT value FROM bot_config WHERE key = 'active_duty_admin_id'`)
    .get();
  return row?.value || 'adm-ridwan';
}

function getDutyAdminsWithStatus() {
  const activeDutyId = getActiveDutyAdminId();
  const rows = db
    .prepare(
      `SELECT id, display_name, phone, wa_number, specialty, available
       FROM users WHERE role = 'admin' AND id != 'adm-ketua' ORDER BY id DESC`
    )
    .all();

  const activeSessionIds = new Set(
    db
      .prepare(`SELECT user_id FROM sessions WHERE expires_at > ?`)
      .all(Date.now())
      .map((s) => s.user_id)
  );

  return rows
    .map((r) => ({
      id: r.id,
      name: r.display_name,
      phoneDisplay: r.phone,
      waNumber: r.wa_number,
      role: 'Admin JASA KARTA',
      specialty: r.specialty,
      isConnected: activeSessionIds.has(r.id) || activeSessionIds.has('adm-ketua'),
      available: Boolean(r.available),
      isActiveDuty: r.id === activeDutyId,
    }))
    .sort((a, b) => Number(b.isActiveDuty) - Number(a.isActiveDuty));
}

function getBotConfig() {
  const rows = db.prepare('SELECT key, value FROM bot_config').all();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  let customFaqs = [];
  try {
    customFaqs = JSON.parse(map.custom_faqs || '[]');
    if (!Array.isArray(customFaqs)) customFaqs = [];
  } catch {
    customFaqs = [];
  }
  return {
    autoReplyEnabled: map.auto_reply_enabled !== '0',
    botName: map.bot_name || 'Bot Asisten JASA KARTA',
    welcomeMessage:
      map.welcome_message ||
      'Sampurasun! Saya Bot Asisten JASA KARTA Kecamatan Cikancung.',
    customFaqs,
  };
}

function buildSatisfactionAnalytics() {
  const orderReviews = db
    .prepare(
      `SELECT r.*, o.service_id, o.service_name, o.category
       FROM reviews r
       LEFT JOIN orders o ON o.id = r.order_id
       ORDER BY r.id DESC`
    )
    .all();

  const manualRatings = db
    .prepare(`SELECT * FROM service_ratings ORDER BY id DESC`)
    .all();

  const serviceBuckets = new Map();
  for (const srv of SERVICES) {
    serviceBuckets.set(srv.id, {
      serviceId: srv.id,
      serviceName: srv.name,
      category: srv.category,
      accentColor: srv.accentColor,
      totalCount: 0,
      hiddenCount: 0,
      ratingSum: 0,
      avgRating: 0,
      ratingCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });
  }

  const findBucketByMeta = (serviceId, serviceName, packageLabel) => {
    if (serviceId && serviceBuckets.has(serviceId)) {
      return serviceBuckets.get(serviceId);
    }
    const needle = String(serviceName || packageLabel || '').toLowerCase();
    for (const srv of SERVICES) {
      if (needle.includes(srv.name.toLowerCase())) {
        return serviceBuckets.get(srv.id);
      }
    }
    return null;
  };

  const overallRatingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let overallSum = 0;
  let overallTotal = 0;

  const accumulate = (entry, serviceId, serviceName, packageLabel) => {
    const bucket = findBucketByMeta(serviceId, serviceName, packageLabel);
    if (entry.status === 'hidden') {
      if (bucket) bucket.hiddenCount += 1;
      return;
    }
    const r = Number(entry.rating);
    if (r >= 1 && r <= 5) {
      overallRatingCounts[r] += 1;
      overallSum += r;
      overallTotal += 1;
      if (bucket) {
        bucket.ratingCounts[r] += 1;
        bucket.ratingSum += r;
        bucket.totalCount += 1;
      }
    }
  };

  for (const rev of orderReviews) {
    accumulate(rev, rev.service_id, rev.service_name, rev.package_label);
  }
  for (const sr of manualRatings) {
    accumulate(sr, sr.service_id, sr.service_name, sr.service_name);
  }

  const serviceSatisfaction = Array.from(serviceBuckets.values()).map((b) => ({
    serviceId: b.serviceId,
    serviceName: b.serviceName,
    category: b.category,
    accentColor: b.accentColor,
    totalCount: b.totalCount,
    hiddenCount: b.hiddenCount,
    avgRating: b.totalCount > 0 ? Number((b.ratingSum / b.totalCount).toFixed(2)) : 0,
    ratingCounts: b.ratingCounts,
  }));

  const combinedAvgRating =
    overallTotal > 0 ? Number((overallSum / overallTotal).toFixed(2)) : 0;

  return {
    orderReviews,
    manualRatings,
    serviceSatisfaction,
    overallRatingCounts,
    combinedTotal: overallTotal,
    combinedAvgRating,
  };
}

function generateCustomerBotReply(rawText) {
  const text = String(rawText || '').trim();
  const q = text.toLowerCase();
  const cfg = getBotConfig();

  // 1. Check ticket code lookup (e.g. JK-2612-0001)
  const ticketMatch = text.match(/JK-\d{4}-\d{4}/i);
  if (ticketMatch) {
    const code = ticketMatch[0].toUpperCase();
    const ord = db
      .prepare('SELECT * FROM orders WHERE UPPER(ticket_code) = ?')
      .get(code);
    if (ord) {
      return {
        reply: [
          `📋 *Status Tiket ${ord.ticket_code}*`,
          `• Layanan: ${ord.package_label}`,
          `• Status Saat Ini: *${ord.status}*`,
          `• Jadwal: ${ord.schedule_date}, ${ord.schedule_time} WIB`,
          ord.assigned_member_name
            ? `• Petugas: ${ord.assigned_member_name} (${ord.assigned_member_phone})`
            : `• Petugas: Sedang dikoordinasikan oleh Admin`,
        ].join('\n'),
        matchedType: 'ticket',
        ticketCode: ord.ticket_code,
      };
    }
    return {
      reply: `Nomor tiket *${code}* belum ditemukan di sistem. Pastikan format tiket benar atau hubungi Admin Ridwan (085320048332) / Felipe (0895632180100).`,
      matchedType: 'ticket_not_found',
    };
  }

  // 2. Check custom FAQ rules configured by Admin
  for (const faq of cfg.customFaqs) {
    const keywords = String(faq.keyword || '')
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (keywords.some((kw) => q.includes(kw))) {
      return {
        reply: faq.answer,
        matchedType: 'faq',
      };
    }
  }

  // 3. Check specific service queries
  const matchedSrv = SERVICES.find((s) => {
    const words = `${s.name} ${s.category}`.toLowerCase().split(/\s+/);
    return (
      q.includes(s.name.toLowerCase()) ||
      words.some((w) => w.length >= 4 && q.includes(w))
    );
  });
  if (matchedSrv) {
    const { serviceSatisfaction } = buildSatisfactionAnalytics();
    const sat = serviceSatisfaction.find((x) => x.serviceId === matchedSrv.id);
    const ratingInfo =
      sat && sat.totalCount > 0
        ? `⭐ Kepuasan pelanggan: ${sat.avgRating}/5 (${sat.totalCount} penilaian)`
        : '⭐ Layanan resmi Karang Taruna Cikancung';
    return {
      reply: [
        `✅ *${matchedSrv.name}* (${matchedSrv.category})`,
        `${matchedSrv.desc}`,
        `⏱️ Estimasi: ${matchedSrv.duration}`,
        ratingInfo,
        `Klik kartu layanan ini di Beranda untuk melihat paket & mulai pemesanan.`,
      ].join('\n'),
      matchedType: 'service',
    };
  }

  // 4. Satisfaction / Rating queries
  if (
    q.includes('rating') ||
    q.includes('kepuasan') ||
    q.includes('ulasan') ||
    q.includes('bintang')
  ) {
    const { combinedAvgRating, combinedTotal, serviceSatisfaction } =
      buildSatisfactionAnalytics();
    const topServices = [...serviceSatisfaction]
      .filter((s) => s.totalCount > 0)
      .sort((a, b) => b.avgRating - a.avgRating)
      .slice(0, 3);
    const lines = [
      `⭐ *Statistik Kepuasan Pelanggan JASA KARTA*`,
      `Rata-rata keseluruhan: *${combinedAvgRating || 0} / 5.0 ★* (${combinedTotal} penilaian).`,
    ];
    if (topServices.length > 0) {
      lines.push('Layanan dengan rating terbaik:');
      for (const s of topServices) {
        lines.push(`• ${s.serviceName}: ${s.avgRating} ★ (${s.totalCount} ulasan)`);
      }
    }
    return { reply: lines.join('\n'), matchedType: 'satisfaction' };
  }

  // 5. All services list
  if (
    q.includes('layanan') ||
    q.includes('jasa') ||
    q.includes('daftar') ||
    q.includes('menu')
  ) {
    return {
      reply: [
        `📌 *9 Layanan Resmi JASA KARTA Cikancung:*`,
        ...SERVICES.map((s, i) => `${i + 1}. ${s.name} (${s.category})`),
        `\nSilakan ketik nama layanan atau pilih langsung di halaman Beranda.`,
      ].join('\n'),
      matchedType: 'services_list',
    };
  }

  // 6. Admin / WhatsApp queries
  if (
    q.includes('admin') ||
    q.includes('wa') ||
    q.includes('whatsapp') ||
    q.includes('kontak') ||
    q.includes('hubungi')
  ) {
    return {
      reply: [
        `📞 *Kontak Resmi Admin JASA KARTA:*`,
        ...ADMIN_CONTACTS.map((a) => `• ${a.name} — WA ${a.phoneDisplay}`),
        `Operasional setiap hari pukul 07.00 – 20.00 WIB.`,
      ].join('\n'),
      matchedType: 'admin_contacts',
    };
  }

  return {
    reply: cfg.welcomeMessage,
    matchedType: 'welcome',
  };
}

function generateAdminBotReply(rawText) {
  const text = String(rawText || '').trim();
  const q = text.toLowerCase();

  const allOrders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  const allMembers = db
    .prepare(
      `SELECT id, display_name, phone, specialty, village, status_avail
       FROM users WHERE role = 'member' ORDER BY display_name ASC`
    )
    .all();
  const { serviceSatisfaction, combinedAvgRating, combinedTotal, overallRatingCounts } =
    buildSatisfactionAnalytics();

  const pendingOrders = allOrders.filter(
    (o) => o.status === 'Menunggu Konfirmasi' || o.status === 'Pesanan Masuk'
  );
  const activeOrders = allOrders.filter(
    (o) => o.status === 'Mencari Anggota' || o.status === 'Anggota Ditugaskan' || o.status === 'Sedang Diproses'
  );
  const completedOrders = allOrders.filter((o) => o.status === 'Selesai');
  const readyMembers = allMembers.filter((m) => m.status_avail === 'siap');

  // Specific ticket query
  const ticketMatch = text.match(/JK-\d{4}-\d{4}/i);
  if (ticketMatch) {
    const code = ticketMatch[0].toUpperCase();
    const ord = allOrders.find((o) => o.ticket_code.toUpperCase() === code);
    if (!ord) {
      return {
        reply: `Tiket *${code}* tidak ditemukan di database.`,
        actions: [{ label: 'Buka Daftar Pesanan', type: 'nav', target: 'orders' }],
      };
    }
    return {
      reply: [
        `🎫 *Ringkasan Tiket ${ord.ticket_code}*`,
        `• Customer: ${ord.customer_name} (${ord.customer_wa})`,
        `• Layanan: ${ord.package_label}`,
        `• Lokasi: ${ord.village} — ${ord.address}`,
        `• Jadwal: ${ord.schedule_date}, ${ord.schedule_time}`,
        `• Status: *${ord.status}*`,
        ord.assigned_member_name
          ? `• Pelaksana: ${ord.assigned_member_name} (${ord.assigned_member_phone})`
          : `• Pelaksana: Belum ditugaskan`,
      ].join('\n'),
      actions: [{ label: `Kelola ${ord.ticket_code}`, type: 'open_order', orderId: ord.id }],
    };
  }

  // Satisfaction / Rating analysis across all 9 services
  if (
    q.includes('rating') ||
    q.includes('kepuasan') ||
    q.includes('ulasan') ||
    q.includes('bintang') ||
    q.includes('layanan')
  ) {
    const withData = serviceSatisfaction.filter((s) => s.totalCount > 0);
    const noData = serviceSatisfaction.filter((s) => s.totalCount === 0);
    const lines = [
      `⭐ *Analisis Kepuasan Pelanggan (1–5★) Semua 9 Layanan*`,
      `Total Penilaian: *${combinedTotal}* | Rata-rata: *${combinedAvgRating} ★*`,
      `Distribusi: 5★(${overallRatingCounts[5]}) • 4★(${overallRatingCounts[4]}) • 3★(${overallRatingCounts[3]}) • 2★(${overallRatingCounts[2]}) • 1★(${overallRatingCounts[1]})`,
      '',
    ];
    for (const s of serviceSatisfaction) {
      lines.push(
        `• ${s.serviceName}: ${
          s.totalCount > 0 ? `*${s.avgRating} ★* (${s.totalCount} data)` : '_Belum ada penilaian_'
        }`
      );
    }
    if (noData.length > 0 && withData.length >= 0) {
      lines.push(
        `\n💡 Saran Bot: Ada ${noData.length} layanan yang belum memiliki rating kepuasan. Anda bisa langsung menambahkannya di menu Rating & Ulasan.`
      );
    }
    return {
      reply: lines.join('\n'),
      actions: [
        { label: 'Buka Grafik Kepuasan Layanan', type: 'nav', target: 'reviews' },
        { label: '+ Tambah Rating Layanan', type: 'open_add_rating' },
      ],
    };
  }

  // Ready members query
  if (q.includes('anggota') || q.includes('siap') || q.includes('petugas') || q.includes('tim')) {
    const lines = [
      `🟢 *Daftar Anggota Siap Bertugas (${readyMembers.length} dari ${allMembers.length} total):*`,
    ];
    if (readyMembers.length === 0) {
      lines.push('Saat ini belum ada anggota berstatus Siap Bertugas.');
    } else {
      for (const m of readyMembers) {
        lines.push(`• *${m.display_name}* — ${m.specialty} (${m.village}) | WA: ${m.phone}`);
      }
    }
    return {
      reply: lines.join('\n'),
      actions: [{ label: 'Kelola Anggota', type: 'nav', target: 'members' }],
    };
  }

  // WA Template generator
  if (q.includes('template') || q.includes('pesan wa') || q.includes('whatsapp')) {
    const sample = pendingOrders[0] || allOrders[0];
    const ticketText = sample ? sample.ticket_code : 'JK-2612-XXXX';
    const pkgText = sample ? sample.package_label : 'Layanan JASA KARTA';
    const custText = sample ? sample.customer_name : 'Pelanggan';
    const template = `Halo ${custText}, pesanan Anda dengan tiket *${ticketText}* (${pkgText}) sudah kami terima dan sedang kami koordinasikan petugas Karang Taruna Cikancung. Mohon ditunggu ya!`;
    return {
      reply: `✍️ *Template Pesan WhatsApp Siap Kirim:*\n\n"${template}"`,
      copyText: template,
      actions: sample
        ? [{ label: `Kelola ${sample.ticket_code}`, type: 'open_order', orderId: sample.id }]
        : [],
    };
  }

  // Default / Orders summary
  const lines = [
    `📊 *Ringkasan Operasional JASA KARTA Saat Ini:*`,
    `• Total Pesanan: *${allOrders.length}*`,
    `• Menunggu Konfirmasi: *${pendingOrders.length}*`,
    `• Dalam Proses / Penugasan: *${activeOrders.length}*`,
    `• Selesai: *${completedOrders.length}*`,
    `• Anggota Siap Bertugas: *${readyMembers.length}*`,
    `• Kepuasan Pelanggan: *${combinedAvgRating || 0} ★* (${combinedTotal} rating)`,
  ];

  const actions = [];
  if (pendingOrders.length > 0) {
    lines.push('\n⏳ *Pesanan Butuh Konfirmasi Admin:*');
    for (const o of pendingOrders.slice(0, 3)) {
      lines.push(`• ${o.ticket_code} — ${o.customer_name} (${o.package_label})`);
    }
    actions.push({
      label: `Kelola ${pendingOrders[0].ticket_code}`,
      type: 'open_order',
      orderId: pendingOrders[0].id,
    });
  }
  actions.push({ label: 'Lihat Semua Pesanan', type: 'nav', target: 'orders' });

  return {
    reply: lines.join('\n'),
    actions,
  };
}

/* ==================== HEALTH & PUBLIC STATS ==================== */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'JASA KARTA API', timestamp: new Date().toISOString() });
});

app.get('/api/stats', (_req, res) => {
  const totalOrders = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
  const completedOrders = db
    .prepare(`SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Selesai'`)
    .get().cnt;
  const approvedOrderReviews = db
    .prepare(`SELECT COUNT(*) AS cnt FROM reviews WHERE status = 'approved'`)
    .get().cnt;
  const approvedServiceRatings = db
    .prepare(`SELECT COUNT(*) AS cnt FROM service_ratings WHERE status = 'approved'`)
    .get().cnt;
  const activeMembers = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'member' AND status_avail = 'siap'`)
    .get().cnt;

  res.json({
    totalServices: SERVICES.length,
    totalOrders,
    completedOrders,
    approvedReviews: approvedOrderReviews + approvedServiceRatings,
    activeMembers,
  });
});

app.get('/api/admins', (_req, res) => {
  res.json(getDutyAdminsWithStatus());
});

app.patch('/api/admin/duty-admin', requireRole('admin'), (req, res) => {
  const { adminId } = req.body || {};
  const target = db
    .prepare(`SELECT id, display_name, phone, wa_number FROM users WHERE id = ? AND role = 'admin' AND id != 'adm-ketua'`)
    .get(adminId);
  if (!target) {
    return res.status(400).json({ error: 'Admin penanggung jawab tidak valid.' });
  }
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO bot_config (key, value, updated_at) VALUES ('active_duty_admin_id', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(target.id, now);

  logActivity(
    req.user.id,
    req.user.display_name,
    'ATUR_ADMIN_PIKET',
    '',
    `Penanggung jawab harian diatur ke ${target.display_name} (${target.phone})`
  );
  return res.json({
    ok: true,
    activeDutyAdminId: target.id,
    dutyAdmins: getDutyAdminsWithStatus(),
  });
});

/* ==================== AUTHENTICATION ==================== */

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'ID Admin / Username dan password wajib diisi.' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(String(username).trim().toLowerCase());

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'ID atau password salah.' });
  }

  const expiresAt = Date.now() + SESSION_TTL_MS;
  const token = createSignedToken(user, expiresAt);
  const now = new Date().toISOString();

  try {
    db.prepare(
      `INSERT OR REPLACE INTO sessions (token, user_id, role, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`
    ).run(token, user.id, user.role, expiresAt, now);
  } catch {
    // Stateless HMAC token still works even if ephemeral storage is skipped
  }

  logActivity(user.id, user.display_name, 'LOGIN', '', `Login sebagai ${user.role}`);

  const isHttps =
    IS_VERCEL ||
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https';

  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${Math.floor(
      SESSION_TTL_MS / 1000
    )}; SameSite=Lax${isHttps ? '; Secure' : ''}`
  );

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      display_name: user.display_name,
      phone: user.phone,
      wa_number: user.wa_number,
      unit: user.unit,
      specialty: user.specialty,
      village: user.village,
      avatar_url: user.avatar_url,
      status_avail: user.status_avail || 'siap',
      available: Boolean(user.available),
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  if (req.sessionToken) {
    try {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
    } catch {
      // ignore
    }
  }
  const isHttps =
    IS_VERCEL ||
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${isHttps ? '; Secure' : ''}`
  );
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user || null });
});

/* ==================== PHOTO UPLOAD ==================== */

app.post('/api/upload', (req, res) => {
  try {
    const { filename, dataUrl } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'Data foto tidak valid.' });
    }

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Format gambar harus PNG, JPG, atau WebP.' });
    }

    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Ukuran gambar maksimal 5 MB.' });
    }

    const safeBase = String(filename || 'lampiran')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 24);
    const outName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${
      safeBase || 'foto'
    }.${ext}`;

    if (IS_VERCEL && buffer.length <= 2 * 1024 * 1024) {
      return res.status(201).json({ url: dataUrl });
    }

    fs.writeFileSync(path.join(UPLOADS_DIR, outName), buffer);
    return res.status(201).json({ url: `/uploads/${outName}` });
  } catch {
    return res.status(500).json({ error: 'Gagal menyimpan foto di server.' });
  }
});

/* ==================== ORDERS & TRACKING ==================== */

app.get('/api/orders', (req, res) => {
  const { status, ticket, date } = req.query;
  const clauses = [];
  const params = [];

  if (status && status !== 'Semua') {
    clauses.push('status = ?');
    params.push(String(status));
  }
  if (ticket) {
    clauses.push('LOWER(ticket_code) LIKE ?');
    params.push(`%${String(ticket).trim().toLowerCase()}%`);
  }
  if (date) {
    clauses.push('schedule_date = ?');
    params.push(String(date));
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM orders ${where} ORDER BY id DESC`)
    .all(...params);

  const includeInternal = req.user?.role === 'admin';
  res.json(rows.map((r) => hydrateOrder(r, includeInternal)));
});

app.get('/api/orders/track/:ticketCode', (req, res) => {
  const code = String(req.params.ticketCode || '').trim().toUpperCase();
  const row = db
    .prepare('SELECT * FROM orders WHERE UPPER(ticket_code) = ?')
    .get(code);
  if (!row) {
    return res.status(404).json({ error: `Tiket ${code} tidak ditemukan.` });
  }
  return res.json(hydrateOrder(row, req.user?.role === 'admin'));
});

app.post('/api/orders', (req, res) => {
  const {
    customerName,
    customerWa,
    serviceId,
    serviceName,
    category,
    packageId,
    packageLabel,
    village = 'Kecamatan Cikancung',
    address,
    destination = '',
    pickupLat = null,
    pickupLng = null,
    pickupMapUrl = '',
    scheduleDate,
    scheduleTime,
    description,
    notes = '',
    photoUrl = '',
    serviceDetails = {},
    paymentMethod = 'CASH',
    paymentProofUrl = '',
    paidNominal = 0,
    totalAmount = 0,
    preferredAdminId,
  } = req.body || {};

  if (
    !customerName?.trim() ||
    !customerWa?.trim() ||
    !address?.trim() ||
    !category?.trim() ||
    !packageLabel?.trim() ||
    !scheduleDate?.trim() ||
    !scheduleTime?.trim() ||
    !description?.trim()
  ) {
    return res.status(400).json({ error: 'Seluruh kolom wajib (*) harus diisi.' });
  }

  const waDigits = String(customerWa).replace(/\D/g, '');
  if (waDigits.length < 10 || waDigits.length > 15) {
    return res.status(400).json({ error: 'Nomor WhatsApp harus 10–15 digit.' });
  }

  const targetAdminId = preferredAdminId || getActiveDutyAdminId();
  const adminRow =
    db
      .prepare(`SELECT id, display_name, wa_number FROM users WHERE id = ? AND role = 'admin'`)
      .get(targetAdminId) ||
    db
      .prepare(`SELECT id, display_name, wa_number FROM users WHERE id = 'adm-ridwan'`)
      .get();

  const now = new Date().toISOString();

  try {
    db.exec('BEGIN IMMEDIATE;');
    const ticketCode = generateUniqueTicketCode();

    const chosenMethod = paymentMethod === 'QRIS' ? 'QRIS' : 'CASH';
    const initialPayStatus =
      chosenMethod === 'QRIS'
        ? paymentProofUrl
          ? 'Menunggu Verifikasi Admin'
          : 'Menunggu Pembayaran'
        : 'Menunggu Pembayaran Tunai';

    const result = db
      .prepare(
        `INSERT INTO orders (
          ticket_code, customer_name, customer_wa, service_id, service_name,
          category, package_id, package_label, village, address, destination,
          pickup_lat, pickup_lng, pickup_map_url, service_details_json,
          schedule_date, schedule_time, description, notes, photo_url,
          status, admin_id, admin_name, admin_wa, payment_method, payment_status, quoted_price, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ticketCode,
        customerName.trim(),
        customerWa.trim(),
        serviceId || 'srv-ojek',
        serviceName || category.trim(),
        category.trim(),
        packageId || 'pkg-custom',
        packageLabel.trim(),
        String(village || 'Kecamatan Cikancung').trim(),
        address.trim(),
        String(destination || '').trim(),
        pickupLat !== null && pickupLat !== '' ? Number(pickupLat) : null,
        pickupLng !== null && pickupLng !== '' ? Number(pickupLng) : null,
        String(pickupMapUrl || '').trim(),
        JSON.stringify(serviceDetails && typeof serviceDetails === 'object' ? serviceDetails : {}),
        scheduleDate.trim(),
        scheduleTime.trim(),
        description.trim(),
        String(notes || '').trim(),
        String(photoUrl || '').trim(),
        'Menunggu Konfirmasi',
        adminRow?.id || 'adm-ridwan',
        adminRow?.display_name || 'Ridwan Nur Rohman',
        adminRow?.wa_number || '6285320048332',
        chosenMethod,
        initialPayStatus,
        Number(totalAmount || 0),
        now,
        now
      );

    const payNext = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM payments').get().nextId;
    const paySuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const payTxCode = `PAY-${ticketCode.replace('JK-', '')}-${String(payNext).padStart(2, '0')}-${paySuffix}`;
    db.prepare(
      `INSERT INTO payments (
        tx_code, ref_type, ref_code, service_name, customer_name, customer_wa,
        service_fee, total_amount, method, status, proof_url, paid_nominal, created_at, updated_at
      ) VALUES (?, 'order', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      payTxCode,
      ticketCode,
      packageLabel.trim(),
      customerName.trim(),
      customerWa.trim(),
      Number(totalAmount || 0),
      Number(totalAmount || 0),
      chosenMethod,
      initialPayStatus,
      String(paymentProofUrl || '').trim(),
      Number(paidNominal || totalAmount || 0),
      now,
      now
    );

    const orderId = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(orderId, 'Pesanan Masuk', 'Customer mengirim permintaan layanan.', customerName.trim(), now);

    db.prepare(
      `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      orderId,
      'Menunggu Konfirmasi',
      `Menunggu konfirmasi Admin (${adminRow?.display_name || 'JASA KARTA'}).`,
      'Sistem JASA KARTA',
      now
    );

    db.exec('COMMIT;');

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const createdOrder = hydrateOrder(row, false);

    addNotification(
      `Pesanan Baru (${ticketCode})`,
      `${packageLabel.trim()} untuk ${customerName.trim()}${
        destination?.trim() ? ` → ${destination.trim()}` : ''
      } masuk ke Admin ${adminRow?.display_name || 'Ridwan Nur Rohman'}.`,
      'pesanan',
      ticketCode
    );
    addAdminChatNote(
      `Pesanan baru ${ticketCode} (${packageLabel.trim()}) atas nama ${customerName.trim()} di ${village.trim()}${
        destination?.trim() ? ` (Tujuan: ${destination.trim()})` : ''
      } masuk ke Admin Piket ${adminRow?.display_name || 'Ridwan Nur Rohman'}.`
    );

    return res.status(201).json(createdOrder);
  } catch {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore
    }
    return res.status(500).json({ error: 'Gagal menyimpan pesanan ke database.' });
  }
});

app.patch('/api/orders/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

  if (!['Pesanan Masuk', 'Menunggu Konfirmasi', 'Mencari Anggota'].includes(row.status)) {
    return res.status(400).json({ error: 'Pesanan yang sudah ditugaskan/diproses tidak dapat dibatalkan.' });
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE orders SET status = 'Dibatalkan', updated_at = ? WHERE id = ?`).run(now, id);
  db.prepare(
    `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
     VALUES (?, 'Dibatalkan', 'Dibatalkan oleh pelanggan.', ?, ?)`
  ).run(id, row.customer_name, now);

  addNotification(
    `Pesanan ${row.ticket_code} Dibatalkan`,
    `Tiket ${row.ticket_code} telah dibatalkan.`,
    'pesanan',
    row.ticket_code
  );

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return res.json(hydrateOrder(updated, req.user?.role === 'admin'));
});

/* ==================== ADMIN DASHBOARD & MANAGEMENT ==================== */

app.get('/api/admin/dashboard', requireRole('admin'), (req, res) => {
  const {
    status,
    ticket,
    date,
    reviewRating,
    reviewMember,
    reviewPackage,
    reviewTicket,
  } = req.query;

  const clauses = [];
  const params = [];

  if (status && status !== 'Semua') {
    clauses.push('status = ?');
    params.push(String(status));
  }
  if (ticket) {
    clauses.push('LOWER(ticket_code) LIKE ?');
    params.push(`%${String(ticket).trim().toLowerCase()}%`);
  }
  if (date) {
    clauses.push('schedule_date = ?');
    params.push(String(date));
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const allOrders = db.prepare('SELECT * FROM orders').all();
  const filteredRows = db
    .prepare(`SELECT * FROM orders ${where} ORDER BY id DESC`)
    .all(...params);

  const allMembers = db
    .prepare(
      `SELECT id, username, display_name, phone, wa_number, unit, specialty, village, avatar_url, status_avail, available
       FROM users WHERE role = 'member' ORDER BY display_name ASC`
    )
    .all();

  const allReviews = db.prepare('SELECT * FROM reviews ORDER BY id DESC').all();

  // Review filtering
  const revClauses = [];
  const revParams = [];
  if (reviewRating && reviewRating !== 'Semua') {
    revClauses.push('rating = ?');
    revParams.push(Number(reviewRating));
  }
  if (reviewMember && reviewMember !== 'Semua') {
    revClauses.push('LOWER(assigned_member_name) LIKE ?');
    revParams.push(`%${String(reviewMember).trim().toLowerCase()}%`);
  }
  if (reviewPackage && reviewPackage !== 'Semua') {
    revClauses.push('LOWER(package_label) LIKE ?');
    revParams.push(`%${String(reviewPackage).trim().toLowerCase()}%`);
  }
  if (reviewTicket) {
    revClauses.push('LOWER(ticket_code) LIKE ?');
    revParams.push(`%${String(reviewTicket).trim().toLowerCase()}%`);
  }
  const revWhere = revClauses.length ? `WHERE ${revClauses.join(' AND ')}` : '';
  const filteredReviews = db
    .prepare(`SELECT * FROM reviews ${revWhere} ORDER BY id DESC`)
    .all(...revParams);

  const satisfaction = buildSatisfactionAnalytics();

  // Member evaluation metrics
  const memberEvaluations = allMembers.map((m) => {
    const memberRevs = allReviews.filter((r) => r.assigned_member_id === m.id);
    const assignedCount = allOrders.filter((o) => o.assigned_member_id === m.id).length;
    const sum = memberRevs.reduce((acc, r) => acc + r.rating, 0);
    const avg = memberRevs.length > 0 ? Number((sum / memberRevs.length).toFixed(2)) : 0;
    let badge = 'Belum Dinilai';
    if (memberRevs.length > 0) {
      if (avg >= 4.5) badge = 'Pelayanan Terbaik';
      else if (avg >= 3.5) badge = 'Baik';
      else badge = 'Perlu Evaluasi';
    }
    return {
      ...m,
      available: m.status_avail === 'siap',
      assignedCount,
      reviewCount: memberRevs.length,
      avgRating: avg,
      evaluationBadge: badge,
      recentReviews: memberRevs.slice(0, 3),
    };
  });

  const stats = {
    total: allOrders.length,
    waitingConfirmation: allOrders.filter(
      (o) => o.status === 'Menunggu Konfirmasi' || o.status === 'Pesanan Masuk'
    ).length,
    searchingMember: allOrders.filter((o) => o.status === 'Mencari Anggota').length,
    assigned: allOrders.filter((o) => o.status === 'Anggota Ditugaskan').length,
    inProgress: allOrders.filter((o) => o.status === 'Sedang Diproses').length,
    completed: allOrders.filter((o) => o.status === 'Selesai').length,
    cancelled: allOrders.filter((o) => o.status === 'Dibatalkan').length,
    membersAvailable: allMembers.filter((m) => m.status_avail === 'siap').length,
    membersOnDuty: allMembers.filter((m) => m.status_avail === 'bertugas').length,
    totalReviews: satisfaction.combinedTotal,
    orderReviewsCount: allReviews.length,
    avgRating: satisfaction.combinedAvgRating,
    ratingCounts: satisfaction.overallRatingCounts,
  };

  const activityLogs = db
    .prepare(`SELECT * FROM admin_activity_logs ORDER BY id DESC LIMIT 40`)
    .all();

  const unreadNotifications = db
    .prepare('SELECT COUNT(*) AS cnt FROM notifications WHERE is_read = 0')
    .get().cnt;

  const ppobTransactions = db
    .prepare('SELECT * FROM ppob_transactions ORDER BY id DESC LIMIT 100')
    .all();
  const ppobSuccessful = ppobTransactions.filter((t) => t.status === 'Berhasil');
  const ppobSummary = {
    totalTx: ppobTransactions.length,
    pendingCount: ppobTransactions.filter(
      (t) => t.status === 'Menunggu Pembayaran' || t.status === 'Menunggu Konfirmasi' || t.status === 'Sedang Diproses'
    ).length,
    totalOmzet: ppobSuccessful.reduce((acc, t) => acc + Number(t.sell_price || 0), 0),
    totalMargin: ppobSuccessful.reduce((acc, t) => acc + Number(t.margin || 0), 0),
  };

  const customRequests = db
    .prepare('SELECT * FROM custom_requests ORDER BY id DESC LIMIT 100')
    .all()
    .map(hydrateCustomRequest);

  const payments = db
    .prepare('SELECT * FROM payments ORDER BY id DESC LIMIT 150')
    .all();

  const financeSummary = {
    totalTransactions: payments.length,
    qrisTotal: payments
      .filter((p) => p.method === 'QRIS' && p.status === 'Lunas')
      .reduce((acc, p) => acc + Number(p.total_amount || 0), 0),
    cashTotal: payments
      .filter((p) => p.method === 'CASH' && p.status === 'Lunas')
      .reduce((acc, p) => acc + Number(p.total_amount || 0), 0),
    totalRevenue: payments
      .filter((p) => p.status === 'Lunas')
      .reduce((acc, p) => acc + Number(p.total_amount || 0), 0),
    unverifiedCount: payments.filter(
      (p) =>
        p.status === 'Menunggu Verifikasi Admin' ||
        p.status === 'Menunggu Pembayaran' ||
        p.status === 'Menunggu Konfirmasi Petugas'
    ).length,
    rejectedCount: payments.filter((p) => p.status === 'Pembayaran Ditolak').length,
  };

  res.json({
    stats,
    orders: filteredRows.map((r) => hydrateOrder(r, true)),
    members: memberEvaluations,
    reviews: filteredReviews,
    serviceSatisfaction: satisfaction.serviceSatisfaction,
    serviceRatings: satisfaction.manualRatings,
    ppobTransactions,
    ppobSummary,
    customRequests,
    payments,
    paymentConfig: getPaymentConfig(),
    financeSummary,
    botConfig: getBotConfig(),
    activeDutyAdminId: getActiveDutyAdminId(),
    dutyAdmins: getDutyAdminsWithStatus(),
    activityLogs,
    unreadNotifications,
  });
});

app.post('/api/admin/orders/:id/request-member', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { memberIds, note = '' } = req.body || {};
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

  const targets =
    Array.isArray(memberIds) && memberIds.length > 0
      ? memberIds
      : db
          .prepare(`SELECT id FROM users WHERE role = 'member' AND status_avail = 'siap'`)
          .all()
          .map((m) => m.id);

  const now = new Date().toISOString();
  const upsertReq = db.prepare(
    `INSERT INTO willingness_requests (order_id, member_id, response, note, requested_by, updated_at)
     VALUES (?, ?, 'pending', ?, ?, ?)
     ON CONFLICT(order_id, member_id) DO UPDATE SET updated_at = excluded.updated_at`
  );

  for (const mId of targets) {
    upsertReq.run(id, mId, note, req.user.display_name, now);
  }

  if (row.status === 'Menunggu Konfirmasi' || row.status === 'Pesanan Masuk') {
    db.prepare(
      `UPDATE orders SET status = 'Mencari Anggota', admin_id = ?, admin_name = ?, admin_wa = ?, updated_at = ? WHERE id = ?`
    ).run(req.user.id, req.user.display_name, req.user.wa_number, now, id);

    db.prepare(
      `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
       VALUES (?, 'Mencari Anggota', ?, ?, ?)`
    ).run(
      id,
      `Admin ${req.user.display_name} mencari anggota yang tersedia (${targets.length} anggota dihubungi).`,
      req.user.display_name,
      now
    );

    addNotification(
      `Mencari Anggota (${row.ticket_code})`,
      `Admin sedang mencari anggota Karang Taruna untuk tiket ${row.ticket_code}.`,
      'pesanan',
      row.ticket_code
    );
    addAdminChatNote(
      `Admin telah memeriksa tiket ${row.ticket_code} dan sedang mencarikan anggota yang siap bertugas.`
    );
  }

  logActivity(
    req.user.id,
    req.user.display_name,
    'CARI_ANGGOTA',
    row.ticket_code,
    `Mengirim permintaan ke ${targets.length} anggota`
  );

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return res.json(hydrateOrder(updated, true));
});

app.post('/api/admin/orders/:id/assign', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { memberId } = req.body || {};
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

  const member = db
    .prepare(`SELECT * FROM users WHERE id = ? AND role = 'member'`)
    .get(memberId);
  if (!member) return res.status(404).json({ error: 'Anggota tidak ditemukan.' });

  if (member.status_avail === 'tidak_tersedia') {
    return res.status(400).json({ error: `${member.display_name} sedang Tidak Tersedia.` });
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders
     SET status = 'Anggota Ditugaskan',
         admin_id = ?, admin_name = ?, admin_wa = ?,
         assigned_member_id = ?, assigned_member_name = ?, assigned_member_unit = ?, assigned_member_phone = ?,
         updated_at = ?
     WHERE id = ?`
  ).run(
    req.user.id,
    req.user.display_name,
    req.user.wa_number,
    member.id,
    member.display_name,
    member.unit,
    member.phone,
    now,
    id
  );

  // Set assigned member status to 'bertugas' (🟡 Sedang Bertugas)
  db.prepare(`UPDATE users SET status_avail = 'bertugas', available = 0 WHERE id = ?`).run(
    member.id
  );

  db.prepare(
    `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
     VALUES (?, 'Anggota Ditugaskan', ?, ?, ?)`
  ).run(
    id,
    `${member.display_name} (${member.unit}) ditetapkan sebagai pelaksana oleh Admin.`,
    req.user.display_name,
    now
  );

  addNotification(
    `Anggota Ditugaskan (${row.ticket_code})`,
    `${member.display_name} (${member.unit}, ${member.phone}) ditugaskan untuk tiket ${row.ticket_code}.`,
    'pesanan',
    row.ticket_code
  );
  addAdminChatNote(
    `Info Anggota (${row.ticket_code}): ${member.display_name} (${member.unit}, WA: ${member.phone}) telah ditugaskan menangani pesanan Anda.`
  );
  logActivity(
    req.user.id,
    req.user.display_name,
    'TUGASKAN_ANGGOTA',
    row.ticket_code,
    `Menetapkan ${member.display_name}`
  );

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return res.json(hydrateOrder(updated, true));
});

app.patch('/api/admin/orders/:id/status', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, internalNotes, driverId, vehicleNumber, tripNote } = req.body || {};
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

  const allowed = [
    'Pesanan Masuk',
    'Menunggu Konfirmasi',
    'Pesanan Diterima',
    'Mencari Anggota',
    'Anggota Ditugaskan',
    'Driver Menuju Lokasi',
    'Sedang Diproses',
    'Dalam Perjalanan',
    'Selesai',
    'Dibatalkan',
  ];
  if (status && !allowed.includes(status)) {
    return res.status(400).json({ error: 'Status pesanan tidak valid.' });
  }

  const nextStatus = status || row.status;
  const nextInternalNotes =
    internalNotes !== undefined ? String(internalNotes) : row.internal_notes;
  const nextVehicleNumber =
    vehicleNumber !== undefined ? String(vehicleNumber).trim() : row.vehicle_number || '';
  const nextTripNote =
    tripNote !== undefined ? String(tripNote).trim() : row.trip_note || '';
  const now = new Date().toISOString();

  let nextMemberId = row.assigned_member_id || '';
  let nextMemberName = row.assigned_member_name || '';
  let nextMemberUnit = row.assigned_member_unit || '';
  let nextMemberPhone = row.assigned_member_phone || '';

  if (driverId) {
    const drv = db
      .prepare(`SELECT * FROM users WHERE id = ? AND role = 'member'`)
      .get(driverId);
    if (drv) {
      nextMemberId = drv.id;
      nextMemberName = drv.display_name;
      nextMemberUnit = drv.unit;
      nextMemberPhone = drv.phone;
      if (nextStatus !== 'Selesai' && nextStatus !== 'Dibatalkan') {
        db.prepare(`UPDATE users SET status_avail = 'bertugas', available = 0 WHERE id = ?`).run(
          drv.id
        );
      }
    }
  }

  db.prepare(
    `UPDATE orders
     SET status = ?, internal_notes = ?, vehicle_number = ?, trip_note = ?,
         assigned_member_id = ?, assigned_member_name = ?, assigned_member_unit = ?, assigned_member_phone = ?,
         admin_id = ?, admin_name = ?, admin_wa = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextStatus,
    nextInternalNotes,
    nextVehicleNumber,
    nextTripNote,
    nextMemberId,
    nextMemberName,
    nextMemberUnit,
    nextMemberPhone,
    req.user.id,
    req.user.display_name,
    req.user.wa_number,
    now,
    id
  );

  // When order finishes or is cancelled, free the assigned member back to 'siap'
  if (
    (nextStatus === 'Selesai' || nextStatus === 'Dibatalkan') &&
    nextMemberId
  ) {
    db.prepare(`UPDATE users SET status_avail = 'siap', available = 1 WHERE id = ?`).run(
      nextMemberId
    );
  }

  if ((status && status !== row.status) || (tripNote && tripNote !== row.trip_note)) {
    const histNote = nextTripNote
      ? `${nextTripNote} (Status: ${nextStatus})`
      : `Status diperbarui menjadi ${nextStatus} oleh Admin.`;
    db.prepare(
      `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, nextStatus, histNote, req.user.display_name, now);

    const notifMap = {
      'Mencari Anggota': [
        `Mencari Anggota (${row.ticket_code})`,
        `Admin sedang mencarikan anggota yang siap bertugas.`,
      ],
      'Sedang Diproses': [
        `Pesanan Diproses (${row.ticket_code})`,
        `${row.assigned_member_name || 'Anggota'} mulai menjalankan tugas.`,
      ],
      Selesai: [
        `Pesanan Selesai (${row.ticket_code})`,
        `Layanan selesai! Silakan berikan rating & ulasan Anda.`,
      ],
      Dibatalkan: [
        `Pesanan Dibatalkan (${row.ticket_code})`,
        `Tiket ${row.ticket_code} dibatalkan oleh admin.`,
      ],
    };

    if (notifMap[nextStatus]) {
      addNotification(notifMap[nextStatus][0], notifMap[nextStatus][1], 'pesanan', row.ticket_code);
      addAdminChatNote(`${notifMap[nextStatus][0]}: ${notifMap[nextStatus][1]}`);
    }
    logActivity(
      req.user.id,
      req.user.display_name,
      'UBAH_STATUS',
      row.ticket_code,
      `${row.status} → ${nextStatus}`
    );
  } else if (internalNotes !== undefined) {
    logActivity(
      req.user.id,
      req.user.display_name,
      'CATATAN_INTERNAL',
      row.ticket_code,
      'Memperbarui catatan internal'
    );
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return res.json(hydrateOrder(updated, true));
});

app.post('/api/admin/members', requireRole('admin'), (req, res) => {
  const { displayName, phone, unit, specialty, village, avatarUrl = '' } = req.body || {};
  if (!displayName?.trim() || !phone?.trim() || !specialty?.trim()) {
    return res.status(400).json({ error: 'Nama, WhatsApp, dan keahlian anggota wajib diisi.' });
  }
  const cleanPhone = String(phone).trim();
  const digits = cleanPhone.replace(/\D/g, '');
  const waNumber = digits.startsWith('62')
    ? digits
    : digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : `62${digits}`;
  const slug = displayName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  const id = `mem-${slug}-${Date.now().toString().slice(-4)}`;
  const username = `${slug}${Date.now().toString().slice(-3)}`;

  db.prepare(
    `INSERT INTO users (
      id, username, password_hash, role, display_name, phone, wa_number,
      unit, specialty, village, avatar_url, status_avail, available, created_at
    ) VALUES (?, ?, ?, 'member', ?, ?, ?, ?, ?, ?, ?, 'siap', 1, ?)`
  ).run(
    id,
    username,
    hashPassword(process.env.JASKAR_MEMBER_PASS || 'JaskarAnggota#2026'),
    displayName.trim(),
    cleanPhone,
    waNumber,
    String(unit || 'Karang Taruna Cikancung').trim(),
    specialty.trim(),
    String(village || 'Kecamatan Cikancung').trim(),
    String(avatarUrl || '').trim(),
    new Date().toISOString()
  );

  logActivity(
    req.user.id,
    req.user.display_name,
    'TAMBAH_ANGGOTA',
    '',
    `Menambahkan anggota ${displayName.trim()}`
  );
  return res.status(201).json({ ok: true, id });
});

app.patch('/api/admin/members/:id/status', requireRole('admin'), (req, res) => {
  const { statusAvail } = req.body || {};
  if (!['siap', 'bertugas', 'tidak_tersedia'].includes(statusAvail)) {
    return res.status(400).json({ error: 'Status ketersediaan tidak valid.' });
  }
  db.prepare(
    `UPDATE users SET status_avail = ?, available = ? WHERE id = ? AND role = 'member'`
  ).run(statusAvail, statusAvail === 'siap' ? 1 : 0, req.params.id);

  logActivity(
    req.user.id,
    req.user.display_name,
    'UBAH_STATUS_ANGGOTA',
    '',
    `${req.params.id} → ${statusAvail}`
  );
  return res.json({ ok: true });
});

app.patch('/api/admin/reviews/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, adminReply, followedUp } = req.body || {};
  const rev = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
  if (!rev) return res.status(404).json({ error: 'Ulasan tidak ditemukan.' });

  const nextStatus = status && ['approved', 'hidden', 'pending'].includes(status)
    ? status
    : rev.status;
  const nextReply = adminReply !== undefined ? String(adminReply).trim() : rev.admin_reply;
  const nextFollowed = followedUp !== undefined ? (followedUp ? 1 : 0) : rev.followed_up;

  db.prepare(
    `UPDATE reviews SET status = ?, admin_reply = ?, followed_up = ?, moderated_by = ? WHERE id = ?`
  ).run(nextStatus, nextReply, nextFollowed, req.user.display_name, id);

  logActivity(
    req.user.id,
    req.user.display_name,
    'MODERASI_ULASAN',
    rev.ticket_code,
    `Status: ${nextStatus}${nextFollowed ? ', Ditindaklanjuti' : ''}${nextReply ? ', Dibalas admin' : ''}`
  );
  return res.json({ ok: true });
});

app.post('/api/admin/service-ratings', requireRole('admin'), (req, res) => {
  const {
    serviceId,
    customerName,
    rating,
    comment = '',
    status = 'approved',
  } = req.body || {};

  const srv = SERVICES.find((s) => s.id === serviceId);
  const numRating = Number(rating);
  if (!srv) {
    return res.status(400).json({ error: 'Layanan jasa tidak ditemukan.' });
  }
  if (!customerName?.trim() || Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
    return res
      .status(400)
      .json({ error: 'Nama pelanggan dan rating 1–5 bintang wajib diisi.' });
  }
  const safeStatus = status === 'hidden' ? 'hidden' : 'approved';
  const now = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO service_ratings (
        service_id, service_name, category, customer_name, rating, comment, status, source, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', ?, ?)`
    )
    .run(
      srv.id,
      srv.name,
      srv.category,
      customerName.trim(),
      Math.round(numRating),
      String(comment || '').trim(),
      safeStatus,
      req.user.display_name,
      now
    );

  logActivity(
    req.user.id,
    req.user.display_name,
    'TAMBAH_RATING_LAYANAN',
    '',
    `${srv.name} — ${Math.round(numRating)}★ dari ${customerName.trim()}`
  );

  const created = db
    .prepare('SELECT * FROM service_ratings WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return res.status(201).json(created);
});

app.patch('/api/admin/service-ratings/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM service_ratings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Data kepuasan layanan tidak ditemukan.' });
  }

  const { serviceId, customerName, rating, comment, status } = req.body || {};
  const srv = serviceId ? SERVICES.find((s) => s.id === serviceId) : null;
  const nextServiceId = srv ? srv.id : existing.service_id;
  const nextServiceName = srv ? srv.name : existing.service_name;
  const nextCategory = srv ? srv.category : existing.category;
  const nextCustomer = customerName?.trim() ? customerName.trim() : existing.customer_name;
  const nextRating =
    rating !== undefined && Number(rating) >= 1 && Number(rating) <= 5
      ? Math.round(Number(rating))
      : existing.rating;
  const nextComment =
    comment !== undefined ? String(comment).trim() : existing.comment;
  const nextStatus =
    status && ['approved', 'hidden'].includes(status) ? status : existing.status;

  db.prepare(
    `UPDATE service_ratings
     SET service_id = ?, service_name = ?, category = ?, customer_name = ?, rating = ?, comment = ?, status = ?
     WHERE id = ?`
  ).run(
    nextServiceId,
    nextServiceName,
    nextCategory,
    nextCustomer,
    nextRating,
    nextComment,
    nextStatus,
    id
  );

  logActivity(
    req.user.id,
    req.user.display_name,
    'UBAH_RATING_LAYANAN',
    '',
    `${nextServiceName} — ${nextRating}★ (${nextStatus})`
  );

  const updated = db.prepare('SELECT * FROM service_ratings WHERE id = ?').get(id);
  return res.json(updated);
});

app.delete('/api/admin/service-ratings/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM service_ratings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Data kepuasan layanan tidak ditemukan.' });
  }

  db.prepare('DELETE FROM service_ratings WHERE id = ?').run(id);
  logActivity(
    req.user.id,
    req.user.display_name,
    'HAPUS_RATING_LAYANAN',
    '',
    `${existing.service_name} (${existing.rating}★ — ${existing.customer_name})`
  );
  return res.json({ ok: true });
});

app.post('/api/admin/bot', requireRole('admin'), (req, res) => {
  const { message } = req.body || {};
  if (!message?.trim()) {
    return res.status(400).json({ error: 'Pesan untuk bot wajib diisi.' });
  }
  const result = generateAdminBotReply(message);
  return res.json({
    ok: true,
    ...result,
    timestamp: new Date().toISOString(),
  });
});

app.patch('/api/admin/bot/config', requireRole('admin'), (req, res) => {
  const { autoReplyEnabled, botName, welcomeMessage, customFaqs } = req.body || {};
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO bot_config (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );

  if (autoReplyEnabled !== undefined) {
    upsert.run('auto_reply_enabled', autoReplyEnabled ? '1' : '0', now);
  }
  if (botName !== undefined && String(botName).trim()) {
    upsert.run('bot_name', String(botName).trim(), now);
  }
  if (welcomeMessage !== undefined && String(welcomeMessage).trim()) {
    upsert.run('welcome_message', String(welcomeMessage).trim(), now);
  }
  if (Array.isArray(customFaqs)) {
    const clean = customFaqs
      .filter((f) => f && f.keyword && f.answer)
      .map((f, idx) => ({
        id: f.id || `bot-faq-${Date.now()}-${idx}`,
        keyword: String(f.keyword).trim(),
        answer: String(f.answer).trim(),
      }));
    upsert.run('custom_faqs', JSON.stringify(clean), now);
  }

  logActivity(
    req.user.id,
    req.user.display_name,
    'PENGATURAN_BOT',
    '',
    'Memperbarui konfigurasi Bot Asisten JASA KARTA'
  );
  return res.json({ ok: true, botConfig: getBotConfig() });
});

/* ==================== JASKAR PULSA (PPOB) ==================== */

app.get('/api/ppob/transactions', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM ppob_transactions ORDER BY id DESC LIMIT 50')
    .all();
  res.json(rows);
});

app.post('/api/ppob/transactions', (req, res) => {
  const {
    category = 'pulsa',
    operator = '',
    targetNumber = '',
    productId = '',
    paymentMethod = 'QRIS',
    customerName = '',
    customerWa = '',
  } = req.body || {};

  const cleanTarget = String(targetNumber).replace(/\s+/g, '');
  if (!cleanTarget || cleanTarget.length < 6 || cleanTarget.length > 20) {
    return res
      .status(400)
      .json({ error: 'Nomor HP / ID Pelanggan PLN tidak valid (6–20 karakter).' });
  }

  const product = PULSA_PRODUCTS.find((p) => p.id === productId);
  if (!product) {
    return res.status(400).json({ error: 'Produk JASKAR PULSA tidak ditemukan.' });
  }

  const now = new Date().toISOString();
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const nextPpob = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM ppob_transactions').get().nextId;
  const txCode = `JKP-${yy}${mm}-${String(nextPpob).padStart(4, '0')}`;

  const margin = Math.max(0, Number(product.price) - Number(product.baseCost));
  const initialStatus =
    paymentMethod === 'Tunai / COD' ? 'Menunggu Konfirmasi' : 'Menunggu Pembayaran';

  const result = db
    .prepare(
      `INSERT INTO ppob_transactions (
        tx_code, category, operator, target_number, product_id, product_name,
        base_cost, sell_price, margin, payment_method, status, customer_name, customer_wa, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      txCode,
      String(category || product.category),
      String(operator || 'Umum').trim(),
      cleanTarget,
      product.id,
      product.name,
      product.baseCost,
      product.price,
      margin,
      String(paymentMethod || 'QRIS'),
      initialStatus,
      String(customerName || 'Warga Cikancung').trim(),
      String(customerWa || '').trim(),
      now,
      now
    );

  addNotification(
    `Transaksi JASKAR PULSA (${txCode})`,
    `${product.name} untuk ${cleanTarget} (${initialStatus}).`,
    'pesanan',
    txCode
  );

  const created = db
    .prepare('SELECT * FROM ppob_transactions WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return res.status(201).json(created);
});

app.get('/api/ppob/favorites', (_req, res) => {
  const rows = db.prepare('SELECT * FROM ppob_favorites ORDER BY id DESC LIMIT 20').all();
  res.json(rows);
});

app.post('/api/ppob/favorites', (req, res) => {
  const { label = '', targetNumber = '', operator = '' } = req.body || {};
  const cleanNum = String(targetNumber).trim();
  if (!label.trim() || !cleanNum) {
    return res.status(400).json({ error: 'Nama label dan nomor wajib diisi.' });
  }
  const result = db
    .prepare(
      `INSERT INTO ppob_favorites (label, target_number, operator, created_at) VALUES (?, ?, ?, ?)`
    )
    .run(label.trim(), cleanNum, String(operator || '').trim(), new Date().toISOString());
  const created = db
    .prepare('SELECT * FROM ppob_favorites WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return res.status(201).json(created);
});

app.delete('/api/ppob/favorites/:id', (req, res) => {
  db.prepare('DELETE FROM ppob_favorites WHERE id = ?').run(Number(req.params.id));
  return res.json({ ok: true });
});

app.patch('/api/admin/ppob/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { status, adminNote } = req.body || {};
  const existing = db.prepare('SELECT * FROM ppob_transactions WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Transaksi PPOB tidak ditemukan.' });
  }
  const allowed = [
    'Menunggu Pembayaran',
    'Menunggu Konfirmasi',
    'Sedang Diproses',
    'Berhasil',
    'Gagal',
    'Refund',
  ];
  const nextStatus = status && allowed.includes(status) ? status : existing.status;
  const nextNote = adminNote !== undefined ? String(adminNote).trim() : existing.admin_note;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE ppob_transactions SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?`
  ).run(nextStatus, nextNote, now, id);

  logActivity(
    req.user.id,
    req.user.display_name,
    'UPDATE_PPOB',
    existing.tx_code,
    `${existing.product_name} (${existing.target_number}) → ${nextStatus}`
  );

  addNotification(
    `JASKAR PULSA ${existing.tx_code}`,
    `Status ${existing.product_name} (${existing.target_number}) diperbarui menjadi ${nextStatus}.`,
    'pesanan',
    existing.tx_code
  );

  const updated = db.prepare('SELECT * FROM ppob_transactions WHERE id = ?').get(id);
  return res.json(updated);
});

/* ==================== SISTEM JASA LAINNYA (CUSTOM REQUESTS) ==================== */

app.get('/api/custom-requests', (req, res) => {
  const { code } = req.query;
  if (code) {
    const row = db
      .prepare('SELECT * FROM custom_requests WHERE UPPER(request_code) = ?')
      .get(String(code).trim().toUpperCase());
    return res.json(row ? [hydrateCustomRequest(row)] : []);
  }
  const rows = db
    .prepare('SELECT * FROM custom_requests ORDER BY id DESC LIMIT 50')
    .all()
    .map(hydrateCustomRequest);
  return res.json(rows);
});

app.post('/api/custom-requests', (req, res) => {
  const {
    customerName,
    customerWa,
    serviceType,
    description,
    address,
    scheduleDate,
    scheduleTime,
    budgetEstimate = '',
    photoUrl = '',
  } = req.body || {};

  if (
    !customerName?.trim() ||
    !customerWa?.trim() ||
    !serviceType?.trim() ||
    !description?.trim() ||
    !address?.trim() ||
    !scheduleDate?.trim() ||
    !scheduleTime?.trim()
  ) {
    return res.status(400).json({ error: 'Seluruh kolom wajib Jasa Lainnya harus diisi.' });
  }

  const now = new Date().toISOString();
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const nextReq = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM custom_requests').get().nextId;
  const requestCode = `JKL-${yy}${mm}-${String(nextReq).padStart(4, '0')}`;

  const initialHistory = [
    {
      status: 'Menunggu Konfirmasi Admin',
      note: 'Permintaan Jasa Lainnya dikirim oleh customer.',
      actor: customerName.trim(),
      at: now,
    },
  ];

  const result = db
    .prepare(
      `INSERT INTO custom_requests (
        request_code, customer_name, customer_wa, service_type, description, address,
        schedule_date, schedule_time, budget_estimate, photo_url, status, history_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Konfirmasi Admin', ?, ?, ?)`
    )
    .run(
      requestCode,
      customerName.trim(),
      customerWa.trim(),
      serviceType.trim(),
      description.trim(),
      address.trim(),
      scheduleDate.trim(),
      scheduleTime.trim(),
      String(budgetEstimate || '').trim(),
      String(photoUrl || '').trim(),
      JSON.stringify(initialHistory),
      now,
      now
    );

  addNotification(
    `Permintaan Jasa Lainnya (${requestCode})`,
    `${serviceType.trim()} oleh ${customerName.trim()} — Menunggu Konfirmasi Admin.`,
    'pesanan',
    requestCode
  );

  const created = db
    .prepare('SELECT * FROM custom_requests WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return res.status(201).json(hydrateCustomRequest(created));
});

app.patch('/api/custom-requests/:id/customer-approve', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM custom_requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Permintaan tidak ditemukan.' });
  }
  const { approved } = req.body || {};
  const now = new Date().toISOString();
  let history = [];
  try {
    history = JSON.parse(existing.history_json || '[]');
  } catch {
    history = [];
  }
  const nextStatus = approved ? 'Pesanan Dikonfirmasi' : 'Ditolak atau Dibatalkan';
  history.push({
    status: nextStatus,
    note: approved
      ? `Customer menyetujui biaya Rp ${Number(
          Number(existing.quoted_price || 0) + Number(existing.extra_fee || 0)
        ).toLocaleString('id-ID')}.`
      : 'Customer membatalkan permintaan.',
    actor: existing.customer_name,
    at: now,
  });

  db.prepare(
    `UPDATE custom_requests SET customer_approved = ?, status = ?, history_json = ?, updated_at = ? WHERE id = ?`
  ).run(approved ? 1 : 0, nextStatus, JSON.stringify(history), now, id);

  addNotification(
    `Persetujuan Customer (${existing.request_code})`,
    `${existing.customer_name}: ${nextStatus}.`,
    'pesanan',
    existing.request_code
  );

  const updated = db.prepare('SELECT * FROM custom_requests WHERE id = ?').get(id);
  return res.json(hydrateCustomRequest(updated));
});

app.patch('/api/admin/custom-requests/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM custom_requests WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Permintaan Jasa Lainnya tidak ditemukan.' });
  }

  const {
    action,
    status,
    quotedPrice,
    extraFee,
    memberId,
    adminNote,
  } = req.body || {};

  const now = new Date().toISOString();
  let history = [];
  try {
    history = JSON.parse(existing.history_json || '[]');
  } catch {
    history = [];
  }

  let nextStatus = existing.status;
  let nextQuoted =
    quotedPrice !== undefined ? Math.max(0, Number(quotedPrice)) : Number(existing.quoted_price || 0);
  let nextExtra =
    extraFee !== undefined ? Math.max(0, Number(extraFee)) : Number(existing.extra_fee || 0);
  let nextMemberId = existing.assigned_member_id || '';
  let nextMemberName = existing.assigned_member_name || '';
  let nextMemberPhone = existing.assigned_member_phone || '';
  const nextNote = adminNote !== undefined ? String(adminNote).trim() : existing.admin_note;

  if (action === 'approve') {
    nextStatus = 'Disetujui Admin';
  } else if (action === 'reject') {
    nextStatus = 'Ditolak atau Dibatalkan';
  } else if (action === 'request_info') {
    nextStatus = 'Menunggu Informasi Customer';
  } else if (action === 'assign') {
    if (
      existing.status === 'Menunggu Konfirmasi Admin' ||
      existing.status === 'Ditolak atau Dibatalkan'
    ) {
      return res.status(400).json({
        error: 'Permintaan harus disetujui admin terlebih dahulu sebelum menugaskan petugas.',
      });
    }
    const mem = db
      .prepare(`SELECT id, display_name, phone FROM users WHERE id = ? AND role = 'member'`)
      .get(memberId);
    if (!mem) {
      return res.status(400).json({ error: 'Petugas tidak ditemukan di database.' });
    }
    nextMemberId = mem.id;
    nextMemberName = mem.display_name;
    nextMemberPhone = mem.phone;
    nextStatus =
      nextQuoted > 0 && !existing.customer_approved
        ? 'Menunggu Persetujuan Customer'
        : 'Menunggu Konfirmasi Petugas';
  } else if (status) {
    nextStatus = status;
  }

  history.push({
    status: nextStatus,
    note: nextNote || `Status diperbarui oleh ${req.user.display_name}.`,
    actor: req.user.display_name,
    at: now,
  });

  db.prepare(
    `UPDATE custom_requests
     SET status = ?, quoted_price = ?, extra_fee = ?, assigned_member_id = ?,
         assigned_member_name = ?, assigned_member_phone = ?, admin_note = ?,
         history_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextStatus,
    nextQuoted,
    nextExtra,
    nextMemberId,
    nextMemberName,
    nextMemberPhone,
    nextNote,
    JSON.stringify(history),
    now,
    id
  );

  logActivity(
    req.user.id,
    req.user.display_name,
    'JASA_LAINNYA_ADMIN',
    existing.request_code,
    `${nextStatus}${nextMemberName ? ` • Petugas: ${nextMemberName}` : ''}${
      nextQuoted > 0 ? ` • Biaya: Rp ${(nextQuoted + nextExtra).toLocaleString('id-ID')}` : ''
    }`
  );

  addNotification(
    `Jasa Lainnya ${existing.request_code}`,
    `Status: ${nextStatus}${nextNote ? ` — ${nextNote}` : ''}`,
    'pesanan',
    existing.request_code
  );

  const updated = db.prepare('SELECT * FROM custom_requests WHERE id = ?').get(id);
  return res.json(hydrateCustomRequest(updated));
});

/* ==================== SISTEM PEMBAYARAN QRIS & CASH ==================== */

app.get('/api/payment-config', (_req, res) => {
  res.json(getPaymentConfig());
});

app.patch('/api/admin/payment-config', requireRole('admin'), (req, res) => {
  const { merchantName, qrisImageUrl, qrisEnabled, cashEnabled } = req.body || {};
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO bot_config (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );
  if (merchantName !== undefined && String(merchantName).trim()) {
    upsert.run('payment_merchant_name', String(merchantName).trim(), now);
  }
  if (qrisImageUrl !== undefined) {
    upsert.run('payment_qris_image_url', String(qrisImageUrl).trim(), now);
  }
  if (qrisEnabled !== undefined) {
    upsert.run('payment_qris_enabled', qrisEnabled ? '1' : '0', now);
  }
  if (cashEnabled !== undefined) {
    upsert.run('payment_cash_enabled', cashEnabled ? '1' : '0', now);
  }

  logActivity(
    req.user.id,
    req.user.display_name,
    'PENGATURAN_PEMBAYARAN',
    '',
    'Memperbarui pengaturan QRIS & CASH JASA KARTA'
  );
  return res.json({ ok: true, paymentConfig: getPaymentConfig() });
});

app.post('/api/payments', (req, res) => {
  const {
    refType = 'order',
    refCode,
    serviceName = 'Layanan JASA KARTA',
    customerName = 'Warga Cikancung',
    customerWa = '',
    serviceFee = 0,
    extraFee = 0,
    deliveryFee = 0,
    discount = 0,
    method = 'CASH',
    proofUrl = '',
    paidNominal = 0,
  } = req.body || {};

  if (!refCode?.trim()) {
    return res.status(400).json({ error: 'Kode pesanan/transaksi wajib diisi.' });
  }
  const chosenMethod = method === 'QRIS' ? 'QRIS' : 'CASH';
  if (chosenMethod === 'QRIS' && !proofUrl?.trim()) {
    return res.status(400).json({ error: 'Bukti pembayaran QRIS wajib diunggah.' });
  }

  const totalAmount = Math.max(
    0,
    Number(serviceFee || 0) +
      Number(extraFee || 0) +
      Number(deliveryFee || 0) -
      Number(discount || 0)
  );
  const nextStatus =
    chosenMethod === 'QRIS' ? 'Menunggu Verifikasi Admin' : 'Menunggu Pembayaran Tunai';
  const now = new Date().toISOString();

  const existing = db
    .prepare('SELECT * FROM payments WHERE ref_code = ? ORDER BY id DESC LIMIT 1')
    .get(refCode.trim());

  let saved;
  if (existing && existing.status !== 'Lunas') {
    db.prepare(
      `UPDATE payments
       SET method = ?, status = ?, proof_url = ?, paid_nominal = ?,
           service_fee = ?, extra_fee = ?, delivery_fee = ?, discount = ?, total_amount = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      chosenMethod,
      nextStatus,
      String(proofUrl || existing.proof_url || '').trim(),
      Number(paidNominal || totalAmount || existing.total_amount || 0),
      Number(serviceFee || existing.service_fee || 0),
      Number(extraFee || existing.extra_fee || 0),
      Number(deliveryFee || existing.delivery_fee || 0),
      Number(discount || existing.discount || 0),
      totalAmount || existing.total_amount || 0,
      now,
      existing.id
    );
    saved = db.prepare('SELECT * FROM payments WHERE id = ?').get(existing.id);
  } else {
    const nextPay = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM payments').get().nextId;
    const payRand = crypto.randomBytes(2).toString('hex').toUpperCase();
    const txCode = `PAY-${Date.now().toString().slice(-5)}-${String(nextPay).padStart(3, '0')}-${payRand}`;
    const result = db
      .prepare(
        `INSERT INTO payments (
          tx_code, ref_type, ref_code, service_name, customer_name, customer_wa,
          service_fee, extra_fee, delivery_fee, discount, total_amount,
          method, status, proof_url, paid_nominal, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        txCode,
        refType,
        refCode.trim(),
        serviceName,
        customerName,
        customerWa,
        Number(serviceFee || 0),
        Number(extraFee || 0),
        Number(deliveryFee || 0),
        Number(discount || 0),
        totalAmount,
        chosenMethod,
        nextStatus,
        String(proofUrl || '').trim(),
        Number(paidNominal || totalAmount || 0),
        now,
        now
      );
    saved = db
      .prepare('SELECT * FROM payments WHERE id = ?')
      .get(Number(result.lastInsertRowid));
  }

  db.prepare(
    `UPDATE orders SET payment_method = ?, payment_status = ? WHERE ticket_code = ?`
  ).run(chosenMethod, nextStatus, refCode.trim());

  addNotification(
    chosenMethod === 'QRIS'
      ? `Bukti QRIS Diunggah (${refCode.trim()})`
      : `Pembayaran CASH (${refCode.trim()})`,
    chosenMethod === 'QRIS'
      ? 'Pembayaran Anda sedang diperiksa oleh admin. Mohon menunggu konfirmasi.'
      : 'Pembayaran tunai langsung kepada petugas.',
    'pesanan',
    refCode.trim()
  );

  return res.status(201).json(saved);
});

app.patch('/api/admin/payments/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Transaksi pembayaran tidak ditemukan.' });
  }
  const { action, status, adminNote } = req.body || {};
  const now = new Date().toISOString();
  let nextStatus = existing.status;

  if (action === 'approve') {
    if (existing.method === 'QRIS' && !existing.proof_url) {
      return res.status(400).json({
        error: 'Bukti transfer QRIS belum diunggah customer sehingga tidak dapat disahkan.',
      });
    }
    nextStatus = 'Lunas';
  } else if (action === 'reject') {
    nextStatus = 'Pembayaran Ditolak';
  } else if (action === 'refund') {
    nextStatus = 'Refund';
  } else if (status) {
    nextStatus = status;
  }

  const nextNote = adminNote !== undefined ? String(adminNote).trim() : existing.admin_note;

  db.prepare(
    `UPDATE payments
     SET status = ?, admin_note = ?, verified_by = ?, verified_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(nextStatus, nextNote, req.user.display_name, now, now, id);

  db.prepare(
    `UPDATE orders SET payment_status = ? WHERE ticket_code = ?`
  ).run(nextStatus, existing.ref_code);

  logActivity(
    req.user.id,
    req.user.display_name,
    'VERIFIKASI_PEMBAYARAN',
    existing.ref_code,
    `${existing.tx_code} (${existing.method}) → ${nextStatus}`
  );

  addNotification(
    nextStatus === 'Lunas'
      ? `Pembayaran Berhasil! (${existing.ref_code})`
      : `Status Pembayaran (${existing.ref_code})`,
    nextStatus === 'Lunas'
      ? 'Pesanan Anda telah dikonfirmasi oleh admin JASA KARTA. Terima kasih telah menggunakan layanan kami.'
      : `Status pembayaran diperbarui menjadi ${nextStatus}${nextNote ? `: ${nextNote}` : '.'}`,
    'pesanan',
    existing.ref_code
  );

  const updated = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  return res.json(updated);
});

app.patch('/api/member/payments/:id/confirm-cash', requireRole('member'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Data pembayaran tidak ditemukan.' });
  }
  const { issueNote } = req.body || {};
  const now = new Date().toISOString();
  const nextStatus = issueNote?.trim() ? 'Menunggu Konfirmasi Petugas' : 'Lunas';
  const nextNote = issueNote?.trim()
    ? `Laporan Petugas (${req.user.display_name}): ${issueNote.trim()}`
    : `Uang tunai diterima oleh ${req.user.display_name}.`;

  db.prepare(
    `UPDATE payments
     SET status = ?, admin_note = ?, cash_received_by = ?, cash_received_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(nextStatus, nextNote, req.user.display_name, now, now, id);

  db.prepare(`UPDATE orders SET payment_status = ? WHERE ticket_code = ?`).run(
    nextStatus,
    existing.ref_code
  );

  addNotification(
    nextStatus === 'Lunas'
      ? `Pembayaran Berhasil! (${existing.ref_code})`
      : `Laporan Pembayaran Tunai (${existing.ref_code})`,
    nextNote,
    'pesanan',
    existing.ref_code
  );

  const updated = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  return res.json(updated);
});

app.post('/api/admin/backup', requireRole('admin'), (_req, res) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = `jaskar-backup-${stamp}.db`;
  const dest = path.join(BACKUPS_DIR, backupFile);
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  fs.copyFileSync(DB_PATH, dest);
  return res.json({ ok: true, backupFile });
});

/* ==================== MEMBER DASHBOARD ==================== */

app.get('/api/member/dashboard', requireRole('member'), (req, res) => {
  const requests = db
    .prepare(
      `SELECT w.id, w.order_id, w.response, w.note, w.requested_by, w.updated_at,
              o.ticket_code, o.customer_name, o.package_label, o.category,
              o.village, o.address, o.schedule_date, o.schedule_time, o.description, o.status
       FROM willingness_requests w
       JOIN orders o ON o.id = w.order_id
       WHERE w.member_id = ?
       ORDER BY w.id DESC`
    )
    .all(req.user.id);

  const assignments = db
    .prepare(`SELECT * FROM orders WHERE assigned_member_id = ? ORDER BY id DESC`)
    .all(req.user.id)
    .map((r) => hydrateOrder(r, false));

  res.json({ member: req.user, requests, assignments });
});

app.patch('/api/member/availability', requireRole('member'), (req, res) => {
  const { available } = req.body || {};
  const nextStatus = available ? 'siap' : 'tidak_tersedia';
  db.prepare(`UPDATE users SET status_avail = ?, available = ? WHERE id = ?`).run(
    nextStatus,
    available ? 1 : 0,
    req.user.id
  );
  return res.json({ ok: true, available: Boolean(available), status_avail: nextStatus });
});

app.post('/api/member/requests/:orderId/respond', requireRole('member'), (req, res) => {
  const orderId = Number(req.params.orderId);
  const { response, note = '' } = req.body || {};
  if (!['willing', 'declined'].includes(response)) {
    return res.status(400).json({ error: 'Respons harus willing atau declined.' });
  }

  const reqRow = db
    .prepare(
      `SELECT w.*, o.ticket_code FROM willingness_requests w JOIN orders o ON o.id = w.order_id
       WHERE w.order_id = ? AND w.member_id = ?`
    )
    .get(orderId, req.user.id);

  if (!reqRow) {
    return res.status(404).json({ error: 'Permintaan kesediaan tidak ditemukan.' });
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE willingness_requests SET response = ?, note = ?, updated_at = ? WHERE order_id = ? AND member_id = ?`
  ).run(response, String(note || '').trim(), now, orderId, req.user.id);

  const label = response === 'willing' ? 'BERSEDIA' : 'TIDAK BERSEDIA';
  addNotification(
    `Respons Anggota (${reqRow.ticket_code})`,
    `${req.user.display_name} menyatakan ${label} menangani tiket ${reqRow.ticket_code}.`,
    'admin',
    reqRow.ticket_code
  );
  logActivity(
    req.user.id,
    req.user.display_name,
    'RESPONS_ANGGOTA',
    reqRow.ticket_code,
    `${label}${note ? ` — ${note}` : ''}`
  );

  return res.json({ ok: true, response });
});

/* ==================== REVIEWS ==================== */

app.get('/api/reviews/public', (_req, res) => {
  const orderRevs = db
    .prepare(
      `SELECT id, ticket_code, customer_name, package_label, assigned_member_name,
              rating, comment, feedback, photo_url, admin_reply, created_at
       FROM reviews WHERE status = 'approved' ORDER BY id DESC`
    )
    .all()
    .map((r) => ({ ...r, id: `ord-${r.id}` }));

  const srvRevs = db
    .prepare(
      `SELECT id, service_name AS package_label, customer_name,
              rating, comment, created_at
       FROM service_ratings WHERE status = 'approved' ORDER BY id DESC`
    )
    .all()
    .map((s) => ({
      id: `srv-${s.id}`,
      ticket_code: 'Survei Layanan',
      customer_name: s.customer_name,
      package_label: s.package_label,
      assigned_member_name: '',
      rating: s.rating,
      comment: s.comment,
      feedback: '',
      photo_url: '',
      admin_reply: '',
      created_at: s.created_at,
    }));

  const combined = [...orderRevs, ...srvRevs].sort((a, b) =>
    String(b.created_at).localeCompare(String(a.created_at))
  );
  res.json(combined);
});

app.get('/api/bot/config', (_req, res) => {
  const cfg = getBotConfig();
  res.json({
    autoReplyEnabled: cfg.autoReplyEnabled,
    botName: cfg.botName,
    welcomeMessage: cfg.welcomeMessage,
  });
});

app.post('/api/bot/chat', (req, res) => {
  const { message } = req.body || {};
  if (!message?.trim()) {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
  }
  const result = generateCustomerBotReply(message);
  return res.json({
    ok: true,
    botName: getBotConfig().botName,
    ...result,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/reviews', (req, res) => {
  const {
    ticketCode,
    rating,
    comment = '',
    feedback = '',
    photoUrl = '',
  } = req.body || {};
  const code = String(ticketCode || '').trim().toUpperCase();
  const numRating = Number(rating);

  if (!code || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'Nomor tiket dan rating 1–5 bintang wajib diisi.' });
  }

  const order = db
    .prepare('SELECT * FROM orders WHERE UPPER(ticket_code) = ?')
    .get(code);
  if (!order) {
    return res.status(404).json({ error: `Tiket ${code} tidak ditemukan.` });
  }
  if (order.status !== 'Selesai') {
    return res.status(400).json({ error: 'Ulasan hanya dapat dikirim setelah layanan berstatus Selesai.' });
  }

  const existing = db
    .prepare('SELECT id FROM reviews WHERE order_id = ?')
    .get(order.id);
  if (existing) {
    return res.status(409).json({ error: `Ulasan untuk tiket ${code} sudah pernah dikirim.` });
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO reviews (
        order_id, ticket_code, customer_name, package_label,
        assigned_member_id, assigned_member_name,
        rating, comment, feedback, photo_url, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?)`
    )
    .run(
      order.id,
      order.ticket_code,
      order.customer_name,
      order.package_label,
      order.assigned_member_id || '',
      order.assigned_member_name || '',
      numRating,
      String(comment || '').trim(),
      String(feedback || '').trim(),
      String(photoUrl || '').trim(),
      now
    );

  // Record Stage 7: Penilaian Customer in order timeline history
  db.prepare(
    `INSERT INTO order_status_history (order_id, status, note, actor_name, created_at)
     VALUES (?, 'Penilaian Customer', ?, ?, ?)`
  ).run(
    order.id,
    `Customer memberi rating ${numRating}/5 bintang.`,
    order.customer_name,
    now
  );

  addNotification(
    `Ulasan Baru (${order.ticket_code})`,
    `${order.customer_name} memberikan rating ${numRating}/5 untuk ${order.package_label}.`,
    'pesanan',
    order.ticket_code
  );

  const created = db
    .prepare('SELECT * FROM reviews WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return res.status(201).json(created);
});

/* ==================== NOTIFICATIONS & INBOX CHAT ==================== */

app.get('/api/notifications', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 40')
    .all()
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      targetTab: n.target_tab,
      ticketCode: n.ticket_code,
      unread: !n.is_read,
      time: new Date(n.created_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    }));
  res.json(rows);
});

app.patch('/api/notifications/read-all', (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1').run();
  res.json({ ok: true });
});

app.patch('/api/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.get('/api/threads', (_req, res) => {
  const threads = db.prepare('SELECT * FROM chat_threads').all();
  const result = threads.map((t) => {
    const messages = db
      .prepare(
        `SELECT id, sender_type AS 'from', text, time_label AS time FROM chat_messages WHERE thread_id = ? ORDER BY id ASC`
      )
      .all(t.id);
    return {
      id: t.id,
      sender: t.sender,
      role: t.role,
      unread: Boolean(t.unread),
      time: messages[messages.length - 1]?.time || 'Posko',
      messages,
    };
  });
  res.json(result);
});

app.patch('/api/threads/read-all', (_req, res) => {
  db.prepare('UPDATE chat_threads SET unread = 0').run();
  res.json({ ok: true });
});

app.patch('/api/threads/:id/read', (req, res) => {
  db.prepare('UPDATE chat_threads SET unread = 0 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/threads/:id/messages', (req, res) => {
  const { text } = req.body || {};
  if (!text?.trim()) {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
  }
  const thread = db
    .prepare('SELECT * FROM chat_threads WHERE id = ?')
    .get(req.params.id);
  if (!thread) return res.status(404).json({ error: 'Thread tidak ditemukan.' });

  const now = new Date().toISOString();
  const timeLabel = nowTimeLabel();
  db.prepare(
    `INSERT INTO chat_messages (thread_id, sender_type, text, time_label, created_at)
     VALUES (?, 'me', ?, ?, ?)`
  ).run(thread.id, text.trim(), timeLabel, now);

  const botCfg = getBotConfig();
  const replyText =
    thread.id === 'thr-admin' && botCfg.autoReplyEnabled
      ? generateCustomerBotReply(text.trim()).reply
      : thread.id === 'thr-admin'
      ? 'Terima kasih pesannya! Admin Posko JASA KARTA telah menerima pesan Anda.'
      : 'Info layanan resmi JASA KARTA dapat dilihat langsung di halaman Beranda.';
  db.prepare(
    `INSERT INTO chat_messages (thread_id, sender_type, text, time_label, created_at)
     VALUES (?, 'them', ?, ?, ?)`
  ).run(thread.id, replyText, timeLabel, now);

  db.prepare(`UPDATE chat_threads SET unread = 0, updated_at = ? WHERE id = ?`).run(
    now,
    thread.id
  );

  const messages = db
    .prepare(
      `SELECT id, sender_type AS 'from', text, time_label AS time FROM chat_messages WHERE thread_id = ? ORDER BY id ASC`
    )
    .all(thread.id);
  return res.status(201).json({ id: thread.id, messages });
});

/* ==================== PRODUCTION STATIC FRONTEND ==================== */

const distDir = path.resolve(process.cwd(), 'dist');
if (!IS_VERCEL && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server JASA KARTA.' });
});

if (!IS_VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JASA KARTA Backend API running on http://localhost:${PORT}`);
  });
}

export default app;
