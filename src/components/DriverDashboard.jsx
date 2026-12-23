import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Award,
  Bell,
  CheckCircle2,
  ChevronRight,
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
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
  User,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { compressImageFile } from '../utils/imageCompress';
import DriverFaceVerifyModal from './DriverFaceVerifyModal';

const formatRupiah = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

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
  const [activeTab, setActiveTab] = useState('orders'); // orders | map
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [subModal, setSubModal] = useState(null); // null | 'history' | 'earnings' | 'profile' | 'reviews'
  const [showFaceModal, setShowFaceModal] = useState(false);
  const [officialWa, setOfficialWa] = useState('6285199324870');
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
  const mapRef = useRef(null);
  const mapInstRef = useRef(null);
  const driverMarkerRef = useRef(null);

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
              // ignore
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
    api.getPublicConfig().then((cfg) => {
      if (cfg?.officialAdminWa) setOfficialWa(cfg.officialAdminWa);
    }).catch(() => {});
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
        setGpsState({ status: 'ready', message: 'GPS aktif.', lat, lng, accuracy });
        lastSentLocRef.current = 0;
        await pushDriverGps(lat, lng, accuracy);
        fetchDashboard(true);
      },
      (err) => {
        setGpsState({
          status: 'error',
          message: err?.code === 1 ? 'Izin lokasi ditolak.' : 'GPS tidak aktif / sinyal lemah.',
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
          setGpsState({ status: 'ready', message: 'GPS aktif.', lat, lng, accuracy });
          pushDriverGps(lat, lng, accuracy);
        },
        (err) => {
          setGpsState((g) => ({
            ...g,
            status: 'error',
            message: err?.code === 1 ? 'Izin GPS ditolak.' : 'Sinyal GPS terputus.',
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

  // Interactive Leaflet Map in "Peta" tab
  useEffect(() => {
    if (activeTab !== 'map' || !mapRef.current) return;
    const centerLat = gpsState.lat ?? -7.0167;
    const centerLng = gpsState.lng ?? 107.8333;

    if (!mapInstRef.current) {
      const map = L.map(mapRef.current, { center: [centerLat, centerLng], zoom: 15, zoomControl: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      }).addTo(map);
      const blueDot = L.divIcon({
        className: 'jaskar-drv-dot',
        html: `<div style="width:18px;height:18px;border-radius:50%;background:#0B63F6;border:3px solid #FFFFFF;box-shadow:0 0 0 4px rgba(11,99,246,0.28);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      driverMarkerRef.current = L.marker([centerLat, centerLng], { icon: blueDot }).addTo(map);
      mapInstRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 150);
    } else if (driverMarkerRef.current) {
      driverMarkerRef.current.setLatLng([centerLat, centerLng]);
      mapInstRef.current.setView([centerLat, centerLng], mapInstRef.current.getZoom());
    }

    return () => {
      if (activeTab !== 'map' && mapInstRef.current) {
        mapInstRef.current.remove();
        mapInstRef.current = null;
        driverMarkerRef.current = null;
      }
    };
  }, [activeTab, gpsState.lat, gpsState.lng]);

  useEffect(() => {
    return () => {
      if (mapInstRef.current) {
        mapInstRef.current.remove();
        mapInstRef.current = null;
      }
    };
  }, []);

  // One-tap "Mulai Bekerja" / "Istirahat" toggle
  const handleToggleWork = async () => {
    if (!data?.driver) return;
    setBusyId('toggle-work');
    try {
      const nextOnline = !data.driver.isOnline;
      await api.updateDriverStatus({ isOnline: nextOnline, isWilling: nextOnline });
      onToast?.(nextOnline ? 'Status kerja aktif! Siap menerima pesanan.' : 'Status kerja dinonaktifkan.');
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleToggleWillingOnly = async () => {
    if (!data?.driver) return;
    setBusyId('toggle-willing');
    try {
      const next = !data.driver.isWilling;
      await api.updateDriverStatus({ isWilling: next });
      onToast?.(next ? 'Bersedia menerima pesanan.' : 'Tidak bersedia menerima pesanan.');
      await fetchDashboard(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleRespondOffer = async (assignmentId, action) => {
    if (action === 'accept' && data?.driver?.faceVerification?.nextVerificationRequired) {
      setShowFaceModal(true);
      return;
    }
    setBusyId(`offer-${assignmentId}`);
    try {
      await api.respondDriverAssignment(assignmentId, action, rejectReasons[assignmentId] || '');
      onToast?.(action === 'accept' ? 'Pesanan diterima! Menuju lokasi jemput.' : 'Pesanan ditolak.');
      await fetchDashboard(true);
    } catch (err) {
      if (String(err.message || '').toLowerCase().includes('verifikasi wajah')) {
        setShowFaceModal(true);
      }
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleAdvanceTrip = async (orderId, nextStatus) => {
    setBusyId(`trip-${orderId}`);
    try {
      await api.updateDriverTripStatus(orderId, nextStatus);
      onToast?.(`Status diperbarui: ${nextStatus}`);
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
      onToast?.('Profil & kendaraan tersimpan.');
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
      onToast?.('Foto diunggah. Klik Simpan Profil.');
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
    <div style={{ minHeight: '100vh', background: '#F3F4F6', display: 'flex', flexDirection: 'column', maxWidth: 480, margin: '0 auto', position: 'relative', boxShadow: '0 0 30px rgba(15,23,42,0.08)' }}>
      {/* Clean White Header (ShopeeFood Driver Style) */}
      <header style={{ background: '#FFFFFF', padding: '12px 14px 8px', borderBottom: '1px solid #E5E7EB', position: 'sticky', top: 0, zIndex: 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu driver"
            style={{
              display: 'flex', alignItems: 'center', gap: 10, border: 'none', background: 'transparent',
              padding: 0, cursor: 'pointer', textAlign: 'left', minWidth: 0, flex: 1,
            }}
          >
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <img
                src={driver?.avatarUrl || '/logo-jaskar-driver.jpg'}
                alt={driver?.fullName || 'Driver'}
                style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '2px solid #E5E7EB' }}
              />
              <span
                style={{
                  position: 'absolute', right: 0, top: 0, width: 10, height: 10, borderRadius: '50%',
                  background: isOnline ? '#16A34A' : '#0B63F6', border: '2px solid #FFFFFF',
                }}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {driver?.fullName || 'JASKAR Driver'}
              </div>
              <div style={{ fontSize: 11.5, color: isOnline ? '#16A34A' : '#6B7280', fontWeight: 600 }}>
                {isOnline ? 'Status kerja aktif' : 'Status kerja tidak aktif'}
              </div>
            </div>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: '#1F2937' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Star size={15} fill="#F59E0B" color="#F59E0B" />
              <span>{(driver?.ratingAvg || 5).toFixed(2)}</span>
            </span>
            <span style={{ color: '#D1D5DB' }}>|</span>
            <span style={{ fontSize: 12.5, color: '#4B5563' }}>{earnings.completedCount} Trip</span>
          </div>
        </div>

        {/* 2-Tab Switcher: Peta | Daftar Pesanan */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', marginTop: 10 }}>
          {[
            { id: 'map', label: 'Peta GPS' },
            { id: 'orders', label: 'Daftar Pesanan' },
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: '8px 4px',
                  fontSize: 13.5,
                  fontWeight: active ? 700 : 500,
                  color: active ? '#0B63F6' : '#6B7280',
                  borderBottom: active ? '2.5px solid #0B63F6' : '2.5px solid transparent',
                  cursor: 'pointer',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main style={{ flex: 1, paddingBottom: 76, position: 'relative' }}>
        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: 48, color: '#6B7280', fontSize: 13 }}>
            <Loader2 size={24} className="spin-icon" color="#0B63F6" />
            <div style={{ marginTop: 8 }}>Memuat JASKAR Driver...</div>
          </div>
        ) : activeTab === 'map' ? (
          /* TAB 1: PETA GPS */
          <div style={{ position: 'relative', height: 'calc(100vh - 170px)', minHeight: 380 }}>
            <div ref={mapRef} style={{ width: '100%', height: '100%', zIndex: 1 }} />
            <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 10, background: 'rgba(255,255,255,0.95)', padding: '7px 11px', borderRadius: 10, fontSize: 11.5, fontWeight: 700, color: '#1F2937', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}>
              {gpsState.lat !== null
                ? `📍 ${gpsState.lat}, ${gpsState.lng}${gpsState.accuracy ? ` (±${Math.round(gpsState.accuracy)}m)` : ''}`
                : gpsState.message || 'Menunggu sinyal GPS...'}
            </div>
            <button
              type="button"
              onClick={requestSingleGps}
              aria-label="Perbarui posisi GPS"
              style={{
                position: 'absolute', right: 12, bottom: 16, zIndex: 10,
                width: 42, height: 42, borderRadius: 10, border: 'none', background: '#FFFFFF',
                boxShadow: '0 2px 10px rgba(0,0,0,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              }}
            >
              <Crosshair size={20} color="#1F2937" />
            </button>
            <button
              type="button"
              onClick={() => fetchDashboard(false)}
              aria-label="Refresh peta"
              style={{
                position: 'absolute', left: 12, bottom: 16, zIndex: 10,
                width: 42, height: 42, borderRadius: 10, border: 'none', background: '#FFFFFF',
                boxShadow: '0 2px 10px rgba(0,0,0,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              }}
            >
              <RefreshCw size={18} color="#1F2937" />
            </button>
          </div>
        ) : (
          /* TAB 2: DAFTAR PESANAN */
          <div style={{ padding: '14px 14px 20px' }}>
            {/* STATUS KEAMANAN DRIVER (1:3 Face Verification Quota Card) */}
            {driver?.faceVerification && (() => {
              const fv = driver.faceVerification;
              const limit = fv.verificationLimit || 3;
              const used = fv.acceptedOrdersCount || 0;
              const rem = fv.remainingOrders ?? 0;
              const needVerify = fv.nextVerificationRequired || rem <= 0;
              return (
                <div className="booking-card" style={{ padding: 14, marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#0C2F75', letterSpacing: 0.4 }}>
                      STATUS KEAMANAN DRIVER
                    </span>
                    <span
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                        background: needVerify ? '#FEF3C7' : '#DCFCE7',
                        color: needVerify ? '#B45309' : '#15803D',
                      }}
                    >
                      {needVerify ? <ShieldAlert size={12} /> : <ShieldCheck size={12} />}
                      <span>{needVerify ? 'Perlu Verifikasi Wajah' : 'Identitas terverifikasi'}</span>
                    </span>
                  </div>

                  <div style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 12, background: '#F8FAFC' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: 13, color: '#0F172A' }}>Kuota pesanan</strong>
                      <span style={{ fontSize: 18, fontWeight: 900, fontVariantNumeric: 'tabular-nums', color: needVerify ? '#DC2626' : '#16A34A' }}>
                        {used}/{limit}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                      {Array.from({ length: limit }).map((_, i) => (
                        <div
                          key={i}
                          style={{
                            flex: 1,
                            height: 9,
                            borderRadius: 999,
                            background: i < used ? '#16A34A' : '#E2E8F0',
                            transition: 'background 0.25s ease',
                          }}
                        />
                      ))}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11.5, color: '#64748B' }}>
                        {needVerify
                          ? 'Kuota habis. Verifikasi wajah sebelum menerima pesanan berikutnya.'
                          : `${rem} pesanan lagi sebelum verifikasi wajah berikutnya.`}
                      </span>
                      {needVerify && (
                        <button
                          type="button"
                          onClick={() => setShowFaceModal(true)}
                          style={{
                            border: 'none', background: '#0B63F6', color: '#FFFFFF',
                            padding: '5px 10px', borderRadius: 8, fontSize: 11.5, fontWeight: 700, cursor: 'pointer',
                          }}
                        >
                          Verifikasi Sekarang
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Incoming Order Offers */}
            {pendingOffers.map((off) => (
              <div
                key={off.assignmentId}
                className="booking-card page-enter"
                style={{ border: '2px solid #0B63F6', background: '#EFF6FF', marginBottom: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ background: '#0B63F6', color: '#FFFFFF', padding: '4px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 800 }}>
                    ORDER MASUK • {off.ticketCode}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#0C2F75' }}>
                    {off.distanceLabel} • ~{off.estimatedMinutes} mnt
                  </span>
                </div>

                <div className="booking-summary-box" style={{ background: '#FFFFFF', marginBottom: 10 }}>
                  <div className="summary-row"><span>Layanan</span><strong>{off.serviceName || off.packageLabel}</strong></div>
                  <div className="summary-row"><span>Pelanggan</span><strong>{off.customerName} ({off.customerWa})</strong></div>
                  <div className="summary-row"><span>Jemput</span><strong>{off.pickupAddress}</strong></div>
                  {off.destination && <div className="summary-row"><span>Tujuan</span><strong>{off.destination}</strong></div>}
                  <div className="summary-row">
                    <span>Tarif</span>
                    <strong style={{ color: '#15803D' }}>{off.estimatedFare > 0 ? formatRupiah(off.estimatedFare) : 'Sesuai konfirmasi admin'}</strong>
                  </div>
                  {(off.description || off.notes) && (
                    <div className="summary-row"><span>Catatan</span><strong>{[off.description, off.notes].filter(Boolean).join(' — ')}</strong></div>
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
                    onClick={() => handleRespondOffer(off.assignmentId, 'accept')}
                    style={{
                      padding: '11px 10px', borderRadius: 10, border: 'none', background: '#16A34A', color: '#FFFFFF',
                      fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer',
                    }}
                  >
                    <CheckCircle2 size={16} />
                    <span>TERIMA</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `offer-${off.assignmentId}`}
                    onClick={() => handleRespondOffer(off.assignmentId, 'reject')}
                    style={{
                      padding: '11px 10px', borderRadius: 10, border: '1.5px solid #FCA5A5', background: '#FFFFFF', color: '#DC2626',
                      fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer',
                    }}
                  >
                    <XCircle size={16} />
                    <span>TOLAK</span>
                  </button>
                </div>
              </div>
            ))}

            {/* Active Trip */}
            {activeOrder ? (
              <div className="booking-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="ticket-pill" style={{ marginBottom: 0 }}>{activeOrder.ticketCode}</span>
                  <span className="duty-pill on">{activeOrder.status}</span>
                </div>
                <div className="booking-summary-box" style={{ marginBottom: 12 }}>
                  <div className="summary-row"><span>Pelanggan</span><strong>{activeOrder.customerName} ({activeOrder.customerWa})</strong></div>
                  <div className="summary-row"><span>Jemput</span><strong>{activeOrder.formattedAddress || activeOrder.address}</strong></div>
                  {activeOrder.destination && <div className="summary-row"><span>Tujuan</span><strong>{activeOrder.destination}</strong></div>}
                  <div className="summary-row"><span>Keperluan</span><strong>{activeOrder.description}</strong></div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  {activeOrder.pickupMapUrl && (
                    <a href={activeOrder.pickupMapUrl} target="_blank" rel="noopener noreferrer" className="gps-link-btn">
                      <ExternalLink size={13} /><span>Google Maps</span>
                    </a>
                  )}
                  <a
                    href={`https://wa.me/${String(activeOrder.customerWa || '').replace(/\D/g, '').replace(/^0/, '62')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gps-link-btn"
                  >
                    <MessageCircle size={13} /><span>WhatsApp Pelanggan</span>
                  </a>
                </div>
                {activeOrder.status === 'Driver Menuju Lokasi' && (
                  <button type="button" disabled={busyId === `trip-${activeOrder.id}`} className="primary-btn" onClick={() => handleAdvanceTrip(activeOrder.id, 'Tiba di Lokasi Penjemputan')}>
                    <MapPin size={16} /><span>Tiba di Lokasi Penjemputan</span>
                  </button>
                )}
                {activeOrder.status === 'Tiba di Lokasi Penjemputan' && (
                  <button type="button" disabled={busyId === `trip-${activeOrder.id}`} className="primary-btn" onClick={() => handleAdvanceTrip(activeOrder.id, 'Dalam Perjalanan')}>
                    <Navigation size={16} /><span>Mulai Perjalanan</span>
                  </button>
                )}
                {activeOrder.status === 'Dalam Perjalanan' && (
                  <button type="button" disabled={busyId === `trip-${activeOrder.id}`} className="primary-btn" style={{ background: '#16A34A' }} onClick={() => handleAdvanceTrip(activeOrder.id, 'Selesai')}>
                    <Award size={16} /><span>Selesaikan Pesanan</span>
                  </button>
                )}
              </div>
            ) : pendingOffers.length === 0 && (
              /* Clean Centered Empty / Offline State (matching reference screenshot) */
              <div style={{ textAlign: 'center', padding: '36px 20px' }}>
                <img
                  src="/logo-jaskar-driver.jpg"
                  alt="Driver JASKAR"
                  style={{ width: 120, height: 120, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 18px', display: 'block', boxShadow: '0 8px 24px rgba(15,23,42,0.1)' }}
                />
                <div style={{ fontSize: 16, fontWeight: 700, color: isOnline ? '#16A34A' : '#6B7280', marginBottom: 10 }}>
                  {isOnline ? 'Menunggu Pesanan Masuk...' : 'Status kerja tidak aktif'}
                </div>
                <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.6, maxWidth: 290, margin: '0 auto 18px' }}>
                  {isOnline ? (
                    <>
                      GPS aktif ({gpsState.lat !== null ? `${gpsState.lat}, ${gpsState.lng}` : 'mencari sinyal'}).<br />
                      Tetap nyalakan aplikasi agar penugasan dari Admin JASKAR langsung masuk.
                    </>
                  ) : (
                    <>
                      Sudah siap terima pesanan? Pastikan:<br />
                      - GPS perangkat aktif.<br />
                      - Siap onbid dan selesaikan pesanan yang masuk.
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('map')}
                  style={{
                    border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#1F2937',
                    padding: '9px 22px', borderRadius: 6, fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Cek Peta GPS
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Fixed Bottom Action Button (ShopeeFood Driver Style) */}
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, padding: '10px 12px', background: '#FFFFFF', borderTop: '1px solid #E5E7EB', zIndex: 35 }}>
        <button
          type="button"
          disabled={busyId === 'toggle-work' || !driver?.isActive}
          onClick={() => {
            if (!isOnline && driver?.faceVerification?.nextVerificationRequired) {
              setShowFaceModal(true);
              return;
            }
            handleToggleWork();
          }}
          style={{
            width: '100%',
            height: 46,
            borderRadius: 6,
            border: 'none',
            background: isOnline ? '#16A34A' : '#0B63F6',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: 15,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            cursor: 'pointer',
          }}
        >
          <span
            style={{
              position: 'absolute', left: 5, top: 5, bottom: 5, width: 38, borderRadius: 4,
              background: '#FFFFFF', color: isOnline ? '#16A34A' : '#0B63F6',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <ChevronRight size={20} strokeWidth={2.5} />
          </span>
          <span>
            {busyId === 'toggle-work'
              ? 'Memproses...'
              : isOnline
              ? 'Status Aktif (Tap untuk Istirahat)'
              : 'Mulai Bekerja'}
          </span>
        </button>
      </div>

      {/* Left Slide-Out Drawer Menu (matching reference screenshot 1) */}
      {drawerOpen && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(15, 23, 42, 0.45)', display: 'flex' }}
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            style={{
              width: '78%', maxWidth: 310, height: '100%', background: '#FFFFFF',
              overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: '22px 18px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <img
                src={driver?.avatarUrl || '/logo-jaskar-driver.jpg'}
                alt={driver?.fullName || 'Driver'}
                style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 10px', display: 'block', border: '2px solid #E5E7EB' }}
              />
              <div style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>
                {driver?.fullName || 'JASKAR Driver'}
              </div>
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
                {driver?.vehicleType} {driver?.vehicleBrand} • {driver?.plateNumber || '-'}
              </div>
            </div>

            {/* Toggle Status Kerja */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #F3F4F6' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#1F2937' }}>Status Kerja</span>
              <button
                type="button"
                onClick={handleToggleWork}
                aria-label="Toggle Status Kerja"
                style={{
                  width: 44, height: 24, borderRadius: 999, border: 'none', padding: 2, cursor: 'pointer',
                  background: isOnline ? '#16A34A' : '#D1D5DB', display: 'flex', justifyContent: isOnline ? 'flex-end' : 'flex-start', alignItems: 'center',
                }}
              >
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
              </button>
            </div>

            {/* Toggle Bersedia Terima Order */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #F3F4F6' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#1F2937' }}>Bersedia Order</span>
              <button
                type="button"
                disabled={!isOnline}
                onClick={handleToggleWillingOnly}
                aria-label="Toggle Bersedia Order"
                style={{
                  width: 44, height: 24, borderRadius: 999, border: 'none', padding: 2,
                  cursor: isOnline ? 'pointer' : 'not-allowed', opacity: isOnline ? 1 : 0.5,
                  background: driver?.isWilling ? '#0B63F6' : '#D1D5DB', display: 'flex', justifyContent: driver?.isWilling ? 'flex-end' : 'flex-start', alignItems: 'center',
                }}
              >
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
              </button>
            </div>

            {[
              {
                label: 'Notifikasi',
                dot: pendingOffers.length > 0,
                onClick: async () => {
                  if (typeof Notification !== 'undefined' && notifPerm !== 'granted') {
                    const res = await Notification.requestPermission();
                    setNotifPerm(res);
                  }
                  setDrawerOpen(false);
                  setActiveTab('orders');
                },
              },
              { label: 'Saldo & Pendapatan', sub: formatRupiah(earnings.today), onClick: () => { setDrawerOpen(false); setSubModal('earnings'); } },
              { label: 'Riwayat Pesanan', sub: `${tripHistory.length}`, onClick: () => { setDrawerOpen(false); setSubModal('history'); } },
              { label: 'Ulasan Pelanggan', sub: `${driver?.ratingAvg || 5} ★`, onClick: () => { setDrawerOpen(false); setSubModal('reviews'); } },
              { label: 'Profil & Kendaraan', onClick: () => { setDrawerOpen(false); setSubModal('profile'); } },
              { label: 'Website Utama JASA KARTA', onClick: () => { setDrawerOpen(false); onBackToSite(); } },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '13px 0', border: 'none', borderBottom: '1px solid #F3F4F6',
                  background: 'transparent', fontSize: 14, fontWeight: 500, color: '#1F2937', cursor: 'pointer', textAlign: 'left',
                }}
              >
                <span>{item.label}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#9CA3AF', fontSize: 12.5 }}>
                  {item.dot && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444' }} />}
                  {item.sub && <span>{item.sub}</span>}
                  <ChevronRight size={16} />
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => { setDrawerOpen(false); onLogout(); }}
              style={{
                marginTop: 'auto', padding: '12px', borderRadius: 8, border: '1px solid #FCA5A5',
                background: '#FEF2F2', color: '#DC2626', fontWeight: 700, fontSize: 13.5,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer',
              }}
            >
              <LogOut size={16} />
              <span>Keluar</span>
            </button>
          </aside>
        </div>
      )}

      {/* Sub-Modals from Drawer (History, Earnings, Reviews, Profile) */}
      {subModal && (
        <div className="popup-backdrop" role="dialog" aria-modal="true" onClick={() => setSubModal(null)}>
          <div className="popup-dialog" style={{ maxWidth: 440, textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="popup-close-x" onClick={() => setSubModal(null)} aria-label="Tutup">
              <X size={16} />
            </button>

            {subModal === 'earnings' && (
              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Saldo &amp; Pendapatan</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div className="booking-summary-box"><div style={{ fontSize: 11, color: '#64748B' }}>Hari Ini</div><strong>{formatRupiah(earnings.today)}</strong></div>
                  <div className="booking-summary-box"><div style={{ fontSize: 11, color: '#64748B' }}>Minggu Ini</div><strong>{formatRupiah(earnings.week)}</strong></div>
                  <div className="booking-summary-box"><div style={{ fontSize: 11, color: '#64748B' }}>Total</div><strong style={{ color: '#16A34A' }}>{formatRupiah(earnings.total)}</strong></div>
                  <div className="booking-summary-box"><div style={{ fontSize: 11, color: '#64748B' }}>Trip Selesai</div><strong>{earnings.completedCount}</strong></div>
                </div>
              </div>
            )}

            {subModal === 'history' && (
              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Riwayat Pesanan ({tripHistory.length})</h3>
                <div style={{ maxHeight: 340, overflowY: 'auto', display: 'grid', gap: 8 }}>
                  {tripHistory.length === 0 ? (
                    <div style={{ fontSize: 13, color: '#64748B' }}>Belum ada riwayat perjalanan.</div>
                  ) : (
                    tripHistory.map((h) => (
                      <div key={h.assignmentId} className="booking-summary-box">
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong>{h.ticketCode} • {h.customerName}</strong>
                          <span className="duty-pill off">{h.status}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#475569' }}>{h.pickupAddress}{h.destination ? ` → ${h.destination}` : ''}</div>
                        <div style={{ fontSize: 11.5, color: '#64748B' }}>{h.distanceLabel} • {formatRupiah(h.estimatedFare)}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {subModal === 'reviews' && (
              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Ulasan Pelanggan ({driver?.ratingAvg || 5} ★)</h3>
                <div style={{ maxHeight: 340, overflowY: 'auto', display: 'grid', gap: 8 }}>
                  {reviews.length === 0 ? (
                    <div style={{ fontSize: 13, color: '#64748B' }}>Belum ada ulasan dari pelanggan.</div>
                  ) : (
                    reviews.map((rev) => (
                      <div key={rev.id} className="booking-summary-box">
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong>{rev.customerName} ({rev.ticketCode})</strong>
                          <strong style={{ color: '#D97706' }}>{rev.rating} ★</strong>
                        </div>
                        {rev.comment && <div style={{ fontSize: 12.5, color: '#334155', marginTop: 4 }}>{rev.comment}</div>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {subModal === 'profile' && (
              <form onSubmit={handleSaveProfile}>
                <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Profil &amp; Kendaraan</h3>
                <div className="form-group">
                  <label className="form-label">Nama Lengkap</label>
                  <input type="text" className="form-control" value={profileForm.fullName} onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Nomor WhatsApp</label>
                  <input type="text" className="form-control" value={profileForm.waNumber} onChange={(e) => setProfileForm((p) => ({ ...p, waNumber: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Kendaraan &amp; Plat Nomor</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select className="form-control" style={{ maxWidth: 95 }} value={profileForm.vehicleType} onChange={(e) => setProfileForm((p) => ({ ...p, vehicleType: e.target.value }))}>
                      <option value="Motor">Motor</option>
                      <option value="Mobil">Mobil</option>
                    </select>
                    <input type="text" className="form-control" placeholder="Merek" value={profileForm.vehicleBrand} onChange={(e) => setProfileForm((p) => ({ ...p, vehicleBrand: e.target.value }))} />
                    <input type="text" className="form-control" placeholder="Plat" value={profileForm.plateNumber} onChange={(e) => setProfileForm((p) => ({ ...p, plateNumber: e.target.value.toUpperCase() }))} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => avatarInputRef.current?.click()} style={{ border: '1px solid #CBD5E1', background: '#FFFFFF', borderRadius: 10, padding: '8px 12px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ImagePlus size={14} /><span>Foto</span>
                  </button>
                  <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
                  <button type="submit" disabled={busyId === 'save-profile'} className="primary-btn" style={{ flex: 1 }}>
                    <CheckCircle2 size={15} /><span>Simpan</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Face Verification 1:3 Modal */}
      {showFaceModal && (
        <DriverFaceVerifyModal
          driver={driver}
          officialWa={officialWa}
          onClose={() => setShowFaceModal(false)}
          onToast={onToast}
          onVerified={async () => {
            setShowFaceModal(false);
            await fetchDashboard(true);
          }}
        />
      )}
    </div>
  );
}
