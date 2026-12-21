import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  FileText,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { compressImageFile } from '../utils/imageCompress';
import PaymentCheckoutSection from './PaymentCheckoutSection';
import RealtimeLocationPicker, { isValidCoordinates } from './RealtimeLocationPicker';
import {
  isSpeechSupported,
  primeVoiceEngine,
  speakOrderSuccessVoice,
  stopVoiceNotification,
} from '../utils/voiceNotification';
import {
  ADMIN_CONTACTS,
  CATEGORY_FILTERS,
  CLEANING_PACKAGES,
  CLEANING_TYPES,
  SERVICES,
  VILLAGES,
} from '../data/mockData';

const getDestinationConfig = (category, serviceId) => {
  if (category === 'Pulsa & Digital') {
    return {
      required: false,
      label: '',
      placeholder: '',
      hint: '',
    };
  }
  if (serviceId === 'antar-jemput-sekolah') {
    return {
      required: true,
      label: 'Sekolah / Alamat Tujuan *',
      placeholder: 'Contoh: SDN Cikancung 01 / SMPN 1 Cikancung...',
      hint: 'Masukkan nama sekolah atau alamat pengantaran siswa.',
    };
  }
  if (serviceId === 'pendampingan-kesehatan') {
    return {
      required: true,
      label: 'Rumah Sakit / Faskes Tujuan *',
      placeholder: 'Contoh: Puskesmas Cikancung / RSUD Majalaya / RS AMC...',
      hint: 'Masukkan nama rumah sakit, puskesmas, atau klinik tujuan.',
    };
  }
  if (serviceId === 'tebus-obat') {
    return {
      required: true,
      label: 'Apotek / Lokasi Pengantaran Obat *',
      placeholder: 'Contoh: Apotek Cikancung -> antar ke Kp. Sukamulya...',
      hint: 'Sebutkan nama apotek atau alamat pengantaran obat.',
    };
  }
  if (category === 'Belanja & Kuliner') {
    return {
      required: true,
      label: 'Pasar / Warung / Tujuan Pengantaran *',
      placeholder: 'Contoh: Pasar Cikancung / Warung Bakso Mas Budi...',
      hint: 'Tulis nama pasar, toko, warung, atau lokasi tujuan singkat.',
    };
  }
  if (category === 'Pengiriman' || category === 'Jasa Angkut') {
    return {
      required: true,
      label: 'Tujuan / Alamat Penerima *',
      placeholder: 'Contoh: Kp. Cihanyir RT 02 (a.n. Ibu Siti) / Cicalengka...',
      hint: 'Masukkan alamat tujuan atau lokasi bongkar/penerima singkat.',
    };
  }
  if (category === 'Kebersihan') {
    return {
      required: true,
      label: 'Lokasi Pekerjaan Kebersihan *',
      placeholder: 'Contoh: Rumah di Kp. Cikancung RT 03 / Kantor Desa...',
      hint: 'Tulis patokan atau nama tempat lokasi pekerjaan kebersihan.',
    };
  }
  return {
    required: true,
    label: 'Tujuan / Keterangan Pengantaran *',
    placeholder: 'Contoh: Pasar Cikancung / Stasiun Cicalengka / Alamat tujuan...',
    hint: 'Masukkan nama tempat, lokasi tujuan, atau keterangan singkat.',
  };
};

const TIME_SLOTS = [
  '08:00 WIB',
  '10:00 WIB',
  '13:00 WIB',
  '15:00 WIB',
  '17:00 WIB',
  '19:00 WIB',
];

function getTodayDateISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatReadableDate(dateIso) {
  if (!dateIso) return '-';
  try {
    const [y, m, d] = dateIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateIso;
  }
}

function formatShortDate(dateIso) {
  if (!dateIso) return '-';
  try {
    const [y, m, d] = dateIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateIso;
  }
}

export default function PemesananAkunPage({
  initialCategory,
  initialServiceId,
  initialVariantId,
  defaultProfile,
  defaultVillage,
  admins,
  onBack,
  onBookingCreated,
  onViewOrderDetail,
  onNotifyToast,
}) {
  const categories = useMemo(
    () => CATEGORY_FILTERS.filter((c) => c !== 'Semua Layanan'),
    []
  );

  const initialService = useMemo(() => {
    if (initialServiceId) {
      return SERVICES.find((s) => s.id === initialServiceId) || SERVICES[0];
    }
    if (initialCategory && initialCategory !== 'Semua Layanan') {
      return (
        SERVICES.find((s) => s.category === initialCategory) || SERVICES[0]
      );
    }
    return SERVICES[0];
  }, [initialCategory, initialServiceId]);

  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(
    defaultProfile?.name && defaultProfile.name !== 'Warga Kecamatan Cikancung!'
      ? defaultProfile.name
      : ''
  );
  const [whatsapp, setWhatsapp] = useState(defaultProfile?.phone || '');
  const [village, setVillage] = useState(defaultVillage || VILLAGES[0]);
  const [address, setAddress] = useState(defaultProfile?.address || '');
  const [pickupLat, setPickupLat] = useState(null);
  const [pickupLng, setPickupLng] = useState(null);
  const [pickupAccuracy, setPickupAccuracy] = useState(null);
  const [locationUpdatedAt, setLocationUpdatedAt] = useState('');
  const [pickupMapUrl, setPickupMapUrl] = useState('');
  const [officialWaCfg, setOfficialWaCfg] = useState({
    officialAdminWa: '6285199324870',
    officialAdminName: 'Admin Resmi JASKAR',
    officialAdminWaValid: true,
    gpsMaxAccuracyMeters: 150,
  });
  const [waOpenFailed, setWaOpenFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getPublicConfig()
      .then((cfg) => {
        if (active && cfg) setOfficialWaCfg(cfg);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [destination, setDestination] = useState('');
  const [category, setCategory] = useState(
    initialService?.category || categories[0]
  );

  const packagesForCategory = useMemo(() => {
    const list = [];
    SERVICES.filter((s) => s.category === category).forEach((srv) => {
      srv.variants.forEach((v) => {
        list.push({
          id: v.id,
          label: `${srv.name} — ${v.name}`,
          serviceId: srv.id,
          serviceName: srv.name,
          variantName: v.name,
          eta: v.eta,
        });
      });
    });
    return list;
  }, [category]);

  const [selectedPackageId, setSelectedPackageId] = useState(() => {
    if (initialVariantId) return initialVariantId;
    return initialService?.variants?.[0]?.id || '';
  });

  const activePackage = useMemo(() => {
    return (
      packagesForCategory.find((p) => p.id === selectedPackageId) ||
      packagesForCategory[0] ||
      null
    );
  }, [packagesForCategory, selectedPackageId]);

  const todayISO = useMemo(() => getTodayDateISO(), []);
  const [serviceDate, setServiceDate] = useState(todayISO);
  const [serviceTime, setServiceTime] = useState(TIME_SLOTS[2]);
  const [customTime, setCustomTime] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [serviceDetails, setServiceDetails] = useState({});
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentProofPreview, setPaymentProofPreview] = useState('');
  const [paymentProofName, setPaymentProofName] = useState('');
  const [paidNominal, setPaidNominal] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [liveAdmins, setLiveAdmins] = useState(null);
  const adminList =
    liveAdmins && liveAdmins.length > 0
      ? liveAdmins
      : admins && admins.length > 0
      ? admins
      : ADMIN_CONTACTS;

  const activeDutyAdmin = useMemo(
    () => adminList.find((a) => a.isActiveDuty) || adminList[0],
    [adminList]
  );

  useEffect(() => {
    api
      .getAdmins()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setLiveAdmins(list);
      })
      .catch(() => {});
  }, []);

  const [touched, setTouched] = useState({});
  const [stepAttempted, setStepAttempted] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [copiedTicket, setCopiedTicket] = useState(false);

  const fileInputRef = useRef(null);
  const spokenTicketRef = useRef(null);

  useEffect(() => {
    return () => {
      stopVoiceNotification();
    };
  }, []);

  const effectiveTime =
    serviceTime === 'custom'
      ? customTime
        ? `${customTime} WIB`
        : ''
      : serviceTime;

  const destConfig = useMemo(
    () => getDestinationConfig(category, activePackage?.serviceId),
    [category, activePackage?.serviceId]
  );

  const errors = useMemo(() => {
    const errs = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = 'Masukkan nama lengkap Anda (minimal 2 huruf).';
    }
    const digits = whatsapp.replace(/\D/g, '');
    if (!digits || digits.length < 10 || digits.length > 15) {
      errs.whatsapp = 'Nomor WhatsApp harus 10–15 digit (misal 08xxxxxxxxxx).';
    }
    if (!isValidCoordinates(pickupLat, pickupLng)) {
      errs.address =
        'Ambil titik lokasi GPS Anda atau pilih titik lokasi di peta terlebih dahulu.';
    } else if (!address.trim() || address.trim().length < 4) {
      errs.address =
        'Gunakan tombol "Gunakan Lokasi Saya" atau pilih titik lokasi di peta.';
    }
    if (
      destConfig.required &&
      (!destination.trim() || destination.trim().length < 3)
    ) {
      errs.destination = 'Masukkan tujuan atau keterangan pengantaran singkat.';
    }
    if (!category) errs.category = 'Pilih kategori layanan.';
    if (!activePackage) errs.packageId = 'Pilih paket layanan.';
    if (!serviceDate) errs.serviceDate = 'Pilih tanggal layanan.';
    if (!effectiveTime) errs.serviceTime = 'Pilih waktu yang diinginkan.';
    if (!description.trim() || description.trim().length < 5) {
      errs.description = 'Jelaskan kebutuhan layanan Anda minimal 5 karakter.';
    }
    return errs;
  }, [
    fullName,
    whatsapp,
    pickupLat,
    pickupLng,
    address,
    destination,
    destConfig.required,
    category,
    activePackage,
    serviceDate,
    effectiveTime,
    description,
  ]);

  const step1Valid =
    !errors.fullName && !errors.whatsapp && !errors.address;
  const step2Valid =
    !errors.category &&
    !errors.packageId &&
    !errors.serviceDate &&
    !errors.serviceTime &&
    !errors.destination;
  const allValid = step1Valid && step2Valid && !errors.description;

  const showError = (field, stepNum) =>
    (touched[field] || stepAttempted[stepNum]) && errors[field];

  const handleCategoryChange = (newCat) => {
    setCategory(newCat);
    const firstSrv = SERVICES.find((s) => s.category === newCat);
    setSelectedPackageId(firstSrv?.variants?.[0]?.id || '');
  };

  const processFile = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImageFile(file);
    if (compressed) {
      setPhotoPreview(compressed);
      setPhotoName(file.name);
    }
  };

  const handlePhotoUpload = (e) => {
    processFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    processFile(e.dataTransfer.files?.[0]);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview('');
    setPhotoName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectedAdmin = activeDutyAdmin;

  const buildOfficialAdminWaMessage = (ord) => {
    const lat = ord?.latitude ?? ord?.pickupLat;
    const lng = ord?.longitude ?? ord?.pickupLng;
    const acc = ord?.accuracy;
    const addr = ord?.formattedAddress || ord?.address || '-';
    const mapsUrl =
      lat !== null && lat !== undefined && lng !== null && lng !== undefined
        ? `https://www.google.com/maps?q=${lat},${lng}`
        : ord?.pickupMapUrl || '-';
    const serviceLabel = ord?.serviceName
      ? `${ord.serviceName}${ord.packageLabel && ord.packageLabel !== ord.serviceName ? ` (${ord.packageLabel})` : ''}`
      : ord?.packageLabel || '-';
    const scheduleStr = [ord?.scheduleDate, ord?.scheduleTime].filter(Boolean).join(' • ');

    const lines = [
      'ASSALAMUALAIKUM, SALAM KESETIAKAWANAN SOSIAL!',
      '',
      'Karang Taruna Kecamatan Cikancung, Aktifkeun well! 🤝',
      '',
      'Halo Admin JASKAR!',
      '',
      'Saya ingin mengajukan permintaan layanan JASA KARTA.',
      '',
      'DATA PEMESAN',
      `Nomor Tiket: ${ord?.ticketCode || '-'}`,
      `Nama: ${ord?.customerName || '-'}`,
      `WhatsApp: ${ord?.customerWa || '-'}`,
      '',
      'TITIK LOKASI PEMESAN',
      `Alamat: ${addr}`,
      `Latitude: ${lat ?? '-'}`,
      `Longitude: ${lng ?? '-'}`,
      ...(acc !== null && acc !== undefined ? [`Akurasi GPS: ${Math.round(Number(acc))} meter`] : []),
      `Google Maps: ${mapsUrl}`,
      '',
      'DETAIL PESANAN',
      `Layanan: ${serviceLabel}`,
      `Kebutuhan: ${ord?.description || '-'}`,
      ...(ord?.destination ? [`Tujuan: ${ord.destination}`] : []),
      ...(scheduleStr ? [`Jadwal: ${scheduleStr}`] : []),
      ...(ord?.notes ? [`Catatan: ${ord.notes}`] : []),
      '',
      'Mohon bantuannya untuk melakukan pengecekan, konfirmasi ketersediaan layanan, dan informasi biaya pemesanan.',
      '',
      'Hatur nuhun!',
      '',
      'JASA KARTA (JASKAR)',
      'Dekat, Peduli, Siap Membantu.',
    ];
    return lines.join('\n');
  };

  const getValidOfficialWaTarget = (ord) => {
    const raw = String(officialWaCfg?.officialAdminWa || ord?.adminWa || '').replace(/\D/g, '');
    if (/^62[1-9][0-9]{7,13}$/.test(raw)) return raw;
    return '';
  };

  const buildDutyAdminWaUrl = (ord) => {
    const waTarget = getValidOfficialWaTarget(ord);
    if (!waTarget) return '';
    return `https://wa.me/${waTarget}?text=${encodeURIComponent(buildOfficialAdminWaMessage(ord))}`;
  };

  const handleCopyWaMessage = async (ord) => {
    const msg = buildOfficialAdminWaMessage(ord);
    try {
      await navigator.clipboard.writeText(msg);
      onNotifyToast?.('Pesan WhatsApp berhasil disalin!');
    } catch {
      onNotifyToast?.('Gagal menyalin otomatis. Silakan salin manual.');
    }
  };

  const handleNextStep = () => {
    if (step === 1) {
      setStepAttempted((s) => ({ ...s, 1: true }));
      if (!step1Valid) return;
      setStep(2);
    } else if (step === 2) {
      setStepAttempted((s) => ({ ...s, 2: true }));
      if (!step2Valid) return;
      setStep(3);
    }
  };

  const triggerSuccessVoice = () => {
    speakOrderSuccessVoice({
      onError: (msg) => {
        onNotifyToast?.(msg);
      },
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStepAttempted({ 1: true, 2: true, 3: true });
    setSubmitError('');
    if (!allValid || isSubmitting) return;

    // Unlock TTS inside synchronous user gesture for iOS/Android compatibility
    primeVoiceEngine();
    setIsSubmitting(true);
    try {
      let uploadedPhotoUrl = '';
      if (photoPreview) {
        const up = await api.uploadPhoto(photoName || 'lampiran.jpg', photoPreview);
        uploadedPhotoUrl = up.url;
      }

      let uploadedProofUrl = '';
      if (paymentMethod === 'QRIS' && paymentProofPreview) {
        const upProof = await api.uploadPhoto(
          paymentProofName || 'bukti-qris.jpg',
          paymentProofPreview
        );
        uploadedProofUrl = upProof.url;
      }

      const srvObj = SERVICES.find((s) => s.id === activePackage.serviceId);
      const basePrice = Number(srvObj?.basePrice || 0);

      const created = await api.createOrder({
        customerName: fullName.trim(),
        customerWa: whatsapp.trim(),
        serviceId: activePackage.serviceId,
        serviceName: activePackage.serviceName,
        category,
        packageId: activePackage.id,
        packageLabel: activePackage.variantName,
        village,
        address: address.trim(),
        pickupLat,
        pickupLng,
        pickupMapUrl,
        latitude: pickupLat,
        longitude: pickupLng,
        accuracy: pickupAccuracy,
        formattedAddress: address.trim(),
        locationUpdatedAt: locationUpdatedAt || new Date().toISOString(),
        destination: destConfig.required ? destination.trim() : '',
        scheduleDate: serviceDate,
        scheduleTime: effectiveTime,
        description: description.trim(),
        notes: notes.trim(),
        photoUrl: uploadedPhotoUrl,
        serviceDetails,
        paymentMethod,
        paymentProofUrl: uploadedProofUrl,
        paidNominal: Number(paidNominal || basePrice || 0),
        totalAmount: Number(paidNominal || basePrice || 0),
        preferredAdminId: selectedAdmin.id,
      });

      onBookingCreated(created);
      setConfirmedOrder(created);

      // Play Voice Notification strictly once per saved transaction (non-blocking)
      if (created?.ticketCode && spokenTicketRef.current !== created.ticketCode) {
        spokenTicketRef.current = created.ticketCode;
        triggerSuccessVoice();
      }

      // Auto-redirect to Official Admin WhatsApp with prefilled order details without blocking TTS
      setWaOpenFailed(false);
      const waUrl = buildDutyAdminWaUrl(created);
      if (waUrl) {
        window.setTimeout(() => {
          try {
            const opened = window.open(waUrl, '_blank', 'noopener,noreferrer');
            if (!opened) setWaOpenFailed(true);
          } catch {
            setWaOpenFailed(true);
          }
        }, 650);
      } else {
        setWaOpenFailed(true);
      }
    } catch (err) {
      setSubmitError(err.message || 'Gagal mengirim pemesanan. Coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyTicket = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTicket(true);
      onNotifyToast?.(`Nomor tiket ${code} disalin!`);
      window.setTimeout(() => setCopiedTicket(false), 2000);
    } catch {
      onNotifyToast?.(`Nomor tiket Anda: ${code}`);
    }
  };

  const handleResetNewBooking = () => {
    stopVoiceNotification();
    setStep(1);
    setDestination('');
    setDescription('');
    setNotes('');
    handleRemovePhoto();
    setTouched({});
    setStepAttempted({});
    setSubmitError('');
    setConfirmedOrder(null);
  };

  if (confirmedOrder) {
    return createPortal(
      <div
        className="popup-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi Pemesanan Berhasil"
      >
        <div className="popup-dialog">
          <button
            type="button"
            className="popup-close-x"
            onClick={handleResetNewBooking}
            aria-label="Tutup pop up"
          >
            <X size={16} />
          </button>

          <div className="popup-check-stage" aria-hidden="true">
            <span className="popup-pulse-ring" />
            <span className="popup-spark s1" />
            <span className="popup-spark s2" />
            <span className="popup-spark s3" />
            <span className="popup-spark s4" />
            <div className="popup-check-circle">
              <svg
                className="popup-check-svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
              >
                <path
                  d="M5 12.5L9.5 17L19 7.5"
                  stroke="#FFFFFF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 6,
              marginBottom: 6,
            }}
          >
            <span className="ticket-pill" style={{ marginBottom: 0 }}>
              <Ticket size={13} />
              <span>{confirmedOrder.ticketCode}</span>
            </span>
            <button
              type="button"
              className="copy-ticket-btn"
              onClick={() => handleCopyTicket(confirmedOrder.ticketCode)}
            >
              {copiedTicket ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedTicket ? 'Disalin' : 'Salin Tiket'}</span>
            </button>
          </div>

          <h2 className="booking-success-title">PESANAN BERHASIL!</h2>
          <p className="booking-success-desc">
            Terima kasih! Permintaan layanan <strong>{confirmedOrder.customerName}</strong> berhasil dikirim. Silakan menunggu konfirmasi admin JASKAR melalui WhatsApp.
          </p>
          <div style={{ marginTop: 6, marginBottom: 4 }}>
            {isSpeechSupported() ? (
              <button
                type="button"
                className="copy-ticket-btn"
                onClick={triggerSuccessVoice}
              >
                <Volume2 size={12} />
                <span>Putar Ulang Suara</span>
              </button>
            ) : (
              <span style={{ fontSize: 11.5, color: '#64748B' }}>
                Notifikasi suara tidak tersedia di browser ini.
              </span>
            )}
          </div>

          <div
            className="booking-summary-box"
            style={{ textAlign: 'left', marginTop: 10, marginBottom: 10 }}
          >
            <div className="summary-row">
              <span>Status</span>
              <strong style={{ color: '#1D4ED8' }}>
                {confirmedOrder.status}
              </strong>
            </div>
            <div className="summary-row">
              <span>Paket</span>
              <strong>{confirmedOrder.packageLabel}</strong>
            </div>
            <div className="summary-row">
              <span>Jadwal</span>
              <strong>
                {formatShortDate(confirmedOrder.scheduleDate)} •{' '}
                {confirmedOrder.scheduleTime}
              </strong>
            </div>
            <div className="summary-row">
              <span>Lokasi Jemput</span>
              <strong>
                {confirmedOrder.village} — {confirmedOrder.address}
              </strong>
            </div>
            {confirmedOrder.destination && (
              <div className="summary-row">
                <span>Tujuan Pengantaran</span>
                <strong>{confirmedOrder.destination}</strong>
              </div>
            )}
            <div className="summary-row">
              <span>Admin Penanggung Jawab</span>
              <strong>{confirmedOrder.adminName}</strong>
            </div>
          </div>

          <div className="popup-footer-btns">
            {buildDutyAdminWaUrl(confirmedOrder) ? (
              <a
                href={buildDutyAdminWaUrl(confirmedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="wa-submit-btn"
                style={{ padding: '10px 12px', fontSize: 12.5, textDecoration: 'none' }}
              >
                <MessageCircle size={15} />
                <span>
                  {waOpenFailed
                    ? 'Coba Buka WhatsApp Kembali'
                    : `Kirim ke WA Admin Resmi (${getValidOfficialWaTarget(confirmedOrder)})`}
                </span>
              </a>
            ) : (
              <div className="field-error" style={{ textAlign: 'center', marginBottom: 4 }}>
                Nomor WhatsApp Admin Resmi belum valid. Silakan salin pesan di bawah dan hubungi admin.
              </div>
            )}
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '9px 12px', fontSize: 12.5 }}
              onClick={() => handleCopyWaMessage(confirmedOrder)}
            >
              <Copy size={14} />
              <span>Salin Pesan WhatsApp</span>
            </button>
            <button
              type="button"
              className="primary-btn"
              style={{ padding: '10px 12px', fontSize: 12.5 }}
              onClick={() => onViewOrderDetail(confirmedOrder)}
            >
              Lihat Detail Pesanan
            </button>
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '9px 12px', fontSize: 12.5 }}
              onClick={handleResetNewBooking}
            >
              Buat Pemesanan Baru
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  return (
    <section className="booking-page" aria-label="Halaman Pemesanan Interaktif">
      {/* Header Bar */}
      <div className="booking-hero-bar">
        <button
          type="button"
          className="booking-back-btn"
          onClick={onBack}
          aria-label="Kembali"
        >
          <ArrowLeft size={18} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="booking-hero-eyebrow">SISTEM BOOKING JASA KARTA</div>
          <h1 className="booking-hero-title">Formulir Pemesanan Layanan</h1>
        </div>
        <div className="ticket-badge-box">
          <Ticket size={14} color="#FBBF24" />
          <span>Tiket Otomatis</span>
        </div>
      </div>

      {/* Progress Stepper */}
      <div className="booking-stepper" role="tablist" aria-label="Tahap Pemesanan">
        {[
          { num: 1, label: 'Identitas & Lokasi' },
          { num: 2, label: 'Layanan & Jadwal' },
          { num: 3, label: 'Keperluan & Kirim' },
        ].map((item) => {
          const active = step === item.num;
          const done = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              className={`stepper-item ${active ? 'active' : ''} ${
                done ? 'done' : ''
              }`}
              onClick={() => {
                if (item.num < step) setStep(item.num);
              }}
            >
              <span className="stepper-circle">
                {done ? <Check size={12} /> : item.num}
              </span>
              <span className="stepper-label">{item.label}</span>
            </button>
          );
        })}
      </div>

      <form className="booking-form-wrap" onSubmit={handleSubmit} noValidate>
        {/* STEP 1: IDENTITAS & LOKASI */}
        {step === 1 && (
          <div className="booking-card page-enter">
            <div className="booking-card-head">
              <User size={16} color="#0C2F75" />
              <span>1. Identitas & Lokasi Pemesan</span>
            </div>

            <div className="floating-field">
              <User size={15} className="floating-icon" color="#64748B" />
              <input
                id="bk-name"
                type="text"
                className={`form-control floating-input ${
                  showError('fullName', 1) ? 'is-invalid' : ''
                }`}
                placeholder="Masukkan nama lengkap Anda."
                value={fullName}
                onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
                onChange={(e) => setFullName(e.target.value)}
              />
              <label htmlFor="bk-name" className="floating-label">
                Nama Lengkap *
              </label>
              {showError('fullName', 1) && (
                <div className="field-error">{errors.fullName}</div>
              )}
            </div>

            <div className="floating-field">
              <Phone size={15} className="floating-icon" color="#64748B" />
              <input
                id="bk-wa"
                type="tel"
                inputMode="tel"
                className={`form-control floating-input ${
                  showError('whatsapp', 1) ? 'is-invalid' : ''
                }`}
                placeholder="08xxxxxxxxxx"
                value={whatsapp}
                onBlur={() => setTouched((t) => ({ ...t, whatsapp: true }))}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
              <label htmlFor="bk-wa" className="floating-label">
                Nomor WhatsApp *
              </label>
              {showError('whatsapp', 1) && (
                <div className="field-error">{errors.whatsapp}</div>
              )}
            </div>

            <RealtimeLocationPicker
              lat={pickupLat}
              lng={pickupLng}
              accuracy={pickupAccuracy}
              maxAccuracyMeters={officialWaCfg?.gpsMaxAccuracyMeters || 150}
              address={address}
              error={showError('address', 1) ? errors.address : ''}
              onLocationChange={({ lat, lng, accuracy, address: nextAddr, mapUrl, locationUpdatedAt: updAt }) => {
                setPickupLat(lat);
                setPickupLng(lng);
                setPickupAccuracy(accuracy ?? null);
                setLocationUpdatedAt(updAt || new Date().toISOString());
                setAddress(nextAddr);
                setPickupMapUrl(mapUrl || '');
                setTouched((t) => ({ ...t, address: true }));
              }}
            />

            <button
              type="button"
              className="primary-btn"
              onClick={handleNextStep}
            >
              <span>Lanjut ke Layanan & Jadwal</span>
              <ArrowRight size={16} />
            </button>
          </div>
        )}

        {/* STEP 2: LAYANAN & JADWAL */}
        {step === 2 && (
          <div className="booking-card page-enter">
            <div className="booking-card-head">
              <Sparkles size={16} color="#0B63F6" />
              <span>2. Pilihan Layanan & Waktu</span>
            </div>

            <div className="booking-two-col">
              <div className="form-group">
                <label className="form-label" htmlFor="bk-category">
                  Kategori Layanan *
                </label>
                <select
                  id="bk-category"
                  className="form-control"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="bk-package">
                  Pilihan Paket Layanan *
                </label>
                <select
                  id="bk-package"
                  className="form-control"
                  value={activePackage?.id || ''}
                  onChange={(e) => setSelectedPackageId(e.target.value)}
                >
                  {packagesForCategory.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="floating-field">
              <Calendar size={15} className="floating-icon" color="#0B63F6" />
              <input
                id="bk-date"
                type="date"
                min={todayISO}
                className={`form-control floating-input ${
                  showError('serviceDate', 2) ? 'is-invalid' : ''
                }`}
                placeholder="Pilih tanggal layanan."
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
              <label htmlFor="bk-date" className="floating-label">
                Tanggal Layanan *
              </label>
              {showError('serviceDate', 2) && (
                <div className="field-error">{errors.serviceDate}</div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Waktu Layanan (Pilih waktu yang diinginkan) *
              </label>
              <div className="time-chip-grid">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`time-chip ${
                      serviceTime === slot ? 'active' : ''
                    }`}
                    onClick={() => setServiceTime(slot)}
                  >
                    <Clock size={12} />
                    <span>{slot}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={`time-chip ${
                    serviceTime === 'custom' ? 'active' : ''
                  }`}
                  onClick={() => setServiceTime('custom')}
                >
                  <Clock size={12} />
                  <span>Jam Khusus</span>
                </button>
              </div>

              {serviceTime === 'custom' && (
                <input
                  type="time"
                  aria-label="Pilih waktu khusus"
                  className="form-control"
                  style={{ marginTop: 8 }}
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                />
              )}
              {showError('serviceTime', 2) && (
                <div className="field-error">{errors.serviceTime}</div>
              )}
            </div>

            {/* Dynamic Destination Field (Hidden for Pulsa & Digital) */}
            {destConfig.required && (
              <div className="form-group">
                <label className="form-label" htmlFor="bk-destination-dyn">
                  {destConfig.label}
                </label>
                <div className="floating-field" style={{ marginBottom: 4 }}>
                  <Navigation size={15} className="floating-icon" color="#0B63F6" />
                  <input
                    id="bk-destination-dyn"
                    type="text"
                    className={`form-control floating-input ${
                      showError('destination', 2) ? 'is-invalid' : ''
                    }`}
                    placeholder={destConfig.placeholder}
                    value={destination}
                    onBlur={() => setTouched((t) => ({ ...t, destination: true }))}
                    onChange={(e) => setDestination(e.target.value)}
                  />
                  <label htmlFor="bk-destination-dyn" className="floating-label">
                    {destConfig.label}
                  </label>
                </div>
                <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                  {destConfig.hint}
                </div>
                {showError('destination', 2) && (
                  <div className="field-error">{errors.destination}</div>
                )}
              </div>
            )}

            {/* Dynamic Category-Specific Fields */}
            {category === 'Kebersihan' && (
              <div className="booking-dynamic-box">
                <div className="booking-card-head" style={{ marginBottom: 8 }}>
                  <Sparkles size={15} color="#059669" />
                  <span>Detail Layanan JASA KEBERSIHAN</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Jenis Kebersihan</label>
                    <select
                      className="form-control"
                      value={serviceDetails.cleaningType || CLEANING_TYPES[0]}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, cleaningType: e.target.value }))
                      }
                    >
                      {CLEANING_TYPES.map((ct) => (
                        <option key={ct} value={ct}>
                          {ct}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Paket Kebersihan</label>
                    <select
                      className="form-control"
                      value={serviceDetails.cleaningPackage || CLEANING_PACKAGES[0].id}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, cleaningPackage: e.target.value }))
                      }
                    >
                      {CLEANING_PACKAGES.map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.label} — {cp.desc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Luas / Ukuran Lokasi</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Contoh: 4x5 m / 2 kamar"
                      value={serviceDetails.areaSize || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, areaSize: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Jadwal Rutin</label>
                    <select
                      className="form-control"
                      value={serviceDetails.frequency || 'Sekali Layanan'}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, frequency: e.target.value }))
                      }
                    >
                      <option value="Sekali Layanan">Sekali Layanan</option>
                      <option value="Harian">Rutin Harian</option>
                      <option value="Mingguan">Rutin Mingguan</option>
                      <option value="Bulanan">Rutin Bulanan</option>
                    </select>
                  </div>
                </div>
                <div style={{ fontSize: 11.5, color: '#047857', fontWeight: 600 }}>
                  Estimasi biaya kebersihan ditentukan admin berdasarkan luas dan kondisi lokasi.
                </div>
              </div>
            )}

            {category === 'Transportasi' && (
              <div className="booking-dynamic-box">
                <div className="booking-card-head" style={{ marginBottom: 8 }}>
                  <Sparkles size={15} color="#6D28D9" />
                  <span>Detail Transportasi</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Jenis Perjalanan</label>
                    <select
                      className="form-control"
                      value={serviceDetails.tripType || 'Sekali Jalan'}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, tripType: e.target.value }))
                      }
                    >
                      <option value="Sekali Jalan">Sekali Jalan</option>
                      <option value="Pulang-Pergi">Pulang-Pergi (PP)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nama Siswa / Penumpang</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Opsional (wajib untuk Antar Sekolah)"
                      value={serviceDetails.passengerName || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, passengerName: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {category === 'Belanja & Kuliner' && (
              <div className="booking-dynamic-box">
                <div className="booking-card-head" style={{ marginBottom: 8 }}>
                  <Sparkles size={15} color="#0284C7" />
                  <span>Detail Belanja / Kuliner</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Perkiraan Anggaran Belanja</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Contoh: Rp 100.000"
                      value={serviceDetails.budget || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, budget: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Alternatif Jika Barang Kosong</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Contoh: Hubungi via WA terlebih dahulu"
                      value={serviceDetails.alternative || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, alternative: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {category === 'Pengiriman' && (
              <div className="booking-dynamic-box">
                <div className="booking-card-head" style={{ marginBottom: 8 }}>
                  <Sparkles size={15} color="#E11D48" />
                  <span>Detail Penerima Paket</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Nama Penerima</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Nama penerima paket/dokumen"
                      value={serviceDetails.recipientName || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, recipientName: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nomor HP Penerima</label>
                    <input
                      type="tel"
                      className="form-control"
                      placeholder="08xxxxxxxxxx"
                      value={serviceDetails.recipientPhone || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, recipientPhone: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {category === 'Kesehatan' && (
              <div className="booking-dynamic-box">
                <div className="booking-card-head" style={{ marginBottom: 8 }}>
                  <Sparkles size={15} color="#EA580C" />
                  <span>Detail Layanan Kesehatan</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Nama Pasien / Pelanggan</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Nama pasien"
                      value={serviceDetails.patientName || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, patientName: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nama Apotek / Klinik / Puskesmas</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Contoh: Puskesmas Cikancung"
                      value={serviceDetails.facilityName || ''}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, facilityName: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div style={{ fontSize: 11, color: '#9A3412', fontWeight: 600 }}>
                  Catatan: Layanan pendampingan bukan pengganti ambulans/tenaga medis darurat.
                </div>
              </div>
            )}

            {category === 'Jasa Angkut' && (
              <div className="booking-dynamic-box">
                <div className="booking-card-head" style={{ marginBottom: 8 }}>
                  <Sparkles size={15} color="#0284C7" />
                  <span>Detail Jasa Angkut & Pindahan</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Jumlah Tenaga Angkut</label>
                    <select
                      className="form-control"
                      value={serviceDetails.crewCount || '2 Orang'}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, crewCount: e.target.value }))
                      }
                    >
                      <option value="1 Orang">1 Orang</option>
                      <option value="2 Orang">2 Orang</option>
                      <option value="3+ Orang">3+ Orang (Tim Besar)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kebutuhan Kendaraan</label>
                    <select
                      className="form-control"
                      value={serviceDetails.vehicleNeed || 'Tanpa Armada (Tenaga Saja)'}
                      onChange={(e) =>
                        setServiceDetails((d) => ({ ...d, vehicleNeed: e.target.value }))
                      }
                    >
                      <option value="Tanpa Armada (Tenaga Saja)">Tanpa Armada (Tenaga Saja)</option>
                      <option value="Perlu Armada Pikap">Perlu Armada Pikap</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="secondary-btn"
                style={{ width: '36%' }}
                onClick={() => setStep(1)}
              >
                Kembali
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={handleNextStep}
              >
                <span>Lanjut ke Konfirmasi</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: KEPERLUAN, UPLOAD DRAG-DROP & KONFIRMASI */}
        {step === 3 && (
          <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="booking-card">
              <div className="booking-card-head">
                <FileText size={16} color="#059669" />
                <span>3. Keperluan & Lampiran Foto</span>
              </div>

              <div className="floating-field">
                <textarea
                  id="bk-desc"
                  rows={3}
                  className={`form-control floating-input no-icon ${
                    showError('description', 3) ? 'is-invalid' : ''
                  }`}
                  placeholder="Jelaskan kebutuhan layanan Anda."
                  value={description}
                  onBlur={() => setTouched((t) => ({ ...t, description: true }))}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <label htmlFor="bk-desc" className="floating-label no-icon">
                  Keperluan / Deskripsi Permintaan *
                </label>
                {showError('description', 3) && (
                  <div className="field-error">{errors.description}</div>
                )}
              </div>

              <div className="floating-field">
                <input
                  id="bk-notes"
                  type="text"
                  className="form-control floating-input no-icon"
                  placeholder="Catatan tambahan (opsional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <label htmlFor="bk-notes" className="floating-label no-icon">
                  Catatan Tambahan (Opsional)
                </label>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">
                  Upload Foto Pendukung (Drag & Drop atau Klik)
                </label>
                {!photoPreview ? (
                  <button
                    type="button"
                    className={`upload-dropzone ${isDragging ? 'dragging' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                  >
                    <ImagePlus size={22} color="#0B63F6" />
                    <span className="upload-title">
                      Seret foto ke sini atau klik untuk unggah
                    </span>
                    <span className="upload-sub">JPG, PNG, WebP (Maks 5 MB)</span>
                  </button>
                ) : (
                  <div className="upload-preview-card">
                    <img
                      src={photoPreview}
                      alt="Preview lampiran pemesanan"
                      className="upload-preview-img"
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="upload-filename">{photoName}</div>
                      <div className="upload-sub">Siap diunggah ke server</div>
                    </div>
                    <button
                      type="button"
                      className="upload-remove-btn"
                      onClick={handleRemovePhoto}
                      aria-label="Hapus foto"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  style={{ display: 'none' }}
                />
              </div>
            </div>

            {/* Ringkasan & Pilih Admin */}
            <div className="booking-card booking-summary-card">
              <div className="booking-card-head">
                <Receipt size={16} color="#0C2F75" />
                <span>Ringkasan Pemesanan</span>
              </div>

              <div className="booking-summary-box">
                <div className="summary-row">
                  <span>Nama Pelanggan</span>
                  <strong>{fullName.trim()}</strong>
                </div>
                <div className="summary-row">
                  <span>Nomor WhatsApp</span>
                  <strong>{whatsapp.trim()}</strong>
                </div>
                <div className="summary-row">
                  <span>Paket Layanan</span>
                  <strong>{activePackage?.variantName || '-'}</strong>
                </div>
                <div className="summary-row">
                  <span>Tanggal & Waktu</span>
                  <strong>
                    {formatReadableDate(serviceDate)}, {effectiveTime}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Lokasi Jemput</span>
                  <strong>
                    {village} — {address.trim()}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Tujuan Pengantaran</span>
                  <strong>{destination.trim()}</strong>
                </div>
                <div className="summary-row">
                  <span>Metode Pembayaran</span>
                  <strong>{paymentMethod}</strong>
                </div>
              </div>

              <PaymentCheckoutSection
                paymentMethod={paymentMethod}
                onChangeMethod={setPaymentMethod}
                proofPreview={paymentProofPreview}
                proofName={paymentProofName}
                onProofChange={(url, name) => {
                  setPaymentProofPreview(url);
                  setPaymentProofName(name);
                }}
                paidNominal={paidNominal}
                onNominalChange={setPaidNominal}
                servicePrice={
                  SERVICES.find((s) => s.id === activePackage?.serviceId)?.basePrice || 0
                }
              />

              <div className="form-group">
                <label className="form-label">
                  Admin Penanggung Jawab Hari Ini
                </label>
                <div className="admin-select-card active" style={{ cursor: 'default' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShieldCheck size={16} color="#0B63F6" />
                    <div style={{ flex: 1 }}>
                      <div className="admin-select-name">{selectedAdmin.name}</div>
                      <div className="admin-select-phone">
                        WA: {selectedAdmin.phoneDisplay} • Siap Menerima Pesanan
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {submitError && (
                <div className="form-alert-banner">{submitError}</div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ width: '32%' }}
                  onClick={() => setStep(2)}
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  className="wa-submit-btn"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={17} className="spin-icon" />
                      <span>Menyimpan ke Database...</span>
                    </>
                  ) : (
                    <span>KONFIRMASI PEMESANAN</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
