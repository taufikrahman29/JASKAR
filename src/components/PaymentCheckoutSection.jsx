import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  ImagePlus,
  QrCode,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { compressImageFile } from '../utils/imageCompress';

export default function PaymentCheckoutSection({
  paymentMethod,
  onChangeMethod,
  proofPreview,
  proofName,
  onProofChange,
  paidNominal,
  onNominalChange,
  servicePrice = 0,
  extraFee = 0,
  deliveryFee = 0,
  discount = 0,
}) {
  const [config, setConfig] = useState({
    merchantName: 'JASA KARTA CIKANCUNG',
    qrisImageUrl: '',
    qrisEnabled: false,
    cashEnabled: true,
  });
  const fileRef = useRef(null);

  useEffect(() => {
    api
      .getPaymentConfig()
      .then((cfg) => {
        if (cfg) {
          setConfig(cfg);
          const qrisReady = Boolean(cfg.qrisEnabled && cfg.qrisImageUrl);
          if (!qrisReady && paymentMethod === 'QRIS') {
            onChangeMethod?.('CASH');
          }
        }
      })
      .catch(() => {});
  }, []);

  const canShowQris = Boolean(config.qrisEnabled && config.qrisImageUrl);

  const totalAmount = Math.max(
    0,
    Number(servicePrice || 0) +
      Number(extraFee || 0) +
      Number(deliveryFee || 0) -
      Number(discount || 0)
  );

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImageFile(file);
    if (compressed) {
      onProofChange?.(compressed, file.name);
    }
  };

  return (
    <div className="payment-checkout-box">
      <div className="booking-card-head" style={{ marginBottom: 10 }}>
        <ShieldCheck size={16} color="#0C2F75" />
        <span>{canShowQris ? 'Metode Pembayaran (QRIS / CASH) *' : 'Metode Pembayaran *'}</span>
      </div>

      {totalAmount > 0 && (
        <div className="booking-summary-box" style={{ marginBottom: 10 }}>
          <div className="summary-row">
            <span>Harga Layanan</span>
            <strong>Rp {Number(servicePrice || 0).toLocaleString('id-ID')}</strong>
          </div>
          {extraFee > 0 && (
            <div className="summary-row">
              <span>Biaya Tambahan</span>
              <strong>Rp {Number(extraFee).toLocaleString('id-ID')}</strong>
            </div>
          )}
          {deliveryFee > 0 && (
            <div className="summary-row">
              <span>Ongkos Pengantaran</span>
              <strong>Rp {Number(deliveryFee).toLocaleString('id-ID')}</strong>
            </div>
          )}
          {discount > 0 && (
            <div className="summary-row">
              <span>Diskon</span>
              <strong style={{ color: '#16A34A' }}>
                -Rp {Number(discount).toLocaleString('id-ID')}
              </strong>
            </div>
          )}
          <div className="summary-row" style={{ borderTop: '1px solid #E2E8F0', paddingTop: 6 }}>
            <strong>Total Pembayaran</strong>
            <strong style={{ color: '#0B63F6', fontSize: 14 }}>
              Rp {totalAmount.toLocaleString('id-ID')}
            </strong>
          </div>
        </div>
      )}

      <div className="payment-method-grid">
        {canShowQris && (
          <button
            type="button"
            className={`pay-method-card ${paymentMethod === 'QRIS' ? 'active' : ''}`}
            onClick={() => onChangeMethod('QRIS')}
          >
            <div className="pay-method-icon qris">
              <QrCode size={18} />
            </div>
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div className="pay-method-title">QRIS</div>
              <div className="pay-method-sub">Scan & bayar, unggah bukti</div>
            </div>
          </button>
        )}

        {config.cashEnabled && (
          <button
            type="button"
            className={`pay-method-card ${paymentMethod === 'CASH' ? 'active' : ''}`}
            onClick={() => onChangeMethod('CASH')}
          >
            <div className="pay-method-icon cash">
              <Banknote size={18} />
            </div>
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div className="pay-method-title">CASH (Tunai)</div>
              <div className="pay-method-sub">Bayar langsung ke petugas</div>
            </div>
          </button>
        )}
      </div>

      {canShowQris && paymentMethod === 'QRIS' && (
        <div className="qris-panel page-enter">
          <div className="qris-merchant-bar">
            <QrCode size={15} color="#0C2F75" />
            <span>Merchant: <strong>{config.merchantName}</strong></span>
          </div>

          {config.qrisImageUrl ? (
            <div className="qris-img-frame">
              <img
                src={config.qrisImageUrl}
                alt={`QRIS Resmi ${config.merchantName}`}
                className="qris-official-img"
              />
              <div className="qris-scan-hint">
                Scan QRIS resmi di atas lalu unggah bukti transfer di bawah ini.
              </div>
            </div>
          ) : (
            <div className="saas-empty-inline" style={{ marginBottom: 10 }}>
              QRIS resmi belum diunggah oleh admin di menu Pembayaran. Anda dapat memilih CASH atau konfirmasi ke admin.
            </div>
          )}

          <div className="form-group" style={{ marginTop: 10 }}>
            <label className="form-label">Nominal Pembayaran (Rp)</label>
            <input
              type="number"
              min="0"
              className="form-control"
              placeholder={totalAmount > 0 ? String(totalAmount) : 'Masukkan nominal transfer'}
              value={paidNominal}
              onChange={(e) => onNominalChange?.(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Upload Bukti Pembayaran QRIS *</label>
            {!proofPreview ? (
              <button
                type="button"
                className="secondary-btn"
                style={{ width: 'auto', display: 'inline-flex', gap: 6, alignItems: 'center' }}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={15} />
                <span>Unggah Bukti Transfer</span>
              </button>
            ) : (
              <div className="upload-preview-card">
                <img src={proofPreview} alt="Bukti QRIS" className="upload-preview-img" />
                <div style={{ flex: 1, fontSize: 12 }}>{proofName || 'bukti-qris.jpg'}</div>
                <button
                  type="button"
                  className="upload-remove-btn"
                  onClick={() => onProofChange?.('', '')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFile}
              style={{ display: 'none' }}
            />
          </div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 6, display: 'flex', gap: 5, alignItems: 'center' }}>
            <Clock size={12} />
            <span>Status awal: <strong>Menunggu Verifikasi Admin</strong> (tidak otomatis lunas).</span>
          </div>
        </div>
      )}

      {paymentMethod === 'CASH' && (
        <div className="cash-panel page-enter">
          <CheckCircle2 size={15} color="#16A34A" style={{ flexShrink: 0 }} />
          <span>
            Pembayaran tunai diserahkan langsung kepada petugas saat layanan berlangsung. Petugas & admin akan mengonfirmasi status <strong>Lunas</strong>.
          </span>
        </div>
      )}
    </div>
  );
}

