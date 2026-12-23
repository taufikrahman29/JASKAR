import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Ticket,
  User,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/client';

const FIVE_TRACK_STAGES = [
  {
    key: 'Menunggu Konfirmasi',
    title: '1. Menunggu Konfirmasi',
    badge: 'Pending',
    desc: 'Pesanan berhasil dikirim oleh pelanggan. Menunggu verifikasi admin.',
    icon: Clock,
  },
  {
    key: 'Pesanan Diterima',
    title: '2. Pesanan Diterima',
    badge: 'Confirmed',
    desc: 'Admin telah menerima dan mengonfirmasi pesanan. Pesanan siap diproses.',
    icon: CheckCircle2,
  },
  {
    key: 'Driver Menuju Lokasi',
    title: '3. Driver Menuju Lokasi',
    badge: 'On The Way',
    desc: 'Driver telah ditugaskan dan sedang menuju lokasi penjemputan pelanggan.',
    icon: Navigation,
  },
  {
    key: 'Dalam Perjalanan',
    title: '4. Dalam Perjalanan',
    badge: 'In Transit',
    desc: 'Pelanggan sudah dijemput. Perjalanan menuju lokasi tujuan sedang berlangsung.',
    icon: Car,
  },
  {
    key: 'Selesai',
    title: '5. Selesai',
    badge: 'Completed',
    desc: 'Perjalanan telah selesai. Terima kasih telah menggunakan layanan JASA KARTA!',
    icon: Award,
  },
];

function getFiveStageIndex(order) {
  if (!order) return -1;
  switch (order.status) {
    case 'Permintaan Masuk':
    case 'Pesanan Masuk':
    case 'Menunggu Konfirmasi':
      return 0;
    case 'Pesanan Diterima':
    case 'Mencari Anggota':
      return 1;
    case 'Driver Menuju Lokasi':
    case 'Tiba di Lokasi Penjemputan':
    case 'Anggota Ditugaskan':
      return 2;
    case 'Dalam Perjalanan':
    case 'Sedang Diproses':
      return 3;
    case 'Selesai':
      return 4;
    default:
      return 0;
  }
}

function formatDateTimeId(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export default function TrackingSection({ onOpenOrderModal }) {
  const [ticketInput, setTicketInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);

  const fetchLatestOrder = useCallback(async (code, silent = false) => {
    if (!code) return;
    if (!silent) {
      setIsLoading(true);
      setError('');
    }
    try {
      const order = await api.trackOrder(code);
      setTrackedOrder(order);
    } catch (err) {
      if (!silent) {
        setTrackedOrder(null);
        setError(err.message || `Kode booking ${code} tidak ditemukan.`);
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  const handleTrack = async (e) => {
    e.preventDefault();
    const code = ticketInput.trim().toUpperCase();
    if (!code) {
      setError('Masukkan nomor kode booking terlebih dahulu (contoh: JK-2612-0001).');
      return;
    }
    await fetchLatestOrder(code, false);
  };

  // Real-time polling every 10 seconds while a tracked order is open
  useEffect(() => {
    if (!trackedOrder?.ticketCode || trackedOrder.status === 'Selesai' || trackedOrder.status === 'Dibatalkan') {
      return undefined;
    }
    const timer = window.setInterval(() => {
      fetchLatestOrder(trackedOrder.ticketCode, true);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [trackedOrder?.ticketCode, trackedOrder?.status, fetchLatestOrder]);

  const activeStage = getFiveStageIndex(trackedOrder);

  return (
    <div className="tracking-card">
      <div className="booking-card-head" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Ticket size={17} color="#0B63F6" />
          <span>LACAK PESANAN</span>
        </div>
        {trackedOrder && (
          <span className="track-live-pill">
            <span className="track-live-dot" />
            <span>Live Update</span>
          </span>
        )}
      </div>

      <form className="tracking-search-row" onSubmit={handleTrack}>
        <label className="catalog-search-box" style={{ flex: 1, height: 42 }}>
          <Search size={16} color="#64748B" />
          <input
            type="text"
            value={ticketInput}
            onChange={(e) => setTicketInput(e.target.value.toUpperCase())}
            placeholder="Masukkan nomor kode booking (JK-2612-0001)"
            aria-label="Nomor kode booking"
          />
        </label>
        <button
          type="submit"
          className="primary-btn"
          style={{ width: 'auto', padding: '0 16px', height: 42, fontSize: 12.5 }}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 size={15} className="spin-icon" />
          ) : (
            <span>Lacak Pesanan</span>
          )}
        </button>
      </form>

      {error && (
        <div className="field-error" style={{ marginTop: 8 }}>
          {error}
        </div>
      )}

      {trackedOrder && (
        <div className="tracked-result-box page-enter">
          {/* Header & Quick Refresh */}
          <div className="tracked-head">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                <span className="ticket-pill" style={{ marginBottom: 0 }}>
                  {trackedOrder.ticketCode}
                </span>
                <span className="package-tag" style={{ marginBottom: 0 }}>
                  {trackedOrder.status}
                </span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                {trackedOrder.serviceName || trackedOrder.packageLabel} — {trackedOrder.packageLabel}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                className="back-circle-btn"
                style={{ width: 32, height: 32 }}
                title="Perbarui status sekarang"
                onClick={() => fetchLatestOrder(trackedOrder.ticketCode, false)}
              >
                <RefreshCw size={14} className={isLoading ? 'spin-icon' : undefined} />
              </button>
              <button
                type="button"
                className="section-link"
                onClick={() => onOpenOrderModal?.(trackedOrder)}
              >
                Detail ›
              </button>
            </div>
          </div>

          {/* Complete Order Info Grid */}
          <div className="track-info-grid">
            <div className="track-info-item">
              <User size={13} color="#0C2F75" />
              <div>
                <span>Pelanggan</span>
                <strong>{trackedOrder.customerName}</strong>
              </div>
            </div>
            <div className="track-info-item">
              <Calendar size={13} color="#0B63F6" />
              <div>
                <span>Tanggal Pemesanan</span>
                <strong>
                  {trackedOrder.scheduleDate}, {trackedOrder.scheduleTime}
                </strong>
              </div>
            </div>
            <div className="track-info-item">
              <MapPin size={13} color="#F59E0B" />
              <div>
                <span>Lokasi Penjemputan</span>
                <strong>
                  {trackedOrder.village} — {trackedOrder.address}
                </strong>
              </div>
            </div>
            <div className="track-info-item">
              <Navigation size={13} color="#0B63F6" />
              <div>
                <span>Lokasi Tujuan</span>
                <strong>{trackedOrder.destination || 'Sesuai koordinasi admin'}</strong>
              </div>
            </div>
            <div className="track-info-item">
              <UserCheck size={13} color="#16A34A" />
              <div>
                <span>Driver / Petugas</span>
                <strong>
                  {trackedOrder.assignedMemberName
                    ? `${trackedOrder.assignedMemberName}${
                        trackedOrder.vehicleNumber ? ` (${trackedOrder.vehicleNumber})` : ''
                      }`
                    : 'Menunggu penugasan admin'}
                </strong>
              </div>
            </div>
            <div className="track-info-item">
              <Clock size={13} color="#64748B" />
              <div>
                <span>Terakhir Diperbarui</span>
                <strong>{formatDateTimeId(trackedOrder.updatedAt)}</strong>
              </div>
            </div>
          </div>

          {/* 5-Stage Vertical Timeline */}
          {trackedOrder.status === 'Dibatalkan' ? (
            <div className="form-alert-banner" style={{ marginTop: 10, marginBottom: 0 }}>
              Pesanan ini berstatus Dibatalkan.
            </div>
          ) : (
            <div className="track-timeline-vertical" style={{ marginTop: 14 }}>
              {FIVE_TRACK_STAGES.map((st, idx) => {
                const Icon = st.icon;
                const isDone = activeStage > idx || (activeStage === 4 && idx === 4);
                const isCurrent = activeStage === idx && !(activeStage === 4 && idx === 4);
                const isCompletedStep = isDone;
                const histEntry = [...(trackedOrder.history || [])]
                  .reverse()
                  .find((h) => h.status === st.key);

                return (
                  <div
                    key={st.key}
                    className={`track-v-step ${isCompletedStep ? 'done' : ''} ${
                      isCurrent ? 'current' : ''
                    }`}
                  >
                    <div className="track-v-dot">
                      {isCompletedStep ? (
                        <Check size={13} strokeWidth={2.8} />
                      ) : (
                        <Icon size={13} />
                      )}
                    </div>
                    <div className="track-v-text">
                      <div className="track-v-head-row">
                        <span className="track-v-label">{st.title}</span>
                        <span
                          className={`track-stage-badge ${
                            isCompletedStep ? 'done' : isCurrent ? 'active' : 'next'
                          }`}
                        >
                          {st.badge}
                        </span>
                      </div>
                      <div className="track-v-sub">{st.desc}</div>

                      {idx === 2 && trackedOrder.assignedMemberName && (
                        <div className="track-driver-pill">
                          <UserCheck size={12} color="#059669" />
                          <span>
                            Driver: <strong>{trackedOrder.assignedMemberName}</strong>
                            {trackedOrder.vehicleNumber
                              ? ` • No. Kendaraan: ${trackedOrder.vehicleNumber}`
                              : ''}
                          </span>
                        </div>
                      )}

                      {idx === 3 && trackedOrder.tripNote && (
                        <div className="track-trip-note">
                          Catatan Perjalanan: <strong>{trackedOrder.tripNote}</strong>
                        </div>
                      )}

                      {histEntry && (
                        <div className="track-v-time">
                          {histEntry.note} • {formatDateTimeId(histEntry.created_at)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {trackedOrder.status === 'Selesai' && (
            <div className="track-thanks-banner">
              <CheckCircle2 size={16} color="#15803D" />
              <span>
                Terima kasih telah menggunakan layanan <strong>JASA KARTA</strong>!
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
