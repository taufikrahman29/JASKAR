import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  LogOut,
  MapPin,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';

export default function MemberDashboard({
  currentUser,
  onBack,
  onLogout,
  onDataChanged,
  onToast,
}) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [noteMap, setNoteMap] = useState({});

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.getMemberDashboard();
      setData(res);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleAvail = async () => {
    try {
      const next = !data?.member?.available;
      await api.toggleMyAvailability(next);
      onToast?.(
        next ? 'Status Anda diubah ke Siap Bertugas.' : 'Status Anda diubah ke Istirahat.'
      );
      await loadData();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleRespond = async (orderId, response) => {
    try {
      await api.respondToRequest(orderId, response, noteMap[orderId] || '');
      onToast?.(
        response === 'willing'
          ? 'Konfirmasi BERSEDIA dikirim ke Admin!'
          : 'Respons TIDAK BERSEDIA dikirim ke Admin.'
      );
      await loadData();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const member = data?.member || currentUser;

  return (
    <section className="booking-page page-enter" aria-label="Dashboard Anggota">
      <div className="booking-hero-bar">
        <button
          type="button"
          className="booking-back-btn"
          onClick={onBack}
          aria-label="Kembali"
        >
          <ArrowLeft size={18} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="booking-hero-eyebrow">DASHBOARD ANGGOTA KARANG TARUNA</div>
          <h1 className="booking-hero-title">{member.display_name}</h1>
        </div>
        <button
          type="button"
          className="ticket-badge-box"
          style={{ cursor: 'pointer' }}
          onClick={onLogout}
        >
          <LogOut size={13} color="#FCA5A5" />
          <span>Keluar</span>
        </button>
      </div>

      {/* Profil & Ketersediaan Anggota */}
      <div className="booking-card" style={{ marginBottom: 12 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 800 }}>
              {member.unit} • {member.village}
            </div>
            <div style={{ fontSize: 12, color: '#64748B' }}>
              Keahlian: {member.specialty} • WA: {member.phone}
            </div>
          </div>
          <button
            type="button"
            className={`willing-toggle-btn ${member.available ? 'willing' : ''}`}
            onClick={handleToggleAvail}
          >
            {member.available ? 'Siap Tugas ✓' : 'Sedang Istirahat'}
          </button>
        </div>
      </div>

      {/* Daftar Permintaan Kesediaan */}
      <div className="booking-card" style={{ marginBottom: 12 }}>
        <div className="booking-card-head">
          <ShieldCheck size={16} color="#0B63F6" />
          <span>Permintaan Kesediaan dari Admin</span>
        </div>

        {isLoading ? (
          <div className="skeleton-card" />
        ) : (data?.requests || []).length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.requests.map((req) => (
              <div
                key={req.id}
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span className="ticket-pill" style={{ marginBottom: 0 }}>
                    {req.ticket_code}
                  </span>
                  <span className="package-tag" style={{ marginBottom: 0 }}>
                    {req.response === 'willing'
                      ? 'Anda Bersedia'
                      : req.response === 'declined'
                      ? 'Anda Menolak'
                      : 'Menunggu Respons Anda'}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                  {req.package_label}
                </div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>
                  <MapPin size={12} style={{ display: 'inline', marginRight: 4 }} />
                  {req.village} — {req.address}
                </div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                  <Calendar size={12} style={{ display: 'inline', marginRight: 4 }} />
                  {req.schedule_date}, {req.schedule_time}
                </div>
                <div style={{ fontSize: 12, color: '#334155', marginTop: 4 }}>
                  <strong>Keperluan:</strong> {req.description}
                </div>

                {req.response === 'pending' && (
                  <div style={{ marginTop: 10 }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Catatan singkat (opsional)"
                      style={{ marginBottom: 8, padding: '7px 10px', fontSize: 12 }}
                      value={noteMap[req.order_id] || ''}
                      onChange={(e) =>
                        setNoteMap((m) => ({ ...m, [req.order_id]: e.target.value }))
                      }
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="wa-submit-btn"
                        style={{ padding: '8px 12px', fontSize: 12 }}
                        onClick={() => handleRespond(req.order_id, 'willing')}
                      >
                        <CheckCircle2 size={14} />
                        <span>Bersedia</span>
                      </button>
                      <button
                        type="button"
                        className="secondary-btn"
                        style={{
                          padding: '8px 12px',
                          fontSize: 12,
                          color: '#DC2626',
                          borderColor: '#FECACA',
                        }}
                        onClick={() => handleRespond(req.order_id, 'declined')}
                      >
                        <XCircle size={14} />
                        <span>Tidak Bersedia</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center', padding: 12 }}>
            Belum ada permintaan kesediaan baru dari admin.
          </div>
        )}
      </div>

      {/* Riwayat Penugasan */}
      <div className="booking-card">
        <div className="booking-card-head">
          <UserCheck size={16} color="#059669" />
          <span>Riwayat Penugasan Anda ({data?.assignments?.length || 0})</span>
        </div>
        {(data?.assignments || []).length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.assignments.map((ord) => (
              <div key={ord.id} className="package-card">
                <div className="package-info">
                  <span className="package-tag">{ord.status}</span>
                  <div className="package-name">{ord.packageLabel}</div>
                  <div className="package-meta">
                    {ord.ticketCode} • {ord.customerName} • {ord.village}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center', padding: 12 }}>
            Belum ada pesanan yang ditugaskan kepada Anda.
          </div>
        )}
      </div>
    </section>
  );
}

