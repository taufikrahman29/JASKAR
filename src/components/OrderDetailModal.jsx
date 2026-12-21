import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquare,
  Star,
  Ticket,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { ORDER_STATUS_FLOW } from '../data/mockData';

const STATUS_STYLE = {
  'Permintaan Masuk': { bg: '#EFF6FF', color: '#1D4ED8' },
  'Pesanan Masuk': { bg: '#EFF6FF', color: '#1D4ED8' },
  'Menunggu Konfirmasi': { bg: '#EFF6FF', color: '#1D4ED8' },
  'Mencari Anggota': { bg: '#F3E8FF', color: '#7E22CE' },
  'Anggota Ditugaskan': { bg: '#E0F2FE', color: '#0369A1' },
  'Sedang Diproses': { bg: '#FEF3C7', color: '#B45309' },
  Selesai: { bg: '#DCFCE7', color: '#15803D' },
  Dibatalkan: { bg: '#FEE2E2', color: '#B91C1C' },
};

export default function OrderDetailModal({
  order,
  onClose,
  onCancelOrder,
  onReviewSubmitted,
  onContactWorker,
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [feedback, setFeedback] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    setRating(order?.review?.rating || 0);
    setComment(order?.review?.comment || '');
    setFeedback(order?.review?.feedback || '');
    setPhotoPreview(order?.review?.photo_url || '');
    setReviewError('');
  }, [order?.id, order?.review]);

  if (!order) return null;
  const st = STATUS_STYLE[order.status] || STATUS_STYLE['Menunggu Konfirmasi'];
  const currentStageIndex = ORDER_STATUS_FLOW.indexOf(order.status);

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

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (rating < 1 || isSavingReview) return;
    setIsSavingReview(true);
    setReviewError('');
    try {
      let uploadedUrl = '';
      if (photoPreview && photoPreview.startsWith('data:image/')) {
        const up = await api.uploadPhoto(photoName || 'ulasan.jpg', photoPreview);
        uploadedUrl = up.url;
      }
      const createdReview = await api.submitReview({
        ticketCode: order.ticketCode,
        rating,
        comment: comment.trim(),
        feedback: feedback.trim(),
        photoUrl: uploadedUrl,
      });
      onReviewSubmitted(order.ticketCode, createdReview);
    } catch (err) {
      setReviewError(err.message || 'Gagal mengirim ulasan.');
    } finally {
      setIsSavingReview(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Detail Pesanan ${order.ticketCode}`}
        onClick={(e) => e.stopPropagation()}
      >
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
            <span
              className="package-tag"
              style={{ background: st.bg, color: st.color }}
            >
              {order.status}
            </span>
            <h3 className="section-title">{order.packageLabel}</h3>
            <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
              Tiket: <strong>{order.ticketCode}</strong> •{' '}
              {new Date(order.createdAt).toLocaleString('id-ID', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pesanan"
            className="modal-close-circle"
          >
            <X size={16} />
          </button>
        </div>

        {/* 5-Stage Progress Timeline */}
        {order.status !== 'Dibatalkan' && (
          <div className="order-timeline">
            {ORDER_STATUS_FLOW.map((step, idx) => {
              const done = currentStageIndex >= idx;
              const current = currentStageIndex === idx;
              return (
                <div
                  key={step}
                  className={`timeline-step ${done ? 'done' : ''} ${
                    current ? 'current' : ''
                  }`}
                >
                  <span className="timeline-dot">
                    {done ? <CheckCircle2 size={12} /> : idx + 1}
                  </span>
                  <span className="timeline-label">{step}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Order Metadata Box */}
        <div
          style={{
            background: '#F8FAFC',
            borderRadius: 14,
            padding: 13,
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 9, fontSize: 12.5 }}>
            <MapPin size={16} color="#F59E0B" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontWeight: 700, color: '#0F172A' }}>{order.village}</div>
              <div style={{ color: '#64748B' }}>{order.address}</div>
              {order.destination && (
                <div style={{ color: '#0B63F6', fontWeight: 600, marginTop: 2 }}>
                  Tujuan: {order.destination}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 9, fontSize: 12.5 }}>
            <Clock size={16} color="#0B63F6" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontWeight: 700, color: '#0F172A' }}>Jadwal Layanan</div>
              <div style={{ color: '#64748B' }}>
                {order.scheduleDate}, {order.scheduleTime}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 9, fontSize: 12.5 }}>
            <UserCheck size={16} color="#059669" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontWeight: 700, color: '#0F172A' }}>
                Anggota Karang Taruna Bertugas
              </div>
              <div style={{ color: '#64748B' }}>
                {order.assignedMemberName
                  ? `${order.assignedMemberName} (${order.assignedMemberUnit})`
                  : 'Admin sedang mencarikan anggota yang bersedia'}
              </div>
              {order.assignedMemberPhone && (
                <div style={{ fontSize: 11.5, color: '#0B63F6', fontWeight: 600 }}>
                  Kontak Anggota: {order.assignedMemberPhone}
                </div>
              )}
            </div>
          </div>

          {order.description && (
            <div
              style={{
                fontSize: 12,
                color: '#334155',
                background: '#FFFFFF',
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid #E2E8F0',
              }}
            >
              <strong>Keperluan:</strong> {order.description}
            </div>
          )}

          {order.photoUrl && (
            <img
              src={order.photoUrl}
              alt="Lampiran pesanan"
              style={{
                width: '100%',
                maxHeight: 150,
                objectFit: 'cover',
                borderRadius: 10,
                border: '1px solid #E2E8F0',
              }}
            />
          )}

          {order.notes && (
            <div
              style={{
                fontSize: 12,
                color: '#475569',
                background: '#FFFFFF',
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid #E2E8F0',
              }}
            >
              Catatan: {order.notes}
            </div>
          )}

          {order.history?.length > 0 && (
            <div style={{ borderTop: '1px dashed #CBD5E1', paddingTop: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                Riwayat Status:
              </div>
              {order.history.map((h) => (
                <div key={h.id} style={{ fontSize: 11, color: '#64748B', marginBottom: 2 }}>
                  • <strong>{h.status}</strong> — {h.note}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sistem Ulasan Pelanggan (Muncul saat Selesai, 1 ulasan per tiket) */}
        {order.status === 'Selesai' && (
          <div className="review-box">
            <div className="review-box-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Star size={16} fill="#F59E0B" color="#F59E0B" />
                <span>Ulasan & Rating Pelanggan</span>
              </div>
              <span className="ticket-pill" style={{ marginBottom: 0 }}>
                <Ticket size={12} />
                <span>{order.ticketCode}</span>
              </span>
            </div>

            {order.review ? (
              <div className="review-saved-view">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={17}
                        color="#F59E0B"
                        fill={s <= order.review.rating ? '#F59E0B' : 'none'}
                      />
                    ))}
                    <span style={{ fontSize: 12, fontWeight: 700, marginLeft: 4 }}>
                      {order.review.rating}/5
                    </span>
                  </div>
                  <span
                    className="package-tag"
                    style={{
                      marginBottom: 0,
                      background:
                        order.review.status === 'approved'
                          ? '#DCFCE7'
                          : order.review.status === 'rejected'
                          ? '#FEE2E2'
                          : '#FEF3C7',
                      color:
                        order.review.status === 'approved'
                          ? '#15803D'
                          : order.review.status === 'rejected'
                          ? '#B91C1C'
                          : '#B45309',
                    }}
                  >
                    {order.review.status === 'approved'
                      ? 'Ditampilkan Publik'
                      : order.review.status === 'rejected'
                      ? 'Ditolak Admin'
                      : 'Menunggu Moderasi Admin'}
                  </span>
                </div>
                {order.review.comment && (
                  <p className="review-saved-text">&ldquo;{order.review.comment}&rdquo;</p>
                )}
                {order.review.feedback && (
                  <p className="review-saved-text" style={{ color: '#475569' }}>
                    Masukan: {order.review.feedback}
                  </p>
                )}
                {order.review.admin_reply && (
                  <div
                    style={{
                      marginTop: 6,
                      padding: '6px 9px',
                      borderRadius: 8,
                      background: '#EFF6FF',
                      fontSize: 11.5,
                      color: '#0C2F75',
                    }}
                  >
                    <strong>Tanggapan Admin:</strong> {order.review.admin_reply}
                  </div>
                )}
                {order.review.photo_url && (
                  <img
                    src={order.review.photo_url}
                    alt={`Dokumentasi ${order.ticketCode}`}
                    className="review-saved-img"
                  />
                )}
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit}>
                <div style={{ fontSize: 12, color: '#64748B', marginBottom: 8 }}>
                  Beri rating 1–5 bintang, komentar, dan foto dokumentasi untuk tiket{' '}
                  <strong>{order.ticketCode}</strong>:
                </div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Beri ${star} bintang`}
                      className="star-pick-btn"
                    >
                      <Star
                        size={26}
                        color="#F59E0B"
                        fill={star <= rating ? '#F59E0B' : 'none'}
                      />
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Tulis ulasan Anda tentang layanan dan petugas..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  style={{ marginBottom: 8 }}
                />

                <input
                  type="text"
                  className="form-control"
                  placeholder="Masukan pelayanan untuk JASA KARTA (opsional)..."
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  style={{ marginBottom: 8 }}
                />

                {!photoPreview ? (
                  <button
                    type="button"
                    className="upload-dropzone"
                    style={{ padding: '10px 12px', marginBottom: 10 }}
                    onClick={() => fileRef.current?.click()}
                  >
                    <ImagePlus size={18} color="#0B63F6" />
                    <span className="upload-title" style={{ fontSize: 12 }}>
                      Unggah Foto Dokumentasi (Opsional)
                    </span>
                  </button>
                ) : (
                  <div className="upload-preview-card" style={{ marginBottom: 10 }}>
                    <img
                      src={photoPreview}
                      alt="Preview foto ulasan"
                      className="upload-preview-img"
                    />
                    <div style={{ flex: 1, fontSize: 12, fontWeight: 700 }}>
                      Foto dokumentasi siap dikirim
                    </div>
                    <button
                      type="button"
                      className="upload-remove-btn"
                      onClick={() => {
                        setPhotoPreview('');
                        if (fileRef.current) fileRef.current.value = '';
                      }}
                      aria-label="Hapus foto ulasan"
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

                {reviewError && (
                  <div className="field-error" style={{ marginBottom: 8 }}>
                    {reviewError}
                  </div>
                )}

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={rating < 1 || isSavingReview}
                  style={{ opacity: rating < 1 ? 0.6 : 1 }}
                >
                  {isSavingReview ? (
                    <>
                      <Loader2 size={15} className="spin-icon" />
                      <span>Mengirim Ulasan...</span>
                    </>
                  ) : (
                    <span>Kirim Ulasan ({order.ticketCode})</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>

          <button
            type="button"
            className="secondary-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onClick={() => onContactWorker(order)}
          >
            <MessageSquare size={15} color="#0B63F6" />
            <span>Chat di Inbox Aplikasi</span>
          </button>

          {(order.status === 'Permintaan Masuk' ||
            order.status === 'Pesanan Masuk' ||
            order.status === 'Menunggu Konfirmasi' ||
            order.status === 'Mencari Anggota') && (
            <button
              type="button"
              className="secondary-btn"
              style={{ color: '#DC2626', borderColor: '#FECACA' }}
              onClick={() => onCancelOrder(order.id)}
            >
              Batalkan Pesanan
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
