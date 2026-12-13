import { CheckCircle2, Clock, Info, ShieldCheck, Sparkles, X } from 'lucide-react';
import Service3DIcon from './Service3DIcons';

export default function ServiceDetailModal({
  service,
  onClose,
  onBookNow,
}) {
  if (!service) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Detail ${service.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              className="catalog-ring-badge"
              style={{ borderColor: service.accentColor }}
            >
              <Service3DIcon id={service.id} size={34} />
            </span>
            <div>
              <span
                className="catalog-cat-pill"
                style={{
                  backgroundColor: service.accentColor,
                  display: 'inline-block',
                  marginBottom: 4,
                }}
              >
                {service.category}
              </span>
              <h3 className="section-title">{service.name}</h3>
            </div>
          </div>

          <button
            type="button"
            className="modal-close-circle"
            onClick={onClose}
            aria-label="Tutup detail layanan"
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, marginBottom: 14 }}>
          {service.desc}
        </p>

        <div className="detail-meta-strip">
          <div className="detail-meta-item">
            <Clock size={15} color="#0B63F6" />
            <div>
              <div className="detail-meta-label">Estimasi Durasi</div>
              <div className="detail-meta-val">{service.duration}</div>
            </div>
          </div>
          <div className="detail-meta-item">
            <Info size={15} color="#059669" />
            <div>
              <div className="detail-meta-label">Informasi Tarif</div>
              <div className="detail-meta-val">Konfirmasi transparan via Admin</div>
            </div>
          </div>
        </div>

        <div className="detail-section-box">
          <div className="detail-box-title">
            <Sparkles size={14} color="#0B63F6" />
            <span>Fasilitas Layanan</span>
          </div>
          <ul className="detail-list">
            {(service.facilities || []).map((f) => (
              <li key={f}>
                <CheckCircle2 size={14} color="#16A34A" style={{ flexShrink: 0 }} />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="detail-section-box">
          <div className="detail-box-title">
            <ShieldCheck size={14} color="#0C2F75" />
            <span>Ketentuan Layanan</span>
          </div>
          <ul className="detail-list">
            {(service.terms || []).map((t) => (
              <li key={t}>
                <span className="bullet-dot" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="detail-section-box">
          <div className="detail-box-title">
            <span>Pilihan Paket Tersedia</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(service.variants || []).map((v) => (
              <button
                key={v.id}
                type="button"
                className="variant-preview-btn"
                onClick={() => onBookNow(service, v.id)}
              >
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{v.name}</span>
                <span style={{ fontSize: 11, color: '#0B63F6', fontWeight: 700 }}>
                  {v.eta} ›
                </span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="primary-btn"
          style={{ marginTop: 6 }}
          onClick={() => onBookNow(service, service.variants?.[0]?.id)}
        >
          Booking Sekarang
        </button>
      </div>
    </div>
  );
}

