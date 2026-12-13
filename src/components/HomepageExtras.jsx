import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  MessageCircle,
  Search,
  ShieldCheck,
  Star,
  Ticket,
  Users,
} from 'lucide-react';
import KarangTarunaLogo from './KarangTarunaLogo';

function AnimatedCounter({ target }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const end = Number(target || 0);
    if (end === 0) {
      setVal(0);
      return undefined;
    }
    let frame = 0;
    const steps = 18;
    const timer = window.setInterval(() => {
      frame += 1;
      setVal(Math.round((end * frame) / steps));
      if (frame >= steps) window.clearInterval(timer);
    }, 24);
    return () => window.clearInterval(timer);
  }, [target]);
  return <>{val}</>;
}

export default function HomepageExtras({
  stats,
  admins,
  publicReviews,
  onStartBooking,
  onOpenTracking,
  onSecretAdminTrigger,
}) {
  return (
    <div className="home-extras-wrap">
      {/* Statistik Layanan Real-Time */}
      <section className="section-block reveal-block" aria-label="Statistik Layanan">
        <div className="stats-strip">
          <div className="stat-mini-card">
            <div className="stat-mini-val">
              <AnimatedCounter target={stats?.totalServices ?? 9} />
            </div>
            <div className="stat-mini-label">Layanan Warga</div>
          </div>
          <div className="stat-mini-card">
            <div className="stat-mini-val">
              <AnimatedCounter target={stats?.totalOrders ?? 0} />
            </div>
            <div className="stat-mini-label">Total Pesanan</div>
          </div>
          <div className="stat-mini-card">
            <div className="stat-mini-val">
              <AnimatedCounter target={stats?.activeMembers ?? 5} />
            </div>
            <div className="stat-mini-label">Anggota Siaga</div>
          </div>
          <div className="stat-mini-card">
            <div className="stat-mini-val">
              <AnimatedCounter target={stats?.approvedReviews ?? 0} />
            </div>
            <div className="stat-mini-label">Ulasan Warga</div>
          </div>
        </div>
      </section>

      {/* Keunggulan Layanan */}
      <section className="section-block reveal-block" aria-label="Keunggulan Layanan">
        <div className="section-header">
          <h3 className="section-title">Keunggulan JASA KARTA</h3>
        </div>
        <div className="usp-grid">
          <div className="usp-card">
            <span className="usp-icon-wrap" style={{ background: '#EFF6FF' }}>
              <ShieldCheck size={18} color="#0B63F6" />
            </span>
            <div className="usp-title">Pemuda Terverifikasi</div>
            <p className="usp-desc">
              Ditangani langsung oleh anggota resmi Karang Taruna Kecamatan Cikancung.
            </p>
          </div>
          <div className="usp-card">
            <span className="usp-icon-wrap" style={{ background: '#FEF3C7' }}>
              <Clock size={18} color="#D97706" />
            </span>
            <div className="usp-title">Respon Cepat & Jelas</div>
            <p className="usp-desc">
              Setiap pesanan mendapat nomor tiket unik dan pelacakan status 6 tahap.
            </p>
          </div>
          <div className="usp-card">
            <span className="usp-icon-wrap" style={{ background: '#DCFCE7' }}>
              <Award size={18} color="#16A34A" />
            </span>
            <div className="usp-title">Berbasis Kesepakatan</div>
            <p className="usp-desc">
              Admin memastikan anggota benar-benar bersedia sebelum ditugaskan ke lokasi.
            </p>
          </div>
        </div>
      </section>

      {/* Cara Kerja Pemesanan */}
      <section className="section-block reveal-block" aria-label="Cara Kerja Pemesanan">
        <div className="section-header">
          <h3 className="section-title">Cara Kerja Pemesanan</h3>
          <button
            type="button"
            className="section-link"
            onClick={onStartBooking}
          >
            Mulai Booking ›
          </button>
        </div>
        <div className="howto-grid">
          {[
            {
              step: '01',
              title: 'Pilih Layanan & Isi Form',
              desc: 'Tentukan paket, tanggal, jam, serta keperluan Anda.',
              icon: ClipboardCheck,
            },
            {
              step: '02',
              title: 'Terima Nomor Tiket',
              desc: 'Sistem membuat tiket unik & teruskan ke WhatsApp Admin.',
              icon: Ticket,
            },
            {
              step: '03',
              title: 'Penugasan Anggota',
              desc: 'Admin mengarahkan anggota yang bersedia & kirim infonya.',
              icon: Users,
            },
            {
              step: '04',
              title: 'Selesai & Beri Ulasan',
              desc: 'Lacak progres via tiket, lalu beri rating 1–5 bintang.',
              icon: CheckCircle2,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="howto-card">
                <div className="howto-top">
                  <span className="howto-num">{item.step}</span>
                  <Icon size={16} color="#0B63F6" />
                </div>
                <div className="howto-title">{item.title}</div>
                <p className="howto-desc">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Testimoni Pelanggan */}
      <section className="section-block reveal-block" aria-label="Testimoni Pelanggan">
        <div className="section-header">
          <h3 className="section-title">Testimoni Warga Cikancung</h3>
          <button
            type="button"
            className="section-link"
            onClick={onOpenTracking}
          >
            Lacak Tiket
          </button>
        </div>

        {publicReviews && publicReviews.length > 0 ? (
          <div className="package-list">
            {publicReviews.slice(0, 4).map((rev) => (
              <div key={rev.id} className="review-public-card">
                <div className="review-public-top">
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                      {rev.customer_name}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748B' }}>
                      {rev.package_label} • <strong>{rev.ticket_code}</strong>
                    </div>
                  </div>
                  <div className="review-stars-badge">
                    <Star size={12} fill="#F59E0B" color="#F59E0B" />
                    <span>{rev.rating}.0</span>
                  </div>
                </div>
                {rev.comment && (
                  <p className="review-public-comment">&ldquo;{rev.comment}&rdquo;</p>
                )}
                {rev.admin_reply && (
                  <div
                    style={{
                      marginTop: 6,
                      padding: '6px 9px',
                      borderRadius: 8,
                      background: '#EFF6FF',
                      fontSize: 11,
                      color: '#0C2F75',
                    }}
                  >
                    <strong>Admin JASA KARTA:</strong> {rev.admin_reply}
                  </div>
                )}
                {rev.photo_url && (
                  <img
                    src={rev.photo_url}
                    alt={`Dokumentasi ${rev.ticket_code}`}
                    className="review-saved-img"
                    style={{ maxHeight: 110 }}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-card" style={{ marginTop: 0, textAlign: 'center' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
              Ulasan terverifikasi akan tampil di sini
            </div>
            <p style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
              Setelah layanan selesai dan disetujui admin, ulasan warga muncul secara publik.
            </p>
          </div>
        )}
      </section>

      {/* Kontak Resmi Admin */}
      <section className="section-block reveal-block" aria-label="Kontak Resmi Admin">
        <div className="section-header">
          <h3 className="section-title">Kontak Resmi Admin</h3>
        </div>
        <div className="admin-contact-grid">
          {(admins || []).map((adm) => (
            <div key={adm.id} className="admin-official-card">
              <div className="admin-official-top">
                <div className="admin-avatar-badge">
                  {adm.name.charAt(0)}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="admin-official-name">{adm.name}</div>
                  <div className="admin-official-label">{adm.role}</div>
                  <div className="admin-availability-row">
                    <span
                      className={`avail-dot ${
                        adm.isConnected ? 'connected' : 'standby'
                      }`}
                    />
                    <span>
                      {adm.isConnected
                        ? 'Terhubung di sistem'
                        : 'Siap dihubungi via WhatsApp'}
                    </span>
                  </div>
                </div>
              </div>
              <a
                href={`https://wa.me/${adm.waNumber}?text=${encodeURIComponent(
                  `Halo ${adm.name}, saya ingin berkonsultasi mengenai layanan JASA KARTA Cikancung.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="wa-mini-btn"
                style={{ width: '100%', marginTop: 10 }}
              >
                <MessageCircle size={14} />
                <span>Chat WhatsApp ({adm.phoneDisplay})</span>
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Footer Profesional */}
      <footer className="site-footer reveal-block">
        <div className="footer-brand-row">
          <div className="footer-logo-box">
            <KarangTarunaLogo size={26} />
          </div>
          <div>
            <div className="footer-title">JASA KARTA</div>
            <div className="footer-sub">
              Pelayanan Jasa Terpadu • Karang Taruna Kecamatan Cikancung
            </div>
          </div>
        </div>
        <div className="footer-links-row">
          <button type="button" onClick={onStartBooking}>
            Form Booking
          </button>
          <button type="button" onClick={onOpenTracking}>
            <Search size={11} />
            Lacak Tiket
          </button>
        </div>
        <div
          className="footer-copy"
          onClick={onSecretAdminTrigger}
          style={{ cursor: 'default', userSelect: 'none' }}
        >
          © {new Date().getFullYear()} JASA KARTA — Karang Taruna Kecamatan Cikancung.
        </div>
      </footer>
    </div>
  );
}

