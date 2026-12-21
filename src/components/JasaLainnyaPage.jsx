import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '../api/client';

export default function JasaLainnyaPage({
  defaultProfile,
  defaultVillage,
  onBack,
  onNotifyToast,
}) {
  const [customerName, setCustomerName] = useState(
    defaultProfile?.name && defaultProfile.name !== 'Warga Kecamatan Cikancung!'
      ? defaultProfile.name
      : ''
  );
  const [customerWa, setCustomerWa] = useState(defaultProfile?.phone || '');
  const [serviceType, setServiceType] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState(
    defaultProfile?.address
      ? `${defaultVillage || 'Kecamatan Cikancung'} — ${defaultProfile.address}`
      : ''
  );
  const [scheduleDate, setScheduleDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [scheduleTime, setScheduleTime] = useState('10:00 WIB');
  const [budgetEstimate, setBudgetEstimate] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState('');
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const fileRef = useRef(null);

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await api.getCustomRequests();
      setRequests(list || []);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(String(reader.result || ''));
      setPhotoName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !customerWa.trim() ||
      !serviceType.trim() ||
      !description.trim() ||
      !address.trim() ||
      isSubmitting
    ) {
      onNotifyToast?.('Lengkapi seluruh kolom wajib (*).');
      return;
    }
    setIsSubmitting(true);
    try {
      let uploadedUrl = '';
      if (photoPreview) {
        const up = await api.uploadPhoto(photoName || 'jasa-lainnya.jpg', photoPreview);
        uploadedUrl = up.url;
      }
      await api.createCustomRequest({
        customerName: customerName.trim(),
        customerWa: customerWa.trim(),
        serviceType: serviceType.trim(),
        description: description.trim(),
        address: address.trim(),
        scheduleDate,
        scheduleTime,
        budgetEstimate: budgetEstimate.trim(),
        photoUrl: uploadedUrl,
      });

      setSubmittedNotice(
        'Permintaan Anda berhasil dikirim. Silakan menunggu konfirmasi admin JASA KARTA. Pesanan belum dianggap diterima sebelum mendapatkan persetujuan admin.'
      );
      setServiceType('');
      setDescription('');
      setBudgetEstimate('');
      setPhotoPreview('');
      setPhotoName('');
      await loadRequests();
    } catch (err) {
      onNotifyToast?.(err.message || 'Gagal mengirim permintaan Jasa Lainnya.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCustomerDecision = async (reqId, approved) => {
    try {
      await api.customerApproveCustomRequest(reqId, approved);
      onNotifyToast?.(
        approved
          ? 'Harga & ketentuan disetujui! Pesanan Dikonfirmasi.'
          : 'Permintaan dibatalkan.'
      );
      await loadRequests();
    } catch (err) {
      onNotifyToast?.(err.message);
    }
  };

  return (
    <section className="subpage-wrap page-enter" aria-label="Jasa Lainnya">
      <div className="booking-topbar">
        <button
          type="button"
          className="back-circle-btn"
          onClick={onBack}
          aria-label="Kembali"
        >
          <ArrowLeft size={18} />
        </button>
        <div style={{ flex: 1 }}>
          <div className="booking-eyebrow">SISTEM JASA LAINNYA</div>
          <h2 className="booking-page-title">Pengajuan Jasa Khusus</h2>
        </div>
        <button
          type="button"
          className="back-circle-btn"
          onClick={loadRequests}
          aria-label="Segarkan"
        >
          <RefreshCw size={15} className={isLoading ? 'spin-icon' : undefined} />
        </button>
      </div>

      {submittedNotice && (
        <div
          className="booking-card page-enter"
          style={{
            marginBottom: 14,
            background: '#EFF6FF',
            borderColor: '#93C5FD',
            color: '#0C2F75',
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <ShieldCheck size={20} color="#0B63F6" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.5 }}>
              {submittedNotice}
            </div>
          </div>
        </div>
      )}

      <form className="booking-card" style={{ marginBottom: 14 }} onSubmit={handleSubmit}>
        <div className="booking-card-head">
          <Sparkles size={16} color="#7C3AED" />
          <span>Ajukan Jasa di Luar Layanan Tersedia</span>
        </div>

        <div className="booking-two-col">
          <div className="form-group">
            <label className="form-label" htmlFor="jl-name">
              Nama Lengkap *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="jl-name"
                type="text"
                className="form-control"
                required
                placeholder="Nama lengkap Anda"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="jl-wa">
              Nomor WhatsApp *
            </label>
            <input
              id="jl-wa"
              type="tel"
              className="form-control"
              required
              placeholder="08xxxxxxxxxx"
              value={customerWa}
              onChange={(e) => setCustomerWa(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="jl-type">
            Jenis Jasa yang Dibutuhkan *
          </label>
          <input
            id="jl-type"
            type="text"
            className="form-control"
            required
            placeholder="Contoh: Perbaikan atap bocor / Bantu pasang tenda acara / Kurir khusus"
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="jl-desc">
            Deskripsi Kebutuhan *
          </label>
          <textarea
            id="jl-desc"
            rows={3}
            className="form-control"
            required
            placeholder="Jelaskan detail pekerjaan yang dibutuhkan..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="jl-addr">
            Alamat atau Lokasi *
          </label>
          <input
            id="jl-addr"
            type="text"
            className="form-control"
            required
            placeholder="Desa, RT/RW, dan patokan lokasi"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div className="booking-two-col">
          <div className="form-group">
            <label className="form-label" htmlFor="jl-date">
              Tanggal Layanan *
            </label>
            <input
              id="jl-date"
              type="date"
              className="form-control"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="jl-time">
              Waktu Layanan *
            </label>
            <input
              id="jl-time"
              type="text"
              className="form-control"
              placeholder="10:00 WIB"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="jl-budget">
            Estimasi Anggaran (Opsional)
          </label>
          <input
            id="jl-budget"
            type="text"
            className="form-control"
            placeholder="Contoh: Rp 50.000 – Rp 100.000"
            value={budgetEstimate}
            onChange={(e) => setBudgetEstimate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Foto Pendukung (Opsional)</label>
          {!photoPreview ? (
            <button
              type="button"
              className="secondary-btn"
              style={{ width: 'auto', display: 'inline-flex', gap: 6, alignItems: 'center' }}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={15} />
              <span>Upload Foto Kondisi</span>
            </button>
          ) : (
            <div className="upload-preview-card">
              <img src={photoPreview} alt="Preview" className="upload-preview-img" />
              <div style={{ flex: 1, fontSize: 12 }}>{photoName}</div>
              <button
                type="button"
                className="upload-remove-btn"
                onClick={() => {
                  setPhotoPreview('');
                  setPhotoName('');
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            style={{ display: 'none' }}
          />
        </div>

        <button type="submit" className="primary-btn" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="spin-icon" />
              <span>Mengirim ke Admin...</span>
            </>
          ) : (
            <>
              <Send size={16} />
              <span>Kirim Permintaan Jasa Lainnya</span>
            </>
          )}
        </button>
      </form>

      {/* Customer Custom Requests Status List */}
      <div className="booking-card">
        <div className="booking-card-head">
          <Clock size={16} color="#0C2F75" />
          <span>Status Pengajuan Jasa Lainnya ({requests.length})</span>
        </div>

        {requests.length === 0 ? (
          <div style={{ fontSize: 12, color: '#64748B', textAlign: 'center', padding: 10 }}>
            Belum ada pengajuan Jasa Lainnya.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {requests.map((reqItem) => {
              const totalCost =
                Number(reqItem.quotedPrice || 0) + Number(reqItem.extraFee || 0);
              return (
                <div
                  key={reqItem.id}
                  style={{
                    border: '1px solid #E2E8F0',
                    borderRadius: 12,
                    padding: 12,
                    background: '#F8FAFC',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                    <div>
                      <span className="ticket-pill" style={{ marginBottom: 4 }}>
                        {reqItem.requestCode}
                      </span>
                      <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {reqItem.serviceType}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748B' }}>
                        <User size={11} /> {reqItem.customerName} •{' '}
                        <Phone size={11} /> {reqItem.customerWa}
                      </div>
                    </div>
                    <span className="package-tag" style={{ marginBottom: 0 }}>
                      {reqItem.status}
                    </span>
                  </div>

                  <div style={{ fontSize: 12, color: '#334155', marginTop: 6 }}>
                    <div>
                      <MapPin size={12} color="#F59E0B" /> {reqItem.address}
                    </div>
                    <div>
                      <Calendar size={12} color="#0B63F6" /> {reqItem.scheduleDate},{' '}
                      {reqItem.scheduleTime}
                    </div>
                    {totalCost > 0 && (
                      <div style={{ marginTop: 4, color: '#0C2F75', fontWeight: 800 }}>
                        Biaya Disepakati: Rp {totalCost.toLocaleString('id-ID')}
                      </div>
                    )}
                    {reqItem.assignedMemberName && (
                      <div style={{ marginTop: 2, color: '#15803D', fontWeight: 700 }}>
                        Petugas: {reqItem.assignedMemberName} ({reqItem.assignedMemberPhone})
                      </div>
                    )}
                    {reqItem.adminNote && (
                      <div style={{ marginTop: 4, fontStyle: 'italic', color: '#475569' }}>
                        Catatan Admin: {reqItem.adminNote}
                      </div>
                    )}
                  </div>

                  {reqItem.status === 'Menunggu Persetujuan Customer' && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        className="wa-submit-btn"
                        style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
                        onClick={() => handleCustomerDecision(reqItem.id, true)}
                      >
                        <CheckCircle2 size={14} />
                        <span>Setuju Harga & Ketentuan</span>
                      </button>
                      <button
                        type="button"
                        className="secondary-btn"
                        style={{ width: 'auto', padding: '8px 12px', fontSize: 12 }}
                        onClick={() => handleCustomerDecision(reqItem.id, false)}
                      >
                        Batalkan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

