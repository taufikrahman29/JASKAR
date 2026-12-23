import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bell,
  Bike,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  History,
  Home,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Power,
  Star,
  User,
  Wallet,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { compressImageFile } from '../utils/imageCompress';

const formatRupiah = (n) =>
  `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

function playDriverOfferChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.12);
      osc.stop(ctx.currentTime + idx * 0.12 + 0.26);
    });
  } catch {
    // ignore audio autoplay restriction
  }
}

export default function DriverDashboard({ onLogout, onBackToSite, onToast }) {
  const [tab, setTab] = useState('tasks'); // tasks | history | earnings | profile
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [gpsState, setGpsState] = useState({ status: 'idle', message: '', lat: null, lng: null, accuracy: null });
  const [rejectReasons, setRejectReasons] = useState({});
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    waNumber: '',
    vehicleType: 'Motor',
    vehicleBrand: '',
    plateNumber: '',
    avatarUrl: '',
  });
  const [notifPerm, setNotifPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const seenOffersRef = useRef(new Set());
  const avatarInputRef = useRef(null);
  const watchIdRef = useRef(null);
  const lastSentLocRef = useRef(0);

  const fetchDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getDriverDashboard();
      setData(res);
      if (res?.driver) {
        setProfileForm((prev) =>
          prev.fullName
            ? prev
            : {
                fullName: res.driver.fullName || '',
                waNumber: res.driver.waNumber || '',
                vehicleType: res.driver.vehicleType || 'Motor',
                vehicleBrand: res.driver.vehicleBrand || '',
                plateNumber: res.driver.plateNumber || '',
                avatarUrl: res.driver.avatarUrl || '',
              }
        );
        if (res.driver.latestLocation) {
          setGpsState((g) => ({
            ...g,
            status: g.status === 'error' ? 'error' : 'ready',
            lat: res.driver.latestLocation.latitude,
            lng: res.driver.latestLocation.longitude,
            accuracy: res.driver.latestLocation.accuracy,
          }));
        }
      }

      const offers = res?.pendingOffers || [];
      for (const off of offers) {
        if (!seenOffersRef.current.has(off.assignmentId)) {
          seenOffersRef.current.add(off.assignmentId);
          playDriverOfferChime();
          onToast?.(`Pesanan Baru Masuk: ${off.ticketCode} (${off.distanceLabel})`);
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              if (navigator.serviceWorker?.controller) {
                navigator.serviceWorker.ready.then((reg) =>
                  reg.showNotification(`Order Baru JASKAR (${off.ticketCode})`, {
                    body: `Jemput: ${off.pickupAddress} • Jarak: ${off.distanceLabel}`,
                    tag: `jaskar-offer-${off.assignmentId}`,
                  })
                );
              } else {
                new Notification(`Order Baru JASKAR (${off.ticketCode})`, {
                  body: `Jemput: ${off.pickupAddress} • Jarak: ${off.distanceLabel}`,
                });
              }
            } catch {
              // ignore notification error
            }
          }
        }
      }
    } catch (err) {
      if (!silent) onToast?.(err.message || 'Gagal memuat dashboard driver.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    fetchDashboard(false);
    const timer = window.setInterval(() => fetchDashboard(true), 4500);
    return () => window.clearInterval(timer);
  }, [fetchDashboard]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const pushDriverGps = useCallback(async (lat, lng, accuracy) => {
    const now = Date.now();
    if (now - lastSentLocRef.current < 4000) return;
    lastSentLocRef.current = now;
    try {
      await api.updateDriverLocation({ latitude: lat, longitude: lng, accuracy });
    } catch {
      // silent retry
    }
  }, []);

  const requestSingleGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState({ status: 'error', message: 'Browser tidak mendukung GPS.', lat: null, lng: null, accuracy: null });
      return;
    }
    setGpsState((g) => ({ ...g, status: 'loading', message: 'Mengambil koordinat GPS...' }));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const accuracy = Number.isFinite(pos.coords.accuracy) ? Number(pos.coords.accuracy.toFixed(1)) : null;
        setGpsState({ status: 'ready', message: 'GPS aktif & terupdate.', lat, lng, accuracy });
        lastSentLocRef.current = 0;
        await pushDriverGps(lat, lng, accuracy);
        fetchDashboard(true);
      },
      (err) => {
        setGpsState({
          status: 'error',
          message:
            err?.code === 1
              ? 'Izin lokasi ditolak. Aktifkan izin GPS pada browser.'
              : 'GPS tidak aktif atau sinyal tidak ditemukan.',
          lat: null,
          lng: null,
          accuracy: null,
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, [fetchDashboard, pushDriverGps]);

  const isOnline = Boolean(data?.driver?.isOnline);
  useEffect(() => {
    if (!isOnline) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    requestSingleGps();
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const accuracy = Number.isFinite(pos.coords.accuracy) ? Number(pos.coords.accuracy.toFixed(1)) : null;
          setGpsState({ status: 'ready', message: 'GPS realtime aktif.', lat, lng, accuracy });
          pushDriverGps(lat, lng, accuracy);
        },
        (err) => {
          setGpsState((g) => ({
            ...g,
            status: 'error',
            message: err?.code === 1 ? 'Izin GPS ditolak oleh browser.' : 'Sinyal GPS terputus.',
          }));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    }
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [isOnline, pushDriverGps, requestSingleGps]);

  const handleToggleOnline = async () => {
    if (!data?.driver) return;
    setBusyId('toggle-online');
    try {
      const next = !data.driver.isOnline;
      await api.updateDriverStatus({ isOnline: next });
      onToast?.(next ? 'Status Anda sekarang ONLINE.' : 'Status Anda sekarang OFFLINE.');
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleToggleWilling = async () => {
    if (!data?.driver) return;
    setBusyId('toggle-willing');
    try {
      const next = !data.driver.isWilling;
      await api.updateDriverStatus({ isWilling: next });
      onToast?.(next ? 'Anda siap & bersedia menerima order.' : 'Status diubah menjadi Tidak Bersedia.');
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleRespondOffer = async (assignmentId, action) => {
    setBusyId(`offer-${assignmentId}`);
    try {
      await api.respondDriverAssignment(assignmentId, action, rejectReasons[assignmentId] || '');
      onToast?.(
        action === 'accept'
          ? 'Pesanan diterima! Silakan menuju lokasi penjemputan.'
          : 'Penawaran pesanan ditolak.'
      );
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleAdvanceTrip = async (orderId, nextStatus) => {
    setBusyId(`trip-${orderId}`);
    try {
      await api.updateDriverTripStatus(orderId, nextStatus);
      onToast?.(`Status perjalanan diperbarui: ${nextStatus}`);
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusyId('save-profile');
    try {
      await api.updateDriverProfile(profileForm);
      onToast?.('Profil driver & identitas kendaraan tersimpan.');
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      const up = await api.uploadPhoto(file.name, compressed);
      setProfileForm((p) => ({ ...p, avatarUrl: up.url }));
      onToast?.('Foto profil diunggah. Klik Simpan Profil untuk menerapkan.');
    } catch (err) {
      onToast?.(err.message || 'Gagal mengunggah foto.');
    }
  };

  const driver = data?.driver;
  const activeOrder = data?.activeOrder;
  const pendingOffers = data?.pendingOffers || [];
  const earnings = data?.earnings || { today: 0, week: 0, total: 0, completedCount: 0 };
  const tripHistory = data?.tripHistory || [];
  const reviews = data?.reviews || [];

  return (
    <div style={{ minHeight: '100vh', background: '#F1F5F9', paddingBottom: 78 }}>
      {/* Compact App Top Bar */}
      <header
        style={{
          background: 'linear-gradient(135deg, #0C2F75 0%, #0B63F6 100%)',
          color: '#FFFFFF',
          padding: '12px 16px',
          position: 'sticky',
          top: 0,
          zIndex: 30,
          boxShadow: '0 4px 14px rgba(12, 47, 117, 0.2)',
        }}
      >
        <div style={{ maxWidth: 540, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <img
              src={driver?.avatarUrl || '/logo-jaskar-driver.jpg'}
              alt={driver?.fullName || 'Driver JASKAR'}
              style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover', border: '2px solid #FBBF24', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {driver?.fullName || 'JASKAR Driver'}
              </div>
              <div style={{ fontSize: 11, color: '#DBEAFE', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {driver ? `${driver.vehicleType} ${driver.vehicleBrand} • ${driver.plateNumber || '-'}` : 'Mitra Pengemudi'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {typeof Notification !== 'undefined' && notifPerm !== 'granted' && (
              <button
                type="button"
                title="Aktifkan Notifikasi"
                aria-label="Aktifkan Notifikasi"
                onClick={async () => {
                  const res = await Notification.requestPermission();
                  setNotifPerm(res);
                }}
                style={{
                  width: 34, height: 34, borderRadius: 10, border: 'none',
                  background: 'rgba(251, 191, 36, 0.22)', color: '#FDE68A',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                }}
              >
                <Bell size={16} />
              </button>
            )}
            <button
              type="button"
              title="Website Utama"
              aria-label="Website Utama"
              onClick={onBackToSite}
              style={{
                width: 34, height: 34, borderRadius: 10, border: 'none',
                background: 'rgba(255, 255, 255, 0.16)', color: '#FFFFFF',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              }}
            >
              <Home size={16} />
            </button>
            <button
              type="button"
              title="Keluar"
              aria-label="Keluar"
              onClick={onLogout}
              style={{
                width: 34, height: 34, borderRadius: 10, border: 'none',
                background: 'rgba(239, 68, 68, 0.9)', color: '#FFFFFF',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Mobile Container */}
      <main style={{ maxWidth: 540, margin: '0 auto', padding: '12px 12px 24px' }}>
        {loading && !data ? (
          <div className="booking-card" style={{ textAlign: 'center', padding: 36 }}>
            <Loader2 size={24} className="spin-icon" color="#0B63F6" />
            <div style={{ marginTop: 8, fontSize: 13, color: '#475569' }}>Memuat dashboard driver...</div>
          </div>
        ) : (
          <>
            {/* Status & GPS Quick Card */}
            <div className="booking-card" style={{ marginBottom: 12, padding: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  disabled={busyId === 'toggle-online' || !driver?.isActive}
                  onClick={handleToggleOnline}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '11px 10px', borderRadius: 12, border: 'none', fontWeight: 800, fontSize: 13,
                    cursor: 'pointer',
                    background: driver?.isOnline ? '#16A34A' : '#E2E8F0',
                    color: driver?.isOnline ? '#FFFFFF' : '#334155',
                  }}
                >
                  <Power size={15} />
                  <span>{driver?.isOnline ? 'ONLINE' : 'OFFLINE'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyId === 'toggle-willing' || !driver?.isOnline || !driver?.isActive}
                  onClick={handleToggleWilling}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '11px 10px', borderRadius: 12, fontWeight: 700, fontSize: 12.5,
                    cursor: driver?.isOnline ? 'pointer' : 'not-allowed',
                    border: driver?.isWilling ? '1.5px solid #0B63F6' : '1.5px solid #CBD5E1',
                    background: driver?.isWilling ? '#EFF6FF' : '#F8FAFC',
                    color: driver?.isWilling ? '#1D4ED8' : '#64748B',
                  }}
                >
                  <CheckCircle2 size={15} />
                  <span>{driver?.isWilling ? 'Bersedia Order' : 'Tdk Bersedia'}</span>
                </button>
              </div>

              {/* Compact GPS & Readiness Row */}
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 11.5, color: gpsState.status === 'error' ? '#DC2626' : '#475569', display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                  {gpsState.status === 'error' ? <AlertCircle size={14} color="#DC2626" style={{ flexShrink: 0 }} /> : <MapPin size={14} color="#0B63F6" style={{ flexShrink: 0 }} />}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {gpsState.lat !== null
                      ? `GPS: ${gpsState.lat}, ${gpsState.lng}${gpsState.accuracy ? ` (±${Math.round(gpsState.accuracy)}m)` : ''}`
                      : gpsState.message || 'Aktifkan ONLINE untuk GPS'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={requestSingleGps}
                  style={{
                    border: '1px solid #CBD5E1', background: '#FFFFFF', borderRadius: 8,
                    padding: '4px 8px', fontSize: 11, fontWeight: 700, color: '#0C2F75',
                    display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', flexShrink: 0,
                  }}
                >
                  <Crosshair size={12} />
                  <span>GPS</span>
                </button>
              </div>

              {!driver?.eligible && (
                <div style={{ marginTop: 8, fontSize: 11.5, fontWeight: 600, color: '#B45309', background: '#FEF3C7', padding: '6px 10px', borderRadius: 8 }}>
                  ⚠️ {driver?.ineligibleReason}
                </div>
              )}
            </div>

            {/* Quick Summary Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <div className="booking-card" style={{ padding: '10px 12px', marginBottom: 0 }}>
                <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Pendapatan Hari Ini</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: '#0C2F75', marginTop: 2 }}>{formatRupiah(earnings.today)}</div>
              </div>
              <div className="booking-card" style={{ padding: '10px 12px', marginBottom: 0 }}>
                <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Perjalanan Selesai</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: '#16A34A', marginTop: 2 }}>{earnings.completedCount} Trip</div>
              </div>
            </div>

            {/* Incoming Order Offers */}
            {pendingOffers.map((off) => (
              <div
                key={off.assignmentId}
                className="booking-card page-enter"
                style={{ border: '2px solid #0B63F6', background: '#EFF6FF', marginBottom: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="ticket-pill" style={{ marginBottom: 0, background: '#0B63F6', color: '#FFFFFF' }}>
                    <Bell size={13} />
                    <span>ORDER MASUK • {off.ticketCode}</span>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#1D4ED8' }}>
                    {off.distanceLabel} • ~{off.estimatedMinutes} mnt
                  </span>
                </div>

                <div className="booking-summary-box" style={{ background: '#FFFFFF', marginBottom: 10 }}>
                  <div className="summary-row">
                    <span>Layanan</span>
                    <strong>{off.serviceName || off.packageLabel}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Pelanggan</span>
                    <strong>{off.customerName} ({off.customerWa})</strong>
                  </div>
                  <div className="summary-row">
                    <span>Jemput</span>
                    <strong>{off.pickupAddress}</strong>
                  </div>
                  {off.destination && (
                    <div className="summary-row">
                      <span>Tujuan</span>
                      <strong>{off.destination}</strong>
                    </div>
                  )}
                  <div className="summary-row">
                    <span>Estimasi Tarif</span>
                    <strong style={{ color: '#15803D' }}>
                      {off.estimatedFare > 0 ? formatRupiah(off.estimatedFare) : 'Sesuai konfirmasi admin'}
                    </strong>
                  </div>
                  {(off.description || off.notes) && (
                    <div className="summary-row">
                      <span>Catatan</span>
                      <strong>{[off.description, off.notes].filter(Boolean).join(' — ')}</strong>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  className="form-control"
                  style={{ marginBottom: 8, background: '#FFFFFF' }}
                  placeholder="Alasan penolakan (opsional)"
                  value={rejectReasons[off.assignmentId] || ''}
                  onChange={(e) => setRejectReasons((r) => ({ ...r, [off.assignmentId]: e.target.value }))}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    disabled={busyId === `offer-${off.assignmentId}`}
                    className="primary-btn"
                    style={{ background: '#16A34A', padding: '11px 10px' }}
                    onClick={() => handleRespondOffer(off.assignmentId, 'accept')}
                  >
                    <CheckCircle2 size={16} />
                    <span>TERIMA</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `offer-${off.assignmentId}`}
                    onClick={() => handleRespondOffer(off.assignmentId, 'reject')}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      padding: '11px 10px', borderRadius: 12, border: '1.5px solid #FCA5A5',
                      background: '#FFFFFF', color: '#DC2626', fontWeight: 800, fontSize: 13, cursor: 'pointer',
                    }}
                  >
                    <XCircle size={16} />
                    <span>TOLAK</span>
                  </button>
                </div>
              </div>
            ))}

            {/* TAB 1: ACTIVE TRIP */}
            {tab === 'tasks' && (
              <div className="booking-card">
                <div className="booking-card-head">
                  <Navigation size={16} color="#0C2F75" />
                  <span>Pesanan Aktif</span>
                </div>

                {!activeOrder ? (
                  <div style={{ textAlign: 'center', padding: '22px 10px', color: '#64748B', fontSize: 13 }}>
                    Belum ada perjalanan aktif. Aktifkan <strong>ONLINE</strong> &amp; <strong>Bersedia Order</strong> untuk menerima tugas.
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <span className="ticket-pill" style={{ marginBottom: 0 }}>{activeOrder.ticketCode}</span>
                      <span className="duty-pill on">{activeOrder.status}</span>
                    </div>

                    <div className="booking-summary-box" style={{ marginBottom: 12 }}>
                      <div className="summary-row">
                        <span>Pelanggan</span>
                        <strong>{activeOrder.customerName} ({activeOrder.customerWa})</strong>
                      </div>
                      <div className="summary-row">
                        <span>Layanan</span>
                        <strong>{activeOrder.serviceName}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Jemput</span>
                        <strong>{activeOrder.formattedAddress || activeOrder.address}</strong>
                      </div>
                      {activeOrder.destination && (
                        <div className="summary-row">
                          <span>Tujuan</span>
                          <strong>{activeOrder.destination}</strong>
                        </div>
                      )}
                      <div className="summary-row">
                        <span>Keperluan</span>
                        <strong>{activeOrder.description}</strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                      {activeOrder.pickupMapUrl && (
                        <a href={activeOrder.pickupMapUrl} target="_blank" rel="noopener noreferrer" className="gps-link-btn">
                          <ExternalLink size={13} />
                          <span>Google Maps</span>
                        </a>
                      )}
                      <a
                        href={`https://wa.me/${String(activeOrder.customerWa || '').replace(/\D/g, '').replace(/^0/, '62')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="gps-link-btn"
                      >
                        <MessageCircle size={13} />
                        <span>WhatsApp Pelanggan</span>
                      </a>
                    </div>

                    {activeOrder.status === 'Driver Menuju Lokasi' && (
                      <button
                        type="button"
                        disabled={busyId === `trip-${activeOrder.id}`}
                        className="primary-btn"
                        onClick={() => handleAdvanceTrip(activeOrder.id, 'Tiba di Lokasi Penjemputan')}
                      >
                        <MapPin size={16} />
                        <span>Tiba di Lokasi Penjemputan</span>
                      </button>
                    )}
                    {activeOrder.status === 'Tiba di Lokasi Penjemputan' && (
                      <button
                        type="button"
                        disabled={busyId === `trip-${activeOrder.id}`}
                        className="primary-btn"
                        onClick={() => handleAdvanceTrip(activeOrder.id, 'Dalam Perjalanan')}
                      >
                        <Navigation size={16} />
                        <span>Mulai Perjalanan</span>
                      </button>
                    )}
                    {activeOrder.status === 'Dalam Perjalanan' && (
                      <button
                        type="button"
                        disabled={busyId === `trip-${activeOrder.id}`}
                        className="primary-btn"
                        style={{ background: '#16A34A' }}
                        onClick={() => handleAdvanceTrip(activeOrder.id, 'Selesai')}
                      >
                        <Award size={16} />
                        <span>Selesaikan Pesanan</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: TRIP HISTORY */}
            {tab === 'history' && (
              <div className="booking-card">
                <div className="booking-card-head">
                  <History size={16} color="#0C2F75" />
                  <span>Riwayat Perjalanan ({tripHistory.length})</span>
                </div>
                {tripHistory.length === 0 ? (
                  <div style={{ color: '#64748B', fontSize: 13 }}>Belum ada riwayat perjalanan.</div>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {tripHistory.map((h) => (
                      <div key={h.assignmentId} className="booking-summary-box">
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <strong>{h.ticketCode} • {h.customerName}</strong>
                          <span className="duty-pill off">{h.status}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#475569' }}>
                          {h.pickupAddress}{h.destination ? ` → ${h.destination}` : ''}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                          Jarak: {h.distanceLabel} • Tarif: {formatRupiah(h.estimatedFare)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: EARNINGS */}
            {tab === 'earnings' && (
              <div className="booking-card">
                <div className="booking-card-head">
                  <Wallet size={16} color="#0C2F75" />
                  <span>Rekap Pendapatan</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div className="booking-summary-box">
                    <div style={{ fontSize: 11, color: '#64748B' }}>Hari Ini</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: '#0C2F75' }}>{formatRupiah(earnings.today)}</div>
                  </div>
                  <div className="booking-summary-box">
                    <div style={{ fontSize: 11, color: '#64748B' }}>Minggu Ini</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: '#0C2F75' }}>{formatRupiah(earnings.week)}</div>
                  </div>
                  <div className="booking-summary-box">
                    <div style={{ fontSize: 11, color: '#64748B' }}>Total Pendapatan</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: '#16A34A' }}>{formatRupiah(earnings.total)}</div>
                  </div>
                  <div className="booking-summary-box">
                    <div style={{ fontSize: 11, color: '#64748B' }}>Trip Selesai</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: '#0F172A' }}>{earnings.completedCount}</div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: PROFILE & REVIEWS */}
            {tab === 'profile' && (
              <div style={{ display: 'grid', gap: 12 }}>
                <form className="booking-card" onSubmit={handleSaveProfile}>
                  <div className="booking-card-head">
                    <User size={16} color="#0C2F75" />
                    <span>Profil & Kendaraan</span>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Nama Lengkap</label>
                    <input
                      type="text"
                      className="form-control"
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nomor WhatsApp</label>
                    <input
                      type="text"
                      className="form-control"
                      value={profileForm.waNumber}
                      onChange={(e) => setProfileForm((p) => ({ ...p, waNumber: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kendaraan</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <select
                        className="form-control"
                        style={{ maxWidth: 105 }}
                        value={profileForm.vehicleType}
                        onChange={(e) => setProfileForm((p) => ({ ...p, vehicleType: e.target.value }))}
                      >
                        <option value="Motor">Motor</option>
                        <option value="Mobil">Mobil</option>
                      </select>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Merek (Honda Beat)"
                        value={profileForm.vehicleBrand}
                        onChange={(e) => setProfileForm((p) => ({ ...p, vehicleBrand: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Plat Nomor</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="D 1234 ABC"
                      value={profileForm.plateNumber}
                      onChange={(e) => setProfileForm((p) => ({ ...p, plateNumber: e.target.value.toUpperCase() }))}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      style={{
                        border: '1px solid #CBD5E1', background: '#FFFFFF', borderRadius: 10,
                        padding: '9px 12px', fontSize: 12.5, fontWeight: 700, color: '#334155',
                        display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer',
                      }}
                    >
                      <ImagePlus size={15} />
                      <span>Foto</span>
                    </button>
                    <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
                    <button type="submit" disabled={busyId === 'save-profile'} className="primary-btn" style={{ flex: 1 }}>
                      <CheckCircle2 size={15} />
                      <span>Simpan Profil</span>
                    </button>
                  </div>
                </form>

                <div className="booking-card">
                  <div className="booking-card-head">
                    <Star size={16} color="#F59E0B" />
                    <span>Rating Pelanggan ({driver?.ratingAvg || 0} ★)</span>
                  </div>
                  {reviews.length === 0 ? (
                    <div style={{ color: '#64748B', fontSize: 13 }}>Belum ada ulasan dari pelanggan.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {reviews.map((rev) => (
                        <div key={rev.id} className="booking-summary-box">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>{rev.customerName} ({rev.ticketCode})</strong>
                            <strong style={{ color: '#D97706' }}>{rev.rating} ★</strong>
                          </div>
                          {rev.comment && <div style={{ fontSize: 12.5, color: '#334155', marginTop: 4 }}>{rev.comment}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi JASKAR Driver"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: '#FFFFFF',
          borderTop: '1px solid #E2E8F0',
          zIndex: 40,
          boxShadow: '0 -4px 16px rgba(15, 23, 42, 0.06)',
        }}
      >
        <div style={{ maxWidth: 540, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { id: 'tasks', label: 'Tugas', icon: Bike },
            { id: 'history', label: 'Riwayat', icon: History },
            { id: 'earnings', label: 'Pendapatan', icon: Wallet },
            { id: 'profile', label: 'Profil', icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: '9px 4px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 3,
                  color: active ? '#0B63F6' : '#64748B',
                  fontWeight: active ? 800 : 600,
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                <Icon size={18} strokeWidth={active ? 2.4 : 2} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
