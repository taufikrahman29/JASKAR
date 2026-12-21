import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';

// Real village centers in Kecamatan Cikancung used only as starting center when user manually opens the map picker after GPS failure
const CIKANCUNG_CENTERS = [
  { name: 'Alun-Alun / Kec. Cikancung', lat: -7.0167, lng: 107.8333 },
  { name: 'Pasar Cikancung', lat: -7.0112, lng: 107.8364 },
  { name: 'Desa Cikasungka', lat: -7.0019, lng: 107.8265 },
  { name: 'Desa Ciluluk', lat: -7.0068, lng: 107.8442 },
  { name: 'Desa Hegarmanah', lat: -7.0221, lng: 107.8214 },
  { name: 'Desa Mandalasari', lat: -7.0294, lng: 107.8398 },
  { name: 'Desa Mekarlaksana', lat: -7.0205, lng: 107.8501 },
  { name: 'Desa Srirahayu', lat: -7.0342, lng: 107.8275 },
  { name: 'Desa Tanjunglaya', lat: -7.0411, lng: 107.8419 },
];

async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&accept-language=id`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return '';
    const data = await res.json();
    return data?.display_name || '';
  } catch {
    return '';
  }
}

export default function RealtimeLocationPicker({
  lat,
  lng,
  address,
  onLocationChange,
  error,
}) {
  const [gpsStatus, setGpsStatus] = useState(lat && lng ? 'success' : 'idle'); // idle | loading | success | error
  const [gpsMessage, setGpsMessage] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(false);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsMessage(
        'Browser Anda tidak mendukung GPS. Silakan pilih titik lokasi melalui peta di bawah.'
      );
      setShowMapPicker(true);
      return;
    }

    setGpsStatus('loading');
    setGpsMessage('Meminta izin lokasi dan membaca titik GPS Anda...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        const mapUrl = `https://www.google.com/maps?q=${nextLat},${nextLng}`;

        const geocoded = await reverseGeocode(nextLat, nextLng);
        const resolvedAddr =
          geocoded || `Titik GPS (${nextLat}, ${nextLng})`;

        setGpsStatus('success');
        setGpsMessage('Lokasi realtime berhasil ditemukan.');
        onLocationChange?.({
          lat: nextLat,
          lng: nextLng,
          address: resolvedAddr,
          mapUrl,
        });
      },
      (err) => {
        setGpsStatus('error');
        if (err?.code === 1) {
          setGpsMessage(
            'Izin lokasi belum diaktifkan. Aktifkan izin GPS pada browser atau pilih titik lokasi melalui peta.'
          );
        } else if (err?.code === 3) {
          setGpsMessage(
            'Waktu deteksi GPS habis. Coba lagi atau pilih titik lokasi melalui peta.'
          );
        } else {
          setGpsMessage(
            'GPS gagal mendapatkan lokasi. Silakan pilih titik lokasi melalui peta.'
          );
        }
        setShowMapPicker(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handlePickMapPoint = async (ptLat, ptLng, label) => {
    const nextLat = Number(Number(ptLat).toFixed(6));
    const nextLng = Number(Number(ptLng).toFixed(6));
    const mapUrl = `https://www.google.com/maps?q=${nextLat},${nextLng}`;
    setGpsStatus('loading');
    const geocoded = await reverseGeocode(nextLat, nextLng);
    setGpsStatus('success');
    setGpsMessage(`Titik peta diperbarui (${label || `${nextLat}, ${nextLng}`}).`);
    onLocationChange?.({
      lat: nextLat,
      lng: nextLng,
      address: geocoded || `${label || 'Titik Peta'} (${nextLat}, ${nextLng})`,
      mapUrl,
    });
  };

  const hasCoords = lat !== null && lng !== null && lat !== undefined && lng !== undefined;
  const previewLat = hasCoords ? lat : -7.0167;
  const previewLng = hasCoords ? lng : 107.8333;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${
    previewLng - 0.008
  }%2C${previewLat - 0.006}%2C${previewLng + 0.008}%2C${
    previewLat + 0.006
  }&layer=mapnik&marker=${previewLat}%2C${previewLng}`;

  return (
    <div className="gps-picker-card">
      <div className="gps-picker-head">
        <div>
          <div className="form-label" style={{ marginBottom: 2 }}>
            Lokasi Pemesan / Titik Jemput (GPS Realtime) *
          </div>
          <div className="gps-status-row">
            {gpsStatus === 'loading' && (
              <span className="gps-badge loading">
                <Loader2 size={12} className="spin-icon" />
                <span>Memuat GPS...</span>
              </span>
            )}
            {gpsStatus === 'success' && (
              <span className="gps-badge success">
                <CheckCircle2 size={12} />
                <span>GPS Berhasil</span>
              </span>
            )}
            {gpsStatus === 'error' && (
              <span className="gps-badge error">
                <AlertCircle size={12} />
                <span>GPS Gagal</span>
              </span>
            )}
            {gpsStatus === 'idle' && (
              <span className="gps-badge idle">
                <MapPin size={12} />
                <span>Klik tombol untuk ambil lokasi</span>
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="gps-detect-btn"
          onClick={handleUseMyLocation}
          disabled={gpsStatus === 'loading'}
        >
          {gpsStatus === 'loading' ? (
            <Loader2 size={15} className="spin-icon" />
          ) : (
            <Crosshair size={15} />
          )}
          <span>{hasCoords ? 'Perbarui Lokasi' : 'Gunakan Lokasi Saya'}</span>
        </button>
      </div>

      {gpsMessage && (
        <div
          className={`gps-notice ${gpsStatus === 'error' ? 'error' : 'info'}`}
        >
          {gpsMessage}
        </div>
      )}

      {hasCoords && (
        <div className="gps-result-box page-enter">
          <div className="gps-addr-text">
            <MapPin size={14} color="#0B63F6" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 700, color: '#0F172A', fontSize: 12.5 }}>
                {address}
              </div>
              <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                Koordinat: {lat}, {lng}
              </div>
            </div>
          </div>

          <div className="gps-map-wrap">
            <iframe
              title="Peta Titik Lokasi Pemesan"
              src={osmEmbedUrl}
              className="gps-map-iframe"
              loading="lazy"
            />
          </div>

          <div className="gps-map-actions">
            <a
              href={`https://www.google.com/maps?q=${lat},${lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="gps-link-btn"
            >
              <ExternalLink size={12} />
              <span>Buka Google Maps</span>
            </a>
            <button
              type="button"
              className="gps-link-btn"
              onClick={() => setShowMapPicker((v) => !v)}
            >
              <RefreshCw size={12} />
              <span>{showMapPicker ? 'Tutup Peta' : 'Ubah Titik via Peta'}</span>
            </button>
          </div>
        </div>
      )}

      {(!hasCoords || showMapPicker) && (
        <div className="gps-fallback-box">
          {!hasCoords && (
            <button
              type="button"
              className="gps-link-btn"
              style={{ marginBottom: showMapPicker ? 8 : 0 }}
              onClick={() => setShowMapPicker((v) => !v)}
            >
              <MapPin size={13} />
              <span>
                {showMapPicker
                  ? 'Sembunyikan Pilihan Peta'
                  : 'Pilih Titik Lokasi Melalui Peta'}
              </span>
            </button>
          )}

          {showMapPicker && (
            <div className="page-enter">
              {!hasCoords && (
                <div className="gps-map-wrap" style={{ marginBottom: 8 }}>
                  <iframe
                    title="Peta Wilayah Cikancung"
                    src={osmEmbedUrl}
                    className="gps-map-iframe"
                    loading="lazy"
                  />
                </div>
              )}
              <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                Pilih Titik Terdekat di Peta Kecamatan Cikancung:
              </div>
              <div className="gps-preset-chips">
                {CIKANCUNG_CENTERS.map((pt) => (
                  <button
                    key={pt.name}
                    type="button"
                    className="gps-preset-chip"
                    onClick={() => handlePickMapPoint(pt.lat, pt.lng, pt.name)}
                  >
                    <MapPin size={11} />
                    <span>{pt.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {error && <div className="field-error" style={{ marginTop: 6 }}>{error}</div>}
    </div>
  );
}

