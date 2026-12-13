import { useState } from 'react';
import { CalendarClock, MapPin, ShieldCheck, X } from 'lucide-react';
import { PAYMENT_METHODS, VILLAGES } from '../data/mockData';

export default function BookingModal({
  service,
  initialVariantId,
  defaultVillage,
  defaultAddress,
  onClose,
  onSubmit,
}) {
  const variants = service?.variants || [];
  const defaultVariant =
    variants.find((v) => v.id === initialVariantId) || variants[0];

  const [variantId, setVariantId] = useState(defaultVariant?.id || '');
  const [village, setVillage] = useState(defaultVillage || VILLAGES[0]);
  const [address, setAddress] = useState(defaultAddress || '');
  const [schedule, setSchedule] = useState('Sekarang (Secepatnya)');
  const [payment, setPayment] = useState(PAYMENT_METHODS[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const selectedVariant =
    variants.find((v) => v.id === variantId) || defaultVariant;

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!address.trim()) {
      setError('Mohon isi alamat lengkap atau patokan rumah Anda.');
      return;
    }
    onSubmit({
      service,
      variant: selectedVariant,
      village,
      address: address.trim(),
      schedule,
      payment,
      notes: notes.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 12,
          }}
        >
          <div>
            <span className="package-tag" style={{ marginBottom: 4 }}>
              Form Pemesanan
            </span>
            <h3 className="section-title">{service.name || service.label}</h3>
            <p style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
              {service.desc}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form pemesanan"
            style={{
              border: 'none',
              background: '#F1F5F9',
              borderRadius: '50%',
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#475569',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleConfirm}>
          <div className="form-group">
            <label className="form-label">Pilih Jenis Layanan</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {variants.map((v) => {
                const active = v.id === selectedVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariantId(v.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: active
                        ? '1.5px solid #0B63F6'
                        : '1px solid #E2E8F0',
                      background: active ? '#EFF6FF' : '#FFFFFF',
                      cursor: 'pointer',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: '#0F172A',
                        }}
                      >
                        {v.name}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748B' }}>
                        Estimasi: {v.eta}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="booking-village">
              Desa / Wilayah
            </label>
            <select
              id="booking-village"
              className="form-control"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
            >
              {VILLAGES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="booking-address">
              Alamat Lengkap / Patokan (RT/RW)
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="booking-address"
                type="text"
                className="form-control"
                placeholder="Contoh: Kp. Cijapati RT 02/05 dekat Masjid"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>
            {error && (
              <div style={{ color: '#DC2626', fontSize: 11.5, marginTop: 4 }}>
                {error}
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="booking-schedule">
              Jadwal Kedatangan
            </label>
            <select
              id="booking-schedule"
              className="form-control"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
            >
              <option value="Sekarang (Secepatnya)">Sekarang (Secepatnya)</option>
              <option value="Hari ini, 17:00 WIB">Hari ini, 17:00 WIB</option>
              <option value="Besok Pagi, 08:00 WIB">Besok Pagi, 08:00 WIB</option>
              <option value="Besok Siang, 13:00 WIB">Besok Siang, 13:00 WIB</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="booking-payment">
              Metode Pembayaran
            </label>
            <select
              id="booking-payment"
              className="form-control"
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="booking-notes">
              Catatan Tambahan (Opsional)
            </label>
            <input
              id="booking-notes"
              type="text"
              className="form-control"
              placeholder="Contoh: Bawa sapu lidi / hubungi WA sebelum datang"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
            }}
          >
            <div style={{ fontSize: 12, color: '#475569' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <ShieldCheck size={14} color="#059669" />
                <span>Garansi layanan Karang Taruna</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                <MapPin size={13} color="#F59E0B" />
                <span>{village}</span>
                <span>•</span>
                <CalendarClock size={13} color="#0B63F6" />
                <span>{selectedVariant?.eta}</span>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10.5, color: '#64748B' }}>Estimasi</div>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#0B2B6E' }}>
                {selectedVariant?.eta}
              </div>
            </div>
          </div>

          <button type="submit" className="primary-btn">
            Konfirmasi & Kirim Pesanan
          </button>
        </form>
      </div>
    </div>
  );
}

