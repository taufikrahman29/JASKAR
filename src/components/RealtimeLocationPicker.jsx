import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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

export function isValidCoordinates(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return false;
  if (nLat < -90 || nLat > 90 || nLng < -180 || nLng > 180) return false;
  if (nLat === 0 && nLng === 0) return false;
  return true;
}

async function reverseGeocode(lat, lng) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { address: '', offline: true };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&accept-language=id`,
      { headers: { Accept: 'application/json' }, signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (!res.ok) return { address: '', offline: false };
    const data = await res.json();
    return { address: data?.display_name || '', offline: false };
  } catch {
    return { address: '', offline: false };
  }
}

function createPinIcon() {
  return L.divIcon({
    className: 'jaskar-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#0B63F6;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.35);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#FFFFFF;transform:rotate(45deg);"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });
}

export default function RealtimeLocationPicker({
  lat,
  lng,
  accuracy,
  maxAccuracyMeters = 150,
  address,
  onLocationChange,
  error,
}) {
  const hasCoords = isValidCoordinates(lat, lng);
  const [gpsStatus, setGpsStatus] = useState(hasCoords ? 'success' : 'idle'); // idle | loading | success | warning | error
  const [gpsMessage, setGpsMessage] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [mapReloadKey, setMapReloadKey] = useState(0);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;

  const commitPoint = async (nextLatRaw, nextLngRaw, nextAccuracy, sourceLabel = '') => {
    const nextLat = Number(Number(nextLatRaw).toFixed(6));
    const nextLng = Number(Number(nextLngRaw).toFixed(6));
    if (!isValidCoordinates(nextLat, nextLng)) {
      setGpsStatus('error');
      setGpsMessage('Koordinat tidak valid. Silakan ambil ulang lokasi GPS atau pilih titik di peta.');
      return;
    }

    const mapUrl = `https://www.google.com/maps?q=${nextLat},${nextLng}`;
    const updatedAt = new Date().toISOString();

    // Immediately emit valid coordinates so state never lags or reverts
    onLocationChangeRef.current?.({
      lat: nextLat,
      lng: nextLng,
      accuracy: nextAccuracy,
      address: address || `Koordinat (${nextLat}, ${nextLng})`,
      mapUrl,
      locationUpdatedAt: updatedAt,
    });

    const { address: geocoded, offline } = await reverseGeocode(nextLat, nextLng);
    const resolvedAddr = geocoded || `Titik GPS (${nextLat}, ${nextLng})`;

    if (nextAccuracy !== null && nextAccuracy !== undefined && nextAccuracy > maxAccuracyMeters) {
      setGpsStatus('warning');
      setGpsMessage(
        `Akurasi GPS masih rendah (±${Math.round(nextAccuracy)} m, batas disarankan ≤${maxAccuracyMeters} m). Silakan ambil ulang lokasi di tempat terbuka atau geser pin di peta.`
      );
    } else if (offline || !geocoded) {
      setGpsStatus('success');
      setGpsMessage(
        sourceLabel
          ? `${sourceLabel} Alamat otomatis tidak tersedia, koordinat tetap tersimpan.`
          : 'Koordinat valid tersimpan. Alamat otomatis tidak tersedia, Anda dapat menggeser pin di peta.'
      );
    } else {
      setGpsStatus('success');
      setGpsMessage(sourceLabel || 'Lokasi realtime berhasil ditemukan.');
    }

    onLocationChangeRef.current?.({
      lat: nextLat,
      lng: nextLng,
      accuracy: nextAccuracy,
      address: resolvedAddr,
      mapUrl,
      locationUpdatedAt: updatedAt,
    });
  };

  // Initialize / sync interactive Leaflet map whenever map is visible
  const mapVisible = hasCoords || showMapPicker;
  useEffect(() => {
    if (!mapVisible || !mapContainerRef.current) return;

    setMapError(false);
    const startLat = hasCoords ? Number(lat) : -7.0167;
    const startLng = hasCoords ? Number(lng) : 107.8333;

    if (!mapInstanceRef.current) {
      try {
        const map = L.map(mapContainerRef.current, {
          center: [startLat, startLng],
          zoom: hasCoords ? 17 : 14,
          zoomControl: true,
        });

        const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 19,
        });

        let tileErrors = 0;
        tileLayer.on('tileerror', () => {
          tileErrors += 1;
          if (tileErrors >= 3) {
            setMapError(true);
          }
        });
        tileLayer.addTo(map);

        const marker = L.marker([startLat, startLng], {
          draggable: true,
          icon: createPinIcon(),
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          commitPoint(pos.lat, pos.lng, null, 'Pin peta digeser. Koordinat terbaru disimpan.');
        });

        map.on('click', (e) => {
          marker.setLatLng(e.latlng);
          if (circleRef.current) {
            circleRef.current.remove();
            circleRef.current = null;
          }
          commitPoint(e.latlng.lat, e.latlng.lng, null, 'Titik peta dipilih. Koordinat terbaru disimpan.');
        });

        mapInstanceRef.current = map;
        markerRef.current = marker;
        window.setTimeout(() => map.invalidateSize(), 150);
      } catch {
        setMapError(true);
      }
    }

    return () => {
      if (!mapVisible && mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }
    };
  }, [mapVisible, mapReloadKey]);

  // Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }
    };
  }, []);

  // Sync marker & accuracy circle when lat/lng/accuracy change externally (e.g. GPS button or preset chip)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !isValidCoordinates(lat, lng)) return;

    const current = marker.getLatLng();
    const targetLat = Number(lat);
    const targetLng = Number(lng);
    if (Math.abs(current.lat - targetLat) > 0.000001 || Math.abs(current.lng - targetLng) > 0.000001) {
      marker.setLatLng([targetLat, targetLng]);
      map.setView([targetLat, targetLng], Math.max(map.getZoom(), 16), { animate: true });
    }

    if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }
    if (accuracy !== null && accuracy !== undefined && Number(accuracy) > 0) {
      circleRef.current = L.circle([targetLat, targetLng], {
        radius: Number(accuracy),
        color: Number(accuracy) > maxAccuracyMeters ? '#D97706' : '#0B63F6',
        fillColor: Number(accuracy) > maxAccuracyMeters ? '#FDE68A' : '#93C5FD',
        fillOpacity: 0.2,
        weight: 1,
      }).addTo(map);
    }
  }, [lat, lng, accuracy, maxAccuracyMeters]);

  const handleUseMyLocation = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setGpsStatus('warning');
      setGpsMessage('Koneksi internet terputus. GPS perangkat tetap dicoba, atau pilih titik di peta.');
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsMessage(
        'Browser Anda tidak mendukung GPS (Geolocation). Silakan pilih titik lokasi melalui peta di bawah.'
      );
      setShowMapPicker(true);
      return;
    }

    setGpsStatus('loading');
    setGpsMessage('Mencari sinyal GPS akurasi tinggi...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        const nextAcc = Number.isFinite(pos.coords.accuracy)
          ? Number(pos.coords.accuracy.toFixed(1))
          : null;

        await commitPoint(nextLat, nextLng, nextAcc, 'Lokasi GPS realtime berhasil ditemukan.');
      },
      (err) => {
        setGpsStatus('error');
        if (err?.code === 1) {
          setGpsMessage(
            'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser Anda lalu tekan "Gunakan Lokasi Saya", atau pilih titik di peta.'
          );
        } else if (err?.code === 2) {
          setGpsMessage(
            'GPS perangkat tidak aktif atau sinyal lokasi tidak tersedia. Aktifkan GPS lalu coba lagi, atau pilih titik di peta.'
          );
        } else if (err?.code === 3) {
          setGpsMessage(
            'Waktu pencarian sinyal GPS habis. Pastikan Anda berada di area terbuka lalu coba lagi, atau pilih titik di peta.'
          );
        } else {
          setGpsMessage(
            'Gagal mendapatkan lokasi GPS. Silakan coba lagi atau pilih titik lokasi melalui peta.'
          );
        }
        setShowMapPicker(true);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handlePickMapPoint = async (ptLat, ptLng, label) => {
    setGpsStatus('loading');
    await commitPoint(ptLat, ptLng, null, `Titik peta diperbarui (${label}). Anda dapat menggeser pin untuk presisi lebih tepat.`);
  };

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
                <span>Mencari GPS...</span>
              </span>
            )}
            {gpsStatus === 'success' && (
              <span className="gps-badge success">
                <CheckCircle2 size={12} />
                <span>
                  {accuracy !== null && accuracy !== undefined
                    ? `GPS Akurat (±${Math.round(accuracy)} m)`
                    : 'Titik Lokasi Valid'}
                </span>
              </span>
            )}
            {gpsStatus === 'warning' && (
              <span className="gps-badge error" style={{ background: '#FEF3C7', color: '#B45309' }}>
                <AlertCircle size={12} />
                <span>
                  {accuracy !== null && accuracy !== undefined
                    ? `Akurasi Rendah (±${Math.round(accuracy)} m)`
                    : 'Periksa Titik Lokasi'}
                </span>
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
          className={`gps-notice ${gpsStatus === 'error' || gpsStatus === 'warning' ? 'error' : 'info'}`}
        >
          {gpsMessage}
        </div>
      )}

      {mapVisible && (
        <div className="gps-result-box page-enter">
          {hasCoords && (
            <div className="gps-addr-text">
              <MapPin size={14} color="#0B63F6" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, color: '#0F172A', fontSize: 12.5 }}>
                  {address || `Titik GPS (${lat}, ${lng})`}
                </div>
                <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                  Lat: {lat} • Lng: {lng}
                  {accuracy !== null && accuracy !== undefined ? ` • Akurasi: ±${Math.round(accuracy)} meter` : ' • Pin Manual'}
                </div>
              </div>
            </div>
          )}

          <div className="gps-map-wrap" style={{ position: 'relative', minHeight: 200 }}>
            <div
              ref={mapContainerRef}
              className="gps-map-iframe"
              style={{ width: '100%', height: 210, zIndex: 1 }}
              aria-label="Peta interaktif titik lokasi"
            />
            {mapError && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 10,
                  background: 'rgba(248, 250, 252, 0.94)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 12,
                  textAlign: 'center',
                  fontSize: 12,
                  color: '#334155',
                }}
              >
                <AlertCircle size={18} color="#DC2626" style={{ marginBottom: 4 }} />
                <span>Peta gagal dimuat (periksa koneksi internet Anda).</span>
                <button
                  type="button"
                  className="gps-link-btn"
                  style={{ marginTop: 6 }}
                  onClick={() => {
                    if (mapInstanceRef.current) {
                      mapInstanceRef.current.remove();
                      mapInstanceRef.current = null;
                    }
                    setMapReloadKey((k) => k + 1);
                  }}
                >
                  <RefreshCw size={12} />
                  <span>Muat Ulang Peta</span>
                </button>
              </div>
            )}
          </div>
          <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>
            Geser pin biru atau ketuk peta untuk mengoreksi titik lokasi secara manual.
          </div>

          {hasCoords && (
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
                onClick={handleUseMyLocation}
                disabled={gpsStatus === 'loading'}
              >
                <RefreshCw size={12} />
                <span>Ambil Ulang GPS</span>
              </button>
            </div>
          )}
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
                  ? 'Sembunyikan Peta Manual'
                  : 'Pilih Titik Lokasi Melalui Peta'}
              </span>
            </button>
          )}

          {showMapPicker && (
            <div className="page-enter">
              <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                Pilih Titik Terdekat di Kecamatan Cikancung (lalu geser pin jika perlu):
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
