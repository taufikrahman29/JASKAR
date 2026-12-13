import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Search,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/client';

const TRACK_STAGES = [
  { key: 'Pesanan Masuk', label: 'Pesanan Masuk — Customer mengirim permintaan layanan' },
  { key: 'Menunggu Konfirmasi', label: 'Menunggu Konfirmasi — Admin memeriksa pesanan' },
  { key: 'Mencari Anggota', label: 'Mencari Anggota — Admin mencari anggota tersedia' },
  { key: 'Anggota Ditugaskan', label: 'Anggota Ditugaskan — Admin menentukan pelaksana' },
  { key: 'Sedang Diproses', label: 'Sedang Diproses — Anggota mulai menjalankan tugas' },
  { key: 'Selesai', label: 'Selesai — Anggota menyelesaikan layanan' },
  { key: 'Penilaian Customer', label: 'Penilaian Customer — Rating dan ulasan dikirim' },
];

function getStageProgressIndex(order) {
  if (!order) return -1;
  if (order.review) return 6;
  switch (order.status) {
    case 'Pesanan Masuk':
      return 0;
    case 'Menunggu Konfirmasi':
      return 1;
    case 'Mencari Anggota':
      return 2;
    case 'Anggota Ditugaskan':
      return 3;
    case 'Sedang Diproses':
      return 4;
    case 'Selesai':
      return 5;
    default:
      return 0;
  }
}

export default function TrackingSection({ onOpenOrderModal }) {
  const [ticketInput, setTicketInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);

  const handleTrack = async (e) => {
    e.preventDefault();
    const code = ticketInput.trim().toUpperCase();
    if (!code) {
      setError('Masukkan nomor tiket terlebih dahulu (contoh: JK-2612-0001).');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const order = await api.trackOrder(code);
      setTrackedOrder(order);
    } catch (err) {
      setTrackedOrder(null);
      setError(err.message || `Tiket ${code} tidak ditemukan.`);
    } finally {
      setIsLoading(false);
    }
  };

  const activeStage = getStageProgressIndex(trackedOrder);

  return (
    <div className="tracking-card">
      <div className="booking-card-head" style={{ marginBottom: 10 }}>
        <Ticket size={16} color="#0B63F6" />
        <span>Lacak Status Pesanan</span>
      </div>
      <form className="tracking-search-row" onSubmit={handleTrack}>
        <label className="catalog-search-box" style={{ flex: 1, height: 40 }}>
          <Search size={16} color="#64748B" />
          <input
            type="text"
            value={ticketInput}
            onChange={(e) => setTicketInput(e.target.value.toUpperCase())}
            placeholder="Masukkan nomor tiket (misal JK-2612-0001)"
            aria-label="Nomor tiket pelacakan"
          />
        </label>
        <button
          type="submit"
          className="primary-btn"
          style={{ width: 'auto', padding: '0 16px', height: 40 }}
          disabled={isLoading}
        >
          {isLoading ? <Loader2 size={15} className="spin-icon" /> : 'Lacak'}
        </button>
      </form>

      {error && (
        <div className="field-error" style={{ marginTop: 8 }}>
          {error}
        </div>
      )}

      {trackedOrder && (
        <div className="tracked-result-box page-enter">
          <div className="tracked-head">
            <div>
              <span className="ticket-pill" style={{ marginBottom: 4 }}>
                {trackedOrder.ticketCode}
              </span>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                {trackedOrder.packageLabel}
              </div>
              <div style={{ fontSize: 11.5, color: '#64748B' }}>
                {trackedOrder.customerName} • {trackedOrder.village}
              </div>
            </div>
            <button
              type="button"
              className="section-link"
              onClick={() => onOpenOrderModal?.(trackedOrder)}
            >
              Detail ›
            </button>
          </div>

          {trackedOrder.status === 'Dibatalkan' ? (
            <div className="form-alert-banner" style={{ marginTop: 10, marginBottom: 0 }}>
              Pesanan ini berstatus Dibatalkan.
            </div>
          ) : (
            <div className="track-timeline-vertical">
              {TRACK_STAGES.map((st, idx) => {
                const done = activeStage >= idx;
                const current = activeStage === idx;
                const histEntry = trackedOrder.history?.find(
                  (h) => h.status === st.key
                );
                return (
                  <div
                    key={st.key}
                    className={`track-v-step ${done ? 'done' : ''} ${
                      current ? 'current' : ''
                    }`}
                  >
                    <div className="track-v-dot">
                      {done ? <CheckCircle2 size={13} /> : idx + 1}
                    </div>
                    <div className="track-v-text">
                      <div className="track-v-label">{st.label}</div>
                      {histEntry && (
                        <div className="track-v-time">{histEntry.note}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {trackedOrder.assignedMemberName && (
            <div className="tracked-member-chip">
              <UserCheck size={14} color="#059669" />
              <span>
                Petugas: <strong>{trackedOrder.assignedMemberName}</strong> (
                {trackedOrder.assignedMemberUnit})
              </span>
            </div>
          )}

          <div className="tracked-meta-mini">
            <span>
              <MapPin size={12} color="#F59E0B" /> {trackedOrder.address}
            </span>
            <span>
              <Clock size={12} color="#0B63F6" /> {trackedOrder.scheduleDate},{' '}
              {trackedOrder.scheduleTime}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
