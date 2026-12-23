import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Bike,
  CheckCircle2,
  Crosshair,
  Edit3,
  History,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';

const formatRupiah = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

export function AdminOrderDriverAssignPanel({ order, onAssigned, onToast }) {
  const [mode, setMode] = useState('nearest'); // nearest | willing
  const [candidates, setCandidates] = useState({ nearest: [], willing: [] });
  const [loading, setLoading] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState(null);
  const [estimatedFare, setEstimatedFare] = useState(order?.quotedPrice || '');
  const [assigning, setAssigning] = useState(false);

  const loadCandidates = useCallback(async () => {
    if (!order?.id) return;
    setLoading(true);
    try {
      const res = await api.getOrderDriverCandidates(order.id);
      setCandidates({ nearest: res?.nearest || [], willing: res?.willing || [] });
    } catch (err) {
      onToast?.(err.message || 'Gagal memuat kandidat driver.');
    } finally {
      setLoading(false);
    }
  }, [order?.id, onToast]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  const list = mode === 'nearest' ? candidates.nearest : candidates.willing;
  const currentAsg = order?.driverAssignment;

  const handleAssign = async () => {
    if (!selectedDriverId) {
      onToast?.('Pilih salah satu driver terlebih dahulu.');
      return;
    }
    setAssigning(true);
    try {
      await api.assignDriverToOrder(order.id, {
        driverId: selectedDriverId,
        mode,
        estimatedFare: Number(estimatedFare || 0),
        replaceDriver: Boolean(order?.assignedDriverId),
      });
      onToast?.('Penawaran tugas dikirim ke driver. Menunggu driver menekan TERIMA.');
      await loadCandidates();
      onAssigned?.();
    } catch (err) {
      onToast?.(err.message || 'Gagal menugaskan driver.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div
      style={{
        marginTop: 12,
        padding: 12,
        borderRadius: 12,
        border: '1px solid #BFDBFE',
        background: '#F8FAFC',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ fontWeight: 800, fontSize: 13, color: '#0C2F75', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Bike size={16} color="#0B63F6" />
          <span>PENUGASAN JASKAR DRIVER</span>
        </div>
        <button type="button" className="gps-link-btn" onClick={loadCandidates} disabled={loading}>
          <RefreshCw size={12} className={loading ? 'spin-icon' : ''} />
          <span>Refresh Jarak</span>
        </button>
      </div>

      {currentAsg && (
        <div
          style={{
            marginBottom: 10,
            padding: '8px 10px',
            borderRadius: 8,
            background:
              currentAsg.status === 'rejected' || currentAsg.status === 'expired'
                ? '#FEF2F2'
                : currentAsg.status === 'pending'
                ? '#FEF3C7'
                : '#DCFCE7',
            fontSize: 12,
            color: '#0F172A',
          }}
        >
          <strong>Status Penugasan Terakhir:</strong> {currentAsg.driverName} ({currentAsg.status.toUpperCase()})
          {currentAsg.rejectionReason ? ` — Alasan: ${currentAsg.rejectionReason}` : ''}
        </div>
      )}

      {/* Mode Switch */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setMode('nearest')}
          className={`admin-touch-btn ${mode === 'nearest' ? 'primary' : 'outline-sm'}`}
          style={{ flex: 1, minHeight: 36, fontSize: 12 }}
        >
          <Crosshair size={14} />
          <span>MODE 1: Driver Terdekat ({candidates.nearest.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('willing')}
          className={`admin-touch-btn ${mode === 'willing' ? 'primary' : 'outline-sm'}`}
          style={{ flex: 1, minHeight: 36, fontSize: 12 }}
        >
          <UserCheck size={14} />
          <span>MODE 2: Driver Bersedia ({candidates.willing.length})</span>
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 16, fontSize: 12.5, color: '#64748B' }}>
          <Loader2 size={16} className="spin-icon" /> Menghitung jarak GPS driver...
        </div>
      ) : list.length === 0 ? (
        <div style={{ padding: 12, fontSize: 12.5, color: '#64748B', background: '#FFFFFF', borderRadius: 8 }}>
          {mode === 'willing'
            ? 'Belum ada driver dengan status Bersedia Terima Order. Gunakan MODE 1 atau hubungi driver.'
            : 'Belum ada akun JASKAR Driver terdaftar. Tambahkan di menu Manajemen Driver.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 6, maxHeight: 240, overflowY: 'auto', marginBottom: 10 }}>
          {list.map((d) => {
            const selected = selectedDriverId === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDriverId(d.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: selected ? '2px solid #0B63F6' : '1px solid #E2E8F0',
                  background: selected ? '#EFF6FF' : '#FFFFFF',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0F172A' }}>
                    {d.fullName} • {d.vehicleType} {d.vehicleBrand} ({d.plateNumber || '-'})
                  </div>
                  <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                    Jarak: <strong>{d.distanceLabel}</strong> • Trip Selesai: {d.completedTrips} • Rating: {d.ratingAvg || '-'} ★
                  </div>
                  {!d.eligible && (
                    <div style={{ fontSize: 11, color: '#B45309', marginTop: 2 }}>
                      ⚠️ {d.ineligibleReason}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <span className={`duty-pill ${d.isOnline ? 'on' : 'off'}`}>
                    {d.isOnline ? '🟢 Online' : 'Offline'}
                  </span>
                  {d.isWilling && (
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: '#1D4ED8' }}>Bersedia</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          type="number"
          min={0}
          className="form-control"
          style={{ maxWidth: 180, minHeight: 38, fontSize: 12.5 }}
          placeholder="Estimasi Tarif (Rp)"
          value={estimatedFare}
          onChange={(e) => setEstimatedFare(e.target.value)}
        />
        <button
          type="button"
          disabled={assigning || !selectedDriverId}
          className="admin-touch-btn primary compact-btn"
          onClick={handleAssign}
        >
          {assigning ? <Loader2 size={14} className="spin-icon" /> : <Send size={14} />}
          <span>{order?.assignedDriverId ? 'Ganti & Tugaskan Driver' : 'TUGASKAN DRIVER'}</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminDriversSection({ onToast }) {
  const [drivers, setDrivers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, online: 0, willing: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [historyModal, setHistoryModal] = useState({ open: false, driver: null, items: [] });
  const [form, setForm] = useState({
    username: '',
    password: '',
    fullName: '',
    waNumber: '',
    vehicleType: 'Motor',
    vehicleBrand: '',
    plateNumber: '',
  });

  const mapRef = useRef(null);
  const mapInstRef = useRef(null);
  const markersLayerRef = useRef(null);

  const loadDrivers = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getAdminDrivers();
      setDrivers(res?.drivers || []);
      setSummary(res?.summary || { total: 0, active: 0, online: 0, willing: 0 });
    } catch (err) {
      if (!silent) onToast?.(err.message || 'Gagal memuat data driver.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadDrivers(false);
    const t = window.setInterval(() => loadDrivers(true), 6000);
    return () => window.clearInterval(t);
  }, [loadDrivers]);

  // Live Driver GPS Map
  useEffect(() => {
    if (!mapRef.current) return;
    if (!mapInstRef.current) {
      const map = L.map(mapRef.current, { center: [-7.0167, 107.8333], zoom: 13 });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      }).addTo(map);
      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 200);
    }

    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    drivers.forEach((d) => {
      if (!d.latestLocation) return;
      const { latitude, longitude } = d.latestLocation;
      const color = d.isOnline ? '#16A34A' : '#64748B';
      const icon = L.divIcon({
        className: 'jaskar-driver-pin',
        html: `<div style="background:${color};color:#fff;padding:3px 7px;border-radius:12px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">🏍 ${d.fullName.split(' ')[0]}</div>`,
        iconSize: [80, 24],
        iconAnchor: [40, 12],
      });
      L.marker([latitude, longitude], { icon })
        .bindPopup(
          `<strong>${d.fullName}</strong><br/>${d.vehicleType} ${d.vehicleBrand} (${d.plateNumber})<br/>Status: ${
            d.isOnline ? 'Online' : 'Offline'
          } • ${d.isWilling ? 'Bersedia' : 'Tidak Bersedia'}`
        )
        .addTo(layer);
    });
  }, [drivers]);

  useEffect(() => {
    return () => {
      if (mapInstRef.current) {
        mapInstRef.current.remove();
        mapInstRef.current = null;
      }
    };
  }, []);

  const handleSubmitDriver = async (e) => {
    e.preventDefault();
    setBusyId('save-drv');
    try {
      if (editingDriver) {
        await api.updateAdminDriver(editingDriver.id, {
          fullName: form.fullName,
          waNumber: form.waNumber,
          vehicleType: form.vehicleType,
          vehicleBrand: form.vehicleBrand,
          plateNumber: form.plateNumber,
          ...(form.password ? { password: form.password } : {}),
        });
        onToast?.('Profil driver diperbarui.');
      } else {
        await api.createAdminDriver(form);
        onToast?.('Akun JASKAR Driver berhasil dibuat.');
      }
      setShowForm(false);
      setEditingDriver(null);
      setForm({ username: '', password: '', fullName: '', waNumber: '', vehicleType: 'Motor', vehicleBrand: '', plateNumber: '' });
      await loadDrivers(true);
    } catch (err) {
      onToast?.(err.message || 'Gagal menyimpan driver.');
    } finally {
      setBusyId('');
    }
  };

  const handleToggleActive = async (d) => {
    setBusyId(`act-${d.id}`);
    try {
      await api.updateAdminDriver(d.id, { isActive: !d.isActive });
      onToast?.(`Akun ${d.fullName} ${!d.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await loadDrivers(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleResetFaceVerify = async (d) => {
    setBusyId(`rst-${d.id}`);
    try {
      await api.resetDriverVerification(d.id, 'Reset verifikasi wajah oleh Admin.');
      onToast?.(`Verifikasi wajah ${d.fullName} direset. Driver wajib verifikasi ulang.`);
      await loadDrivers(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleManualFaceVerify = async (d) => {
    setBusyId(`man-${d.id}`);
    try {
      await api.manualVerifyDriver(d.id, 'Verifikasi alternatif oleh Admin.');
      onToast?.(`Verifikasi manual ${d.fullName} berhasil (Kuota 3 pesanan aktif).`);
      await loadDrivers(true);
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleOpenHistory = async (d) => {
    try {
      const items = await api.getAdminDriverHistory(d.id);
      setHistoryModal({ open: true, driver: d, items: items || [] });
    } catch (err) {
      onToast?.(err.message);
    }
  };

  return (
    <div className="saas-content page-enter">
      {/* KPI */}
      <div className="saas-kpi-grid">
        <div className="saas-kpi-card">
          <div className="saas-kpi-label">Total Driver</div>
          <div className="saas-kpi-val">{summary.total}</div>
        </div>
        <div className="saas-kpi-card">
          <div className="saas-kpi-label">Akun Aktif</div>
          <div className="saas-kpi-val">{summary.active}</div>
        </div>
        <div className="saas-kpi-card">
          <div className="saas-kpi-label">Driver Online</div>
          <div className="saas-kpi-val" style={{ color: '#16A34A' }}>{summary.online}</div>
        </div>
        <div className="saas-kpi-card">
          <div className="saas-kpi-label">Bersedia Order</div>
          <div className="saas-kpi-val" style={{ color: '#0B63F6' }}>{summary.willing}</div>
        </div>
      </div>

      {/* Live Map */}
      <div className="booking-card">
        <div className="booking-card-head" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={17} color="#0C2F75" />
            <span>Peta Lokasi Real-Time JASKAR Driver</span>
          </div>
          <button type="button" className="gps-link-btn" onClick={() => loadDrivers(false)}>
            <RefreshCw size={12} />
            <span>Refresh</span>
          </button>
        </div>
        <div ref={mapRef} style={{ width: '100%', height: 260, borderRadius: 12, overflow: 'hidden' }} />
      </div>

      {/* Toolbar & Add Driver */}
      <div className="booking-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: showForm ? 12 : 0 }}>
          <div className="booking-card-head" style={{ marginBottom: 0 }}>
            <Bike size={17} color="#0C2F75" />
            <span>Daftar Akun JASKAR Driver</span>
          </div>
          <button
            type="button"
            className="admin-touch-btn primary compact-btn"
            onClick={() => {
              setEditingDriver(null);
              setForm({ username: '', password: '', fullName: '', waNumber: '', vehicleType: 'Motor', vehicleBrand: '', plateNumber: '' });
              setShowForm((v) => !v);
            }}
          >
            <Plus size={15} />
            <span>{showForm ? 'Tutup Form' : 'Tambah Akun Driver'}</span>
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmitDriver} style={{ padding: 12, background: '#F8FAFC', borderRadius: 12, marginBottom: 12 }}>
            <div className="booking-two-col">
              {!editingDriver && (
                <div className="form-group">
                  <label className="form-label">Username Login *</label>
                  <input
                    type="text"
                    required
                    className="form-control"
                    placeholder="misal: driver_andi"
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">{editingDriver ? 'Password Baru (opsional)' : 'Password Login *'}</label>
                <input
                  type="password"
                  required={!editingDriver}
                  className="form-control"
                  placeholder="Minimal 6 karakter"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nama Lengkap Driver *</label>
                <input
                  type="text"
                  required
                  className="form-control"
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nomor WhatsApp *</label>
                <input
                  type="text"
                  required
                  className="form-control"
                  placeholder="0812..."
                  value={form.waNumber}
                  onChange={(e) => setForm((f) => ({ ...f, waNumber: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Kendaraan</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select
                    className="form-control"
                    style={{ maxWidth: 110 }}
                    value={form.vehicleType}
                    onChange={(e) => setForm((f) => ({ ...f, vehicleType: e.target.value }))}
                  >
                    <option value="Motor">Motor</option>
                    <option value="Mobil">Mobil</option>
                  </select>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Merek (Honda Beat)"
                    value={form.vehicleBrand}
                    onChange={(e) => setForm((f) => ({ ...f, vehicleBrand: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Plat Nomor</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="D 1234 ABC"
                  value={form.plateNumber}
                  onChange={(e) => setForm((f) => ({ ...f, plateNumber: e.target.value.toUpperCase() }))}
                />
              </div>
            </div>
            <button type="submit" disabled={busyId === 'save-drv'} className="admin-touch-btn primary compact-btn">
              <CheckCircle2 size={15} />
              <span>{editingDriver ? 'Simpan Perubahan' : 'Buat Akun Driver'}</span>
            </button>
          </form>
        )}

        {loading ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#64748B' }}>Memuat daftar driver...</div>
        ) : drivers.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
            Belum ada akun JASKAR Driver. Klik <strong>Tambah Akun Driver</strong> untuk membuat akun mitra pengemudi baru.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            {drivers.map((d) => (
              <div key={d.id} className="booking-summary-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0F172A' }}>
                    {d.fullName} <span style={{ fontWeight: 500, color: '#64748B' }}>@{d.username}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                    WA: {d.waNumber} • {d.vehicleType} {d.vehicleBrand} ({d.plateNumber || '-'})
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                    Trip Selesai: {d.completedTrips} • Pendapatan: {formatRupiah(d.totalEarnings)} •{' '}
                    {d.latestLocation ? `GPS: ${d.latestLocation.latitude}, ${d.latestLocation.longitude}` : 'GPS belum ada'}
                  </div>
                  {d.faceVerification && (
                    <div style={{ fontSize: 11.5, marginTop: 3, color: d.faceVerification.nextVerificationRequired ? '#B45309' : '#15803D', fontWeight: 700 }}>
                      Keamanan 1:3: {d.faceVerification.acceptedOrdersCount}/{d.faceVerification.verificationLimit} ({d.faceVerification.nextVerificationRequired ? 'Perlu Verifikasi Wajah' : `Sisa ${d.faceVerification.remainingOrders} order`})
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`duty-pill ${d.isOnline ? 'on' : 'off'}`}>
                    {d.isOnline ? '🟢 Online' : 'Offline'}
                  </span>
                  <span className={`duty-pill ${d.isWilling ? 'on' : 'off'}`}>
                    {d.isWilling ? 'Bersedia' : 'Tdk Bersedia'}
                  </span>
                  <button
                    type="button"
                    className="tbl-manage-btn"
                    onClick={() => {
                      setEditingDriver(d);
                      setForm({
                        username: d.username,
                        password: '',
                        fullName: d.fullName,
                        waNumber: d.waNumber,
                        vehicleType: d.vehicleType,
                        vehicleBrand: d.vehicleBrand,
                        plateNumber: d.plateNumber,
                      });
                      setShowForm(true);
                    }}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `act-${d.id}`}
                    className="tbl-manage-btn"
                    onClick={() => handleToggleActive(d)}
                  >
                    <Power size={13} /> {d.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button type="button" className="tbl-manage-btn" onClick={() => handleOpenHistory(d)}>
                    <History size={13} /> Riwayat
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `rst-${d.id}`}
                    className="tbl-manage-btn"
                    onClick={() => handleResetFaceVerify(d)}
                  >
                    <RotateCcw size={13} /> Reset Wajah
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `man-${d.id}`}
                    className="tbl-manage-btn"
                    onClick={() => handleManualFaceVerify(d)}
                  >
                    <ShieldCheck size={13} /> Verifikasi Manual
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History Modal */}
      {historyModal.open && (
        <div className="popup-backdrop" role="dialog" aria-modal="true">
          <div className="popup-dialog" style={{ maxWidth: 520, textAlign: 'left' }}>
            <button
              type="button"
              className="popup-close-x"
              onClick={() => setHistoryModal({ open: false, driver: null, items: [] })}
            >
              <X size={16} />
            </button>
            <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>
              Riwayat Perjalanan: {historyModal.driver?.fullName}
            </h3>
            <div style={{ maxHeight: 340, overflowY: 'auto', display: 'grid', gap: 8 }}>
              {historyModal.items.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748B' }}>Belum ada riwayat penugasan.</div>
              ) : (
                historyModal.items.map((it) => (
                  <div key={it.id} className="booking-summary-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{it.ticketCode} • {it.customerName}</strong>
                      <span className="duty-pill off">{it.status}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#475569' }}>{it.pickupAddress}</div>
                    <div style={{ fontSize: 11.5, color: '#64748B' }}>
                      Mode: {it.mode} • Jarak: {it.distanceLabel} • Tarif: {formatRupiah(it.estimatedFare)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

