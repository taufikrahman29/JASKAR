import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Bike,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  DatabaseBackup,
  Download,
  Eye,
  EyeOff,
  Home,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import KarangTarunaLogo from './KarangTarunaLogo';
import AdminDriversSection, { AdminOrderDriverAssignPanel } from './AdminDriversSection';
import {
  ORDER_STATUS_FLOW,
  SERVICES,
  TRACKING_STAGES,
  VILLAGES,
} from '../data/mockData';

function toInternationalWa(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return `62${digits}`;
}

const MEMBER_STATUS_META = {
  siap: { label: '🟢 Siap Bertugas', short: 'Siap', cls: 'avail-siap' },
  bertugas: { label: '🟡 Sedang Bertugas', short: 'Bertugas', cls: 'avail-bertugas' },
  tidak_tersedia: { label: '🔴 Tidak Tersedia', short: 'Off', cls: 'avail-off' },
};

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard', shortLabel: 'Ringkasan', icon: BarChart3 },
  { id: 'orders', label: 'Pesanan', shortLabel: 'Pesanan', icon: ClipboardList },
  { id: 'tracking', label: 'Tracking Pesanan', shortLabel: 'Tracking', icon: Navigation },
  { id: 'custom', label: 'Jasa Lainnya', shortLabel: 'Lainnya', icon: Sparkles },
  { id: 'payments', label: 'Pembayaran & Keuangan', shortLabel: 'Bayar', icon: QrCode },
  { id: 'pulsa', label: 'JASKAR PULSA', shortLabel: 'Pulsa', icon: Smartphone },
  { id: 'drivers', label: 'Manajemen Driver', shortLabel: 'Driver', icon: Bike },
  { id: 'members', label: 'Anggota', shortLabel: 'Anggota', icon: Users },
  { id: 'reviews', label: 'Rating & Ulasan', shortLabel: 'Ulasan', icon: Star },
  { id: 'bot', label: 'Bot Asisten', shortLabel: 'Bot', icon: Bot },
  { id: 'logs', label: 'Aktivitas & Backup', shortLabel: 'Log', icon: Activity },
];

const RATING_LABELS = {
  1: 'Sangat Kurang',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Puas',
  5: 'Sangat Puas',
};

function getStatusClass(status) {
  return `status-pill status-${String(status || '')
    .toLowerCase()
    .replace(/\s+/g, '-')}`;
}

function getOrderStageIndex(ord) {
  if (!ord) return 0;
  if (ord.status === 'Dibatalkan') return -1;
  if (ord.review) return TRACKING_STAGES.length - 1;
  const idx = TRACKING_STAGES.indexOf(ord.status);
  if (idx >= 0) return idx;
  if (ord.status === 'Menunggu Admin') return 1;
  return 0;
}

function formatDateTimeId(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export default function AdminPanel({
  currentUser,
  onBackToSite,
  onLogout,
  onDataChanged,
  onToast,
}) {
  const [nav, setNav] = useState('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  // Order filters & detail drawer
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [ticketSearch, setTicketSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedMemberMap, setSelectedMemberMap] = useState({});
  const [internalDrafts, setInternalDrafts] = useState({});
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [drawerMemberQuery, setDrawerMemberQuery] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState(null);

  // Member search & add form
  const [memberSearch, setMemberSearch] = useState('');
  const [memberStatusFilter, setMemberStatusFilter] = useState('Semua');
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMember, setNewMember] = useState({
    displayName: '',
    phone: '',
    unit: 'Karang Taruna Cikancung',
    specialty: SERVICES[0].name,
    village: VILLAGES[0],
    avatarUrl: '',
  });
  const memberFileRef = useRef(null);

  // Review filters & replies
  const [revRatingFilter, setRevRatingFilter] = useState('Semua');
  const [revMemberFilter, setRevMemberFilter] = useState('Semua');
  const [revPackageFilter, setRevPackageFilter] = useState('Semua');
  const [revTicketSearch, setRevTicketSearch] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});

  // Per-service satisfaction management (all 9 services)
  const [serviceFilterId, setServiceFilterId] = useState('Semua');
  const [showServiceRatingForm, setShowServiceRatingForm] = useState(false);
  const [editingServiceRatingId, setEditingServiceRatingId] = useState(null);
  const [serviceRatingForm, setServiceRatingForm] = useState({
    serviceId: SERVICES[0].id,
    customerName: '',
    rating: 5,
    comment: '',
    status: 'approved',
  });

  // Admin Bot Assistant & Customer Bot Config
  const [botDrawerOpen, setBotDrawerOpen] = useState(false);
  const [botInput, setBotInput] = useState('');
  const [botSending, setBotSending] = useState(false);
  const [botMessages, setBotMessages] = useState([
    {
      id: 'bot-init',
      from: 'bot',
      text: 'Halo Admin! Saya Bot Asisten JASA KARTA. Tanyakan ringkasan pesanan, anggota yang siap bertugas, analisis kepuasan 1–5★ semua 9 layanan, atau cek nomor tiket.',
      actions: [
        { label: 'Ringkasan Hari Ini', type: 'prompt', prompt: 'Ringkasan pesanan hari ini' },
        { label: 'Analisis Rating 9 Layanan', type: 'prompt', prompt: 'Analisis rating kepuasan semua layanan' },
      ],
    },
  ]);
  const [botConfigDraft, setBotConfigDraft] = useState({
    autoReplyEnabled: true,
    botName: 'Bot Asisten JASA KARTA',
    welcomeMessage: '',
    customFaqs: [],
  });
  const [newFaqKeyword, setNewFaqKeyword] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [trackingSearch, setTrackingSearch] = useState('');
  const [waConfigDraft, setWaConfigDraft] = useState({
    officialAdminWa: '6285199324870',
    officialAdminName: 'Admin Resmi JASKAR',
    gpsMaxAccuracyMeters: 150,
    activeDutyAdminId: 'adm-official',
    adminDutySchedule: 'Setiap Hari 07.00 - 20.00 WIB',
  });
  const botScrollRef = useRef(null);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getAdminDashboard({
        status: statusFilter,
        ticket: ticketSearch,
        date: dateFilter,
        reviewRating: revRatingFilter,
        reviewMember: revMemberFilter,
        reviewPackage: revPackageFilter,
        reviewTicket: revTicketSearch,
      });
      setDashboard(data);
      if (data?.botConfig) {
        setBotConfigDraft(data.botConfig);
      }
      api
        .getPublicConfig()
        .then((cfg) => {
          if (cfg) {
            setWaConfigDraft({
              officialAdminWa: cfg.officialAdminWa || '6285199324870',
              officialAdminName: cfg.officialAdminName || 'Admin Resmi JASKAR',
              gpsMaxAccuracyMeters: Number(cfg.gpsMaxAccuracyMeters || 150),
              activeDutyAdminId: cfg.activeDutyAdminId || 'adm-official',
              adminDutySchedule: cfg.adminDutySchedule || 'Setiap Hari 07.00 - 20.00 WIB',
            });
          }
        })
        .catch(() => {});
    } catch (err) {
      onToastRef.current?.(err.message || 'Gagal memuat dashboard admin.');
    } finally {
      setIsLoading(false);
    }
  }, [
    statusFilter,
    ticketSearch,
    dateFilter,
    revRatingFilter,
    revMemberFilter,
    revPackageFilter,
    revTicketSearch,
  ]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Close overlays with Escape key & manage body scroll lock
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (previewPhoto) {
        setPreviewPhoto(null);
      } else if (activeOrderId !== null) {
        setActiveOrderId(null);
      } else if (mobileDrawerOpen) {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawerOpen, activeOrderId, previewPhoto]);

  useEffect(() => {
    const locked = mobileDrawerOpen || activeOrderId !== null || Boolean(previewPhoto);
    const prev = document.body.style.overflow;
    if (locked) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileDrawerOpen, activeOrderId, previewPhoto]);

  const members = dashboard?.members || [];
  const orders = dashboard?.orders || [];
  const reviews = dashboard?.reviews || [];
  const dutyAdmins = dashboard?.dutyAdmins || [];
  const activeDutyAdminId = dashboard?.activeDutyAdminId || 'adm-ridwan';
  const serviceSatisfaction = useMemo(
    () =>
      dashboard?.serviceSatisfaction ||
      SERVICES.map((s) => ({
        serviceId: s.id,
        serviceName: s.name,
        category: s.category,
        accentColor: s.accentColor,
        totalCount: 0,
        hiddenCount: 0,
        avgRating: 0,
        ratingCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      })),
    [dashboard?.serviceSatisfaction]
  );
  const serviceRatings = useMemo(
    () => dashboard?.serviceRatings || [],
    [dashboard?.serviceRatings]
  );
  const filteredServiceRatings = useMemo(() => {
    if (serviceFilterId === 'Semua') return serviceRatings;
    return serviceRatings.filter((sr) => sr.service_id === serviceFilterId);
  }, [serviceRatings, serviceFilterId]);

  const stats = dashboard?.stats || {
    total: 0,
    waitingConfirmation: 0,
    searchingMember: 0,
    assigned: 0,
    inProgress: 0,
    completed: 0,
    cancelled: 0,
    membersAvailable: 0,
    membersOnDuty: 0,
    totalReviews: 0,
    avgRating: 0,
    ratingCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };

  // Custom requests & Payment management state
  const [customDrafts, setCustomDrafts] = useState({});
  const [payMethodFilter, setPayMethodFilter] = useState('Semua');
  const [payDateFilter, setPayDateFilter] = useState('');
  const [payConfigDraft, setPayConfigDraft] = useState({
    merchantName: 'JASA KARTA CIKANCUNG',
    qrisImageUrl: '',
    qrisEnabled: true,
    cashEnabled: true,
  });
  const qrisFileRef = useRef(null);

  const customRequests = dashboard?.customRequests || [];
  const paymentsList = dashboard?.payments || [];
  const financeSummary = dashboard?.financeSummary || {
    totalTransactions: 0,
    qrisTotal: 0,
    cashTotal: 0,
    totalRevenue: 0,
    unverifiedCount: 0,
    rejectedCount: 0,
  };

  useEffect(() => {
    if (dashboard?.paymentConfig) {
      setPayConfigDraft(dashboard.paymentConfig);
    }
  }, [dashboard?.paymentConfig]);

  const filteredPayments = useMemo(() => {
    return paymentsList.filter((p) => {
      const mOk = payMethodFilter === 'Semua' || p.method === payMethodFilter;
      const dOk = !payDateFilter || String(p.created_at || '').startsWith(payDateFilter);
      return mOk && dOk;
    });
  }, [paymentsList, payMethodFilter, payDateFilter]);

  const handleCustomAction = async (reqId, payload) => {
    setBusyId(`cus-${reqId}`);
    try {
      await api.adminUpdateCustomRequest(reqId, payload);
      onToast?.('Status permintaan Jasa Lainnya diperbarui.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleQrisUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const up = await api.uploadPhoto(file.name, String(reader.result || ''));
        setPayConfigDraft((c) => ({ ...c, qrisImageUrl: up.url }));
        onToast?.('Gambar QRIS resmi siap disimpan.');
      } catch (err) {
        onToast?.(err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSavePaymentConfig = async (e) => {
    e.preventDefault();
    setBusyId('pay-cfg');
    try {
      await api.updatePaymentConfig(payConfigDraft);
      onToast?.('Pengaturan pembayaran QRIS & CASH tersimpan.');
      await fetchDashboard();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleVerifyPayment = async (payId, action, adminNote = '') => {
    setBusyId(`pay-${payId}`);
    try {
      await api.adminVerifyPayment(payId, { action, adminNote });
      onToast?.(
        action === 'approve'
          ? 'Pembayaran diverifikasi & disetujui (Lunas).'
          : 'Status pembayaran diperbarui.'
      );
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleExportFinanceCsv = () => {
    const headers = [
      'ID Transaksi',
      'Kode Pesanan',
      'Layanan',
      'Customer',
      'WhatsApp',
      'Metode',
      'Total (Rp)',
      'Status',
      'Tanggal',
    ];
    const rows = filteredPayments.map((p) => [
      p.tx_code,
      p.ref_code,
      p.service_name,
      p.customer_name,
      p.customer_wa,
      p.method,
      p.total_amount,
      p.status,
      p.created_at,
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan-Keuangan-JASKAR-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === activeOrderId) || null,
    [orders, activeOrderId]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) => {
      const matchStatus =
        memberStatusFilter === 'Semua' || m.status_avail === memberStatusFilter;
      const matchQuery =
        !q ||
        m.display_name.toLowerCase().includes(q) ||
        m.specialty.toLowerCase().includes(q) ||
        m.village.toLowerCase().includes(q) ||
        String(m.phone || '').includes(q);
      return matchStatus && matchQuery;
    });
  }, [members, memberSearch, memberStatusFilter]);

  const readyMembers = useMemo(
    () => members.filter((m) => m.status_avail === 'siap'),
    [members]
  );

  const drawerFilteredReadyMembers = useMemo(() => {
    const q = drawerMemberQuery.trim().toLowerCase();
    if (!q) return readyMembers;
    return readyMembers.filter(
      (m) =>
        m.display_name.toLowerCase().includes(q) ||
        m.specialty.toLowerCase().includes(q) ||
        m.village.toLowerCase().includes(q)
    );
  }, [readyMembers, drawerMemberQuery]);

  const uniquePackages = useMemo(() => {
    const set = new Set(reviews.map((r) => r.package_label).filter(Boolean));
    return ['Semua', ...Array.from(set)];
  }, [reviews]);

  const hasOrderFilter =
    statusFilter !== 'Semua' || Boolean(ticketSearch.trim()) || Boolean(dateFilter);

  const hasReviewFilter =
    revRatingFilter !== 'Semua' ||
    revMemberFilter !== 'Semua' ||
    revPackageFilter !== 'Semua' ||
    Boolean(revTicketSearch.trim());

  const handleSelectNav = (nextNav) => {
    setNav(nextNav);
    setMobileDrawerOpen(false);
  };

  const handleResetOrderFilters = () => {
    setStatusFilter('Semua');
    setTicketSearch('');
    setDateFilter('');
  };

  const handleResetReviewFilters = () => {
    setRevRatingFilter('Semua');
    setRevMemberFilter('Semua');
    setRevPackageFilter('Semua');
    setRevTicketSearch('');
  };

  const handleStatusChange = async (orderId, nextStatus) => {
    setBusyId(`st-${orderId}`);
    try {
      await api.updateOrderStatus(orderId, { status: nextStatus });
      onToast?.(`Status diperbarui ke ${nextStatus}`);
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleRequestMembers = async (orderId) => {
    setBusyId(`req-${orderId}`);
    try {
      await api.requestMembers(orderId, []);
      onToast?.('Status diperbarui ke Mencari Anggota & anggota siap dihubungi.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleAssignMember = async (orderId, explicitMemberId) => {
    const memberId =
      explicitMemberId || selectedMemberMap[orderId] || readyMembers[0]?.id;
    if (!memberId) {
      onToast?.('Tidak ada anggota berstatus Siap Bertugas.');
      return;
    }
    setBusyId(`asg-${orderId}`);
    try {
      await api.assignMember(orderId, memberId);
      onToast?.('Anggota berhasil ditugaskan & pelanggan mendapat notifikasi.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleSaveInternalNote = async (orderId) => {
    setBusyId(`note-${orderId}`);
    try {
      await api.updateOrderStatus(orderId, {
        internalNotes: internalDrafts[orderId] ?? '',
      });
      onToast?.('Catatan internal disimpan.');
      await fetchDashboard();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleMemberStatusChange = async (memberId, statusAvail) => {
    try {
      await api.updateMemberStatus(memberId, statusAvail);
      onToast?.('Status anggota diperbarui.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleMemberPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const up = await api.uploadPhoto(file.name, String(reader.result || ''));
        setNewMember((m) => ({ ...m, avatarUrl: up.url }));
      } catch (err) {
        onToast?.(err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    try {
      await api.createMember(newMember);
      onToast?.(`Anggota ${newMember.displayName} ditambahkan!`);
      setShowAddMember(false);
      setNewMember({
        displayName: '',
        phone: '',
        unit: 'Karang Taruna Cikancung',
        specialty: SERVICES[0].name,
        village: VILLAGES[0],
        avatarUrl: '',
      });
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleModerateReview = async (reviewId, payload) => {
    try {
      await api.moderateReview(reviewId, payload);
      onToast?.('Pembaruan moderasi ulasan tersimpan.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const openAddRatingForService = (serviceId = SERVICES[0].id) => {
    setEditingServiceRatingId(null);
    setServiceRatingForm({
      serviceId,
      customerName: '',
      rating: 5,
      comment: '',
      status: 'approved',
    });
    setShowServiceRatingForm(true);
    setNav('reviews');
  };

  const handleEditServiceRating = (item) => {
    setEditingServiceRatingId(item.id);
    setServiceRatingForm({
      serviceId: item.service_id,
      customerName: item.customer_name,
      rating: item.rating,
      comment: item.comment || '',
      status: item.status || 'approved',
    });
    setShowServiceRatingForm(true);
  };

  const handleSubmitServiceRating = async (e) => {
    e.preventDefault();
    if (!serviceRatingForm.customerName.trim()) {
      onToast?.('Nama pelanggan wajib diisi.');
      return;
    }
    setBusyId('srv-rating-save');
    try {
      if (editingServiceRatingId) {
        await api.updateServiceRating(editingServiceRatingId, serviceRatingForm);
        onToast?.('Data kepuasan layanan berhasil diperbarui.');
      } else {
        await api.addServiceRating(serviceRatingForm);
        onToast?.('Rating kepuasan layanan (1–5★) berhasil ditambahkan.');
      }
      setShowServiceRatingForm(false);
      setEditingServiceRatingId(null);
      setServiceRatingForm({
        serviceId: serviceRatingForm.serviceId,
        customerName: '',
        rating: 5,
        comment: '',
        status: 'approved',
      });
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleToggleServiceRatingStatus = async (item) => {
    try {
      await api.updateServiceRating(item.id, {
        status: item.status === 'approved' ? 'hidden' : 'approved',
      });
      onToast?.('Visibilitas rating layanan diperbarui.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleDeleteServiceRating = async (id) => {
    try {
      await api.deleteServiceRating(id);
      onToast?.('Data rating layanan dihapus.');
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleAskBot = async (textOverride) => {
    const query = String(textOverride !== undefined ? textOverride : botInput).trim();
    if (!query || botSending) return;
    setBotMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, from: 'me', text: query },
    ]);
    if (textOverride === undefined) setBotInput('');
    setBotSending(true);
    try {
      const res = await api.askAdminBot(query);
      setBotMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          from: 'bot',
          text: res.reply,
          actions: res.actions || [],
          copyText: res.copyText || '',
        },
      ]);
      window.setTimeout(() => {
        botScrollRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } catch (err) {
      onToast?.(err.message || 'Bot gagal merespons.');
    } finally {
      setBotSending(false);
    }
  };

  const handleBotAction = (act) => {
    if (!act) return;
    if (act.type === 'prompt') {
      handleAskBot(act.prompt);
    } else if (act.type === 'nav') {
      setNav(act.target);
      setBotDrawerOpen(false);
    } else if (act.type === 'open_order') {
      setActiveOrderId(act.orderId);
      setBotDrawerOpen(false);
    } else if (act.type === 'open_add_rating') {
      openAddRatingForService(SERVICES[0].id);
      setBotDrawerOpen(false);
    }
  };

  const handleCopyBotText = async (txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      onToast?.('Teks dari Bot berhasil disalin!');
    } catch {
      onToast?.('Gagal menyalin teks.');
    }
  };

  const handleSaveBotConfig = async (e) => {
    if (e) e.preventDefault();
    setBusyId('bot-cfg');
    try {
      const res = await api.updateBotConfig(botConfigDraft);
      if (res?.botConfig) setBotConfigDraft(res.botConfig);
      onToast?.('Pengaturan Bot JASA KARTA tersimpan.');
      await fetchDashboard();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleAddBotFaq = async () => {
    if (!newFaqKeyword.trim() || !newFaqAnswer.trim()) {
      onToast?.('Kata kunci dan jawaban bot wajib diisi.');
      return;
    }
    const nextFaqs = [
      ...(botConfigDraft.customFaqs || []),
      {
        id: `bot-faq-${Date.now()}`,
        keyword: newFaqKeyword.trim(),
        answer: newFaqAnswer.trim(),
      },
    ];
    setNewFaqKeyword('');
    setNewFaqAnswer('');
    try {
      const res = await api.updateBotConfig({ ...botConfigDraft, customFaqs: nextFaqs });
      if (res?.botConfig) setBotConfigDraft(res.botConfig);
      onToast?.('Aturan FAQ Bot ditambahkan.');
      await fetchDashboard();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleDeleteBotFaq = async (faqId) => {
    const nextFaqs = (botConfigDraft.customFaqs || []).filter((f) => f.id !== faqId);
    try {
      const res = await api.updateBotConfig({ ...botConfigDraft, customFaqs: nextFaqs });
      if (res?.botConfig) setBotConfigDraft(res.botConfig);
      onToast?.('Aturan FAQ Bot dihapus.');
      await fetchDashboard();
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const ppobTransactions = dashboard?.ppobTransactions || [];
  const ppobSummary = dashboard?.ppobSummary || {
    totalTx: 0,
    pendingCount: 0,
    totalOmzet: 0,
    totalMargin: 0,
  };

  const handleUpdatePpobStatus = async (txId, status) => {
    setBusyId(`ppob-${txId}`);
    try {
      await api.updateAdminPpob(txId, { status });
      onToast?.(`Status transaksi JASKAR PULSA diperbarui ke ${status}.`);
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleBackup = async () => {
    try {
      const res = await api.createBackup();
      onToast?.(`Backup database dibuat: ${res.backupFile}`);
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const handleChangeDutyAdmin = async (adminId, adminName) => {
    setBusyId(`duty-${adminId}`);
    try {
      await api.setDutyAdmin(adminId);
      onToast?.(
        `Admin Penanggung Jawab harian diatur ke ${adminName}. Pesanan baru otomatis masuk ke ${adminName}.`
      );
      await fetchDashboard();
      onDataChanged?.();
    } catch (err) {
      onToast?.(err.message);
    } finally {
      setBusyId('');
    }
  };

  const buildCustomerWaUrl = (ord) => {
    const waDigits = toInternationalWa(ord.customerWa);
    const lines = [
      'INFO PENUGASAN PETUGAS — JASA KARTA',
      `Nomor Tiket: ${ord.ticketCode}`,
      '',
      `Halo ${ord.customerName}, pesanan *${ord.packageLabel}* Anda telah ditangani:`,
      ord.assignedMemberName
        ? `Petugas: *${ord.assignedMemberName}* (${ord.assignedMemberUnit}, WA: ${ord.assignedMemberPhone})`
        : `Status Saat Ini: *${ord.status}*`,
      `Jadwal: ${ord.scheduleDate}, ${ord.scheduleTime}`,
      '',
      'Terima kasih telah menggunakan JASA KARTA Kecamatan Cikancung.',
    ].join('\n');
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(lines)}`;
  };

  const buildMemberWaUrl = (ord) => {
    if (!ord?.assignedMemberPhone) return '';
    return `https://wa.me/${toInternationalWa(
      ord.assignedMemberPhone
    )}?text=${encodeURIComponent(
      `Halo ${ord.assignedMemberName}, tugas baru tiket ${ord.ticketCode}: ${ord.packageLabel} di ${ord.village} (${ord.address})${
        ord.destination ? ` → Tujuan: ${ord.destination}` : ''
      }, jadwal ${ord.scheduleDate} ${ord.scheduleTime}.`
    )}`;
  };

  const getBadgeCount = (id) => {
    if (id === 'orders') return stats.waitingConfirmation;
    if (id === 'custom')
      return customRequests.filter((r) => r.status === 'Menunggu Konfirmasi Admin').length;
    if (id === 'payments') return financeSummary.unverifiedCount;
    if (id === 'members') return stats.membersAvailable;
    if (id === 'reviews') return stats.totalReviews;
    return undefined;
  };

  const maxChart = Math.max(1, stats.total);

  const renderSidebarContent = (isMobileDrawer = false) => (
    <>
      <div className="saas-brand">
        <div className="saas-logo-wrap">
          <KarangTarunaLogo size={26} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="saas-brand-title">JASA KARTA</div>
          <div className="saas-brand-sub">Admin Console</div>
        </div>
        {isMobileDrawer && (
          <button
            type="button"
            className="saas-drawer-close"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Tutup menu navigasi"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {isMobileDrawer && (
        <div className="saas-drawer-profile">
          <div className="saas-admin-avatar">
            {currentUser.display_name.charAt(0)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="saas-drawer-profile-name">
              {currentUser.display_name}
            </div>
            <div className="saas-drawer-profile-id">
              @{currentUser.username} • Administrator
            </div>
          </div>
        </div>
      )}

      <nav className="saas-nav" aria-label="Navigasi Dashboard Admin">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badge = getBadgeCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`saas-nav-item ${nav === item.id ? 'active' : ''}`}
              onClick={() => handleSelectNav(item.id)}
            >
              <Icon size={18} />
              <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
              {badge !== undefined && (
                <span className="saas-nav-badge">{badge}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="saas-sidebar-footer">
        <button
          type="button"
          className="saas-nav-item"
          onClick={() => {
            setMobileDrawerOpen(false);
            onBackToSite();
          }}
        >
          <Home size={17} />
          <span>Lihat Website</span>
        </button>
        <button
          type="button"
          className="saas-nav-item danger"
          onClick={() => {
            setMobileDrawerOpen(false);
            onLogout();
          }}
        >
          <LogOut size={17} />
          <span>Keluar Admin</span>
        </button>
      </div>
    </>
  );

  const renderQuickOrderAction = (ord, compact = false) => {
    if (ord.status === 'Permintaan Masuk' || ord.status === 'Menunggu Konfirmasi' || ord.status === 'Pesanan Masuk') {
      return (
        <button
          type="button"
          className="admin-action-btn primary"
          disabled={busyId === `req-${ord.id}`}
          onClick={() => handleRequestMembers(ord.id)}
        >
          {busyId === `req-${ord.id}` ? (
            <Loader2 size={15} className="spin-icon" />
          ) : (
            <Users size={15} />
          )}
          <span>{compact ? 'Cari Anggota' : 'Terima & Cari Anggota Tersedia'}</span>
        </button>
      );
    }
    if (ord.status === 'Anggota Ditugaskan') {
      return (
        <button
          type="button"
          className="admin-action-btn primary"
          disabled={busyId === `st-${ord.id}`}
          onClick={() => handleStatusChange(ord.id, 'Sedang Diproses')}
        >
          {busyId === `st-${ord.id}` ? (
            <Loader2 size={15} className="spin-icon" />
          ) : (
            <Send size={15} />
          )}
          <span>{compact ? 'Mulai Kerja' : 'Mulai Sedang Diproses'}</span>
        </button>
      );
    }
    if (ord.status === 'Sedang Diproses') {
      return (
        <button
          type="button"
          className="admin-action-btn success"
          disabled={busyId === `st-${ord.id}`}
          onClick={() => handleStatusChange(ord.id, 'Selesai')}
        >
          {busyId === `st-${ord.id}` ? (
            <Loader2 size={15} className="spin-icon" />
          ) : (
            <CheckCircle2 size={15} />
          )}
          <span>Tandai Selesai</span>
        </button>
      );
    }
    return null;
  };

  return (
    <div className="saas-admin-shell page-enter">
      {/* Desktop/Laptop Fixed Left Sidebar (>= 1024px) */}
      <aside className="saas-sidebar" aria-label="Sidebar Admin Desktop">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile & Tablet Hamburger Drawer (< 1024px) */}
      {mobileDrawerOpen && (
        <div
          className="saas-drawer-overlay"
          onClick={() => setMobileDrawerOpen(false)}
          role="presentation"
        >
          <aside
            className="saas-drawer"
            onClick={(e) => e.stopPropagation()}
            aria-label="Menu Navigasi Admin Mobile"
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="saas-main">
        {/* Sticky Modern Top Header */}
        <header className="saas-topbar">
          <div className="saas-topbar-left">
            <button
              type="button"
              className="saas-hamburger-btn"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi admin"
              aria-expanded={mobileDrawerOpen}
            >
              <Menu size={20} />
            </button>
            <div style={{ minWidth: 0 }}>
              <div className="saas-topbar-eyebrow">
                SISTEM MANAJEMEN JASA KARTA
              </div>
              <h1 className="saas-topbar-title">
                {nav === 'overview' && 'Ringkasan Layanan Real-Time'}
                {nav === 'orders' && 'Manajemen Pesanan & Penugasan'}
                {nav === 'tracking' && 'Tracking Status Pesanan & Perjalanan'}
                {nav === 'custom' && 'Sistem Jasa Lainnya (Konfirmasi Admin)'}
                {nav === 'payments' && 'Pembayaran QRIS/CASH & Laporan Keuangan'}
                {nav === 'pulsa' && 'Manajemen Transaksi JASKAR PULSA'}
                {nav === 'drivers' && 'Manajemen Driver & Pemantauan GPS'}
                {nav === 'members' && 'Database Anggota Karang Taruna'}
                {nav === 'reviews' && 'Manajemen Rating, Kepuasan Layanan & Ulasan'}
                {nav === 'bot' && 'Bot Asisten Operasional & Pengaturan Bot'}
                {nav === 'logs' && 'Riwayat Aktivitas & Backup Database'}
              </h1>
            </div>
          </div>

          <div className="saas-topbar-right">
            <button
              type="button"
              className="saas-icon-pill"
              onClick={fetchDashboard}
              disabled={isLoading}
              title="Muat ulang data dashboard"
              aria-label="Muat ulang data"
            >
              <RefreshCw
                size={15}
                className={isLoading ? 'spin-icon' : undefined}
              />
              <span className="hide-mobile">Segarkan</span>
            </button>
            <button
              type="button"
              className="saas-notif-pill"
              onClick={() => handleSelectNav('orders')}
              title="Pesanan baru & notifikasi"
            >
              <Bell size={15} />
              <span>{dashboard?.unreadNotifications || 0}</span>
            </button>
            <div className="saas-admin-chip hide-mobile">
              <div className="saas-admin-avatar">
                {currentUser.display_name.charAt(0)}
              </div>
              <div>
                <div className="saas-admin-name">{currentUser.display_name}</div>
                <div className="saas-admin-id">@{currentUser.username}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile/Tablet Compact Quick Switcher (< 1024px) */}
        <div className="saas-mobile-quickbar" role="tablist" aria-label="Menu Cepat">
          {NAV_ITEMS.map((t) => {
            const Icon = t.icon;
            const badge = getBadgeCount(t.id);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={nav === t.id}
                className={`saas-quick-chip ${nav === t.id ? 'active' : ''}`}
                onClick={() => handleSelectNav(t.id)}
              >
                <Icon size={14} />
                <span>{t.shortLabel}</span>
                {badge !== undefined && badge > 0 && (
                  <span className="saas-quick-badge">{badge}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* ================= OVERVIEW ================= */}
        {nav === 'overview' && (
          <div className="saas-content page-enter">
            {/* Pengaturan Admin Penanggung Jawab Piket Harian */}
            {dutyAdmins.length > 0 && (
              <div className="booking-card duty-admin-banner">
                <div className="duty-banner-head">
                  <div>
                    <div className="saas-topbar-eyebrow">
                      PENGATURAN JADWAL ADMIN AKTIF & ADMIN TETAP JASKAR
                    </div>
                    <div className="duty-banner-sub">
                      Atur admin yang aktif bertugas dan jadwal piketnya. Seluruh permintaan & konfirmasi tetap terpusat ke WhatsApp Admin Resmi ({waConfigDraft.officialAdminWa || '6285199324870'}) • Jadwal: <strong>{waConfigDraft.adminDutySchedule || 'Setiap Hari 07.00 - 20.00 WIB'}</strong>.
                    </div>
                  </div>
                </div>
                <div className="duty-admin-grid">
                  {(() => {
                    const currentActiveId = waConfigDraft.activeDutyAdminId || activeDutyAdminId || 'adm-official';
                    const isOfficialActive = currentActiveId === 'adm-official';
                    return (
                      <button
                        type="button"
                        disabled={busyId === 'duty-adm-official'}
                        className={`duty-admin-card ${isOfficialActive ? 'active' : ''}`}
                        onClick={() => handleChangeDutyAdmin('adm-official', waConfigDraft.officialAdminName || 'Admin Resmi JASKAR')}
                      >
                        <div className="duty-admin-avatar" style={{ background: '#0C2F75', color: '#FFFFFF' }}>
                          J
                        </div>
                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                          <div className="duty-admin-name">{waConfigDraft.officialAdminName || 'Admin Resmi JASKAR'}</div>
                          <div className="duty-admin-phone">
                            WA Utama: {waConfigDraft.officialAdminWa || '6285199324870'}
                          </div>
                        </div>
                        <span className={`duty-pill ${isOfficialActive ? 'on' : 'off'}`}>
                          {isOfficialActive ? '🟢 Aktif (Admin Tetap)' : 'Aktifkan Tetap'}
                        </span>
                      </button>
                    );
                  })()}
                  {dutyAdmins.map((adm) => {
                    const currentActiveId = waConfigDraft.activeDutyAdminId || activeDutyAdminId || 'adm-official';
                    const isActive = adm.id === currentActiveId;
                    return (
                      <button
                        key={adm.id}
                        type="button"
                        disabled={busyId === `duty-${adm.id}`}
                        className={`duty-admin-card ${isActive ? 'active' : ''}`}
                        style={!isActive ? { opacity: 0.72 } : undefined}
                        onClick={() => handleChangeDutyAdmin(adm.id, adm.name)}
                      >
                        <div className="duty-admin-avatar">
                          {adm.name.charAt(0)}
                        </div>
                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                          <div className="duty-admin-name">{adm.name}</div>
                          <div className="duty-admin-phone">
                            WA: {adm.phoneDisplay}
                          </div>
                        </div>
                        <span className={`duty-pill ${isActive ? 'on' : 'off'}`}>
                          {isActive ? '🟢 Aktif Piket' : 'Nonaktif'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Nomor Admin Tetap (WhatsApp Resmi JASKAR) */}
                {(() => {
                  const digits = String(waConfigDraft.officialAdminWa || '').replace(/\D/g, '');
                  let normWa = digits;
                  if (normWa.startsWith('0')) normWa = '62' + normWa.slice(1);
                  else if (normWa && !normWa.startsWith('62')) normWa = '62' + normWa;
                  if (normWa.startsWith('620')) normWa = '62' + normWa.slice(2).replace(/^0+/, '');
                  const isWaOk = /^62[1-9][0-9]{7,13}$/.test(normWa);

                  const saveQuickWa = async (e) => {
                    e.preventDefault();
                    if (!isWaOk) {
                      onToastRef.current?.(
                        'Nomor Admin Tetap tidak valid. Contoh: 085199324870 atau 6285199324870.'
                      );
                      return;
                    }
                    setBusyId('wa-cfg-top');
                    try {
                      const res = await api.updateWhatsappConfig({
                        officialAdminWa: normWa,
                        officialAdminName: waConfigDraft.officialAdminName || 'Admin Resmi JASKAR',
                        gpsMaxAccuracyMeters: Number(waConfigDraft.gpsMaxAccuracyMeters || 150),
                        adminDutySchedule: waConfigDraft.adminDutySchedule || 'Setiap Hari 07.00 - 20.00 WIB',
                      });
                      if (res?.whatsappConfig) {
                        setWaConfigDraft({
                          officialAdminWa: res.whatsappConfig.officialAdminWa,
                          officialAdminName: res.whatsappConfig.officialAdminName,
                          gpsMaxAccuracyMeters: res.whatsappConfig.gpsMaxAccuracyMeters,
                          activeDutyAdminId: res.whatsappConfig.activeDutyAdminId || 'adm-official',
                          adminDutySchedule: res.whatsappConfig.adminDutySchedule || 'Setiap Hari 07.00 - 20.00 WIB',
                        });
                      }
                      if (res?.dutyAdmins) {
                        setDashboard((prev) => (prev ? { ...prev, dutyAdmins: res.dutyAdmins } : prev));
                      }
                      onToastRef.current?.(`Nomor Admin Tetap (${normWa}) tersimpan & tersinkron.`);
                      await fetchDashboard();
                      onDataChanged?.();
                    } catch (err) {
                      onToastRef.current?.(err.message || 'Gagal menyimpan nomor Admin Tetap.');
                    } finally {
                      setBusyId('');
                    }
                  };

                  return (
                    <form
                      onSubmit={saveQuickWa}
                      style={{
                        marginTop: 12,
                        paddingTop: 12,
                        borderTop: '1px solid #E2E8F0',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 10,
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 220 }}>
                        <div className="duty-admin-avatar" style={{ background: '#0C2F75', color: '#FFFFFF' }}>
                          J
                        </div>
                        <div>
                          <div className="duty-admin-name" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{waConfigDraft.officialAdminName || 'Admin Resmi JASKAR'}</span>
                            <span className="duty-pill on">📌 Admin Tetap</span>
                          </div>
                          <div className="duty-admin-phone">
                            WA Utama: {isWaOk ? normWa : 'Belum valid'} (tujuan seluruh 12 layanan)
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', flex: '1 1 380px', justifyContent: 'flex-end' }}>
                        <input
                          type="text"
                          className="form-control"
                          style={{ maxWidth: 210, minHeight: 38, padding: '6px 10px', fontSize: 12.5 }}
                          placeholder="Jadwal aktif (misal 07.00 - 20.00 WIB)"
                          aria-label="Jadwal Admin Aktif"
                          value={waConfigDraft.adminDutySchedule || ''}
                          onChange={(e) =>
                            setWaConfigDraft((c) => ({ ...c, adminDutySchedule: e.target.value }))
                          }
                        />
                        <input
                          type="text"
                          className="form-control"
                          style={{ maxWidth: 165, minHeight: 38, padding: '6px 10px', fontSize: 12.5 }}
                          placeholder="6285199324870"
                          aria-label="Nomor WhatsApp Admin Tetap"
                          value={waConfigDraft.officialAdminWa || ''}
                          onChange={(e) =>
                            setWaConfigDraft((c) => ({ ...c, officialAdminWa: e.target.value }))
                          }
                        />
                        <button
                          type="submit"
                          className="admin-touch-btn primary compact-btn"
                          disabled={busyId === 'wa-cfg-top' || !isWaOk}
                          style={{ minHeight: 38, padding: '6px 12px', fontSize: 12 }}
                        >
                          <CheckCircle2 size={14} />
                          <span>Simpan Admin Tetap</span>
                        </button>
                        <a
                          href={isWaOk ? `https://wa.me/${normWa}?text=${encodeURIComponent('Halo Admin Tetap JASKAR, uji koneksi WhatsApp berhasil.')}` : '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="admin-touch-btn outline-sm"
                          style={{
                            minHeight: 38,
                            padding: '6px 12px',
                            fontSize: 12,
                            textDecoration: 'none',
                            pointerEvents: isWaOk ? 'auto' : 'none',
                            opacity: isWaOk ? 1 : 0.5,
                          }}
                        >
                          <MessageCircle size={14} />
                          <span>Uji WA</span>
                        </a>
                      </div>
                    </form>
                  );
                })()}
              </div>
            )}

            <div className="saas-kpi-grid">
              {[
                {
                  label: 'Total Pesanan Masuk',
                  val: stats.total,
                  sub: 'Semua layanan',
                  color: '#0C2F75',
                  bg: '#EFF6FF',
                  icon: ClipboardList,
                },
                {
                  label: 'Menunggu Konfirmasi',
                  val: stats.waitingConfirmation,
                  sub: 'Perlu tindakan admin',
                  color: '#1D4ED8',
                  bg: '#DBEAFE',
                  icon: Clock,
                },
                {
                  label: 'Anggota Tersedia',
                  val: stats.membersAvailable,
                  sub: `${stats.membersOnDuty} sedang bertugas`,
                  color: '#15803D',
                  bg: '#DCFCE7',
                  icon: UserCheck,
                },
                {
                  label: 'Anggota Bertugas',
                  val: stats.membersOnDuty,
                  sub: `${stats.assigned} ditugaskan`,
                  color: '#D97706',
                  bg: '#FEF3C7',
                  icon: Users,
                },
                {
                  label: 'Sedang Diproses',
                  val: stats.inProgress,
                  sub: 'Dalam pengerjaan',
                  color: '#EA580C',
                  bg: '#FFEDD5',
                  icon: Send,
                },
                {
                  label: 'Pesanan Selesai',
                  val: stats.completed,
                  sub: `${stats.cancelled || 0} dibatalkan`,
                  color: '#059669',
                  bg: '#D1FAE5',
                  icon: CheckCircle2,
                },
                {
                  label: 'Total Ulasan',
                  val: stats.totalReviews,
                  sub: 'Penilaian terverifikasi',
                  color: '#7E22CE',
                  bg: '#F3E8FF',
                  icon: MessageCircle,
                },
                {
                  label: 'Rata-Rata Rating',
                  val: `${stats.avgRating || 0} ★`,
                  sub: 'Skala kepuasan 1–5',
                  color: '#B45309',
                  bg: '#FEF3C7',
                  icon: Star,
                },
              ].map((kpi) => {
                const KpiIcon = kpi.icon;
                return (
                  <div key={kpi.label} className="saas-kpi-card">
                    <div className="saas-kpi-top">
                      <span
                        className="saas-kpi-icon"
                        style={{ backgroundColor: kpi.bg, color: kpi.color }}
                      >
                        <KpiIcon size={17} />
                      </span>
                      <div className="saas-kpi-val" style={{ color: kpi.color }}>
                        {kpi.val}
                      </div>
                    </div>
                    <div className="saas-kpi-lbl">{kpi.label}</div>
                    <div className="saas-kpi-sub">{kpi.sub}</div>
                  </div>
                );
              })}
            </div>

            <div className="saas-two-col" style={{ marginBottom: 16 }}>
              <div className="booking-card saas-panel-card">
                <div className="booking-card-head">
                  <BarChart3 size={17} color="#0B63F6" />
                  <span>Grafik Perkembangan Layanan</span>
                </div>
                <div className="admin-chart-wrap">
                  {[
                    {
                      label: 'Konfirmasi',
                      val: stats.waitingConfirmation,
                      color: '#1D4ED8',
                    },
                    {
                      label: 'Cari Tim',
                      val: stats.searchingMember,
                      color: '#7E22CE',
                    },
                    {
                      label: 'Ditugaskan',
                      val: stats.assigned,
                      color: '#0284C7',
                    },
                    {
                      label: 'Diproses',
                      val: stats.inProgress,
                      color: '#D97706',
                    },
                    {
                      label: 'Selesai',
                      val: stats.completed,
                      color: '#16A34A',
                    },
                  ].map((bar) => (
                    <div key={bar.label} className="chart-row">
                      <span className="chart-lbl">{bar.label}</span>
                      <div className="chart-track">
                        <div
                          className="chart-fill"
                          style={{
                            width: `${Math.round((bar.val / maxChart) * 100)}%`,
                            backgroundColor: bar.color,
                          }}
                        />
                      </div>
                      <span className="chart-num">{bar.val}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="booking-card saas-panel-card">
                <div className="booking-card-head">
                  <Star size={17} color="#F59E0B" />
                  <span>Grafik Kepuasan Pelanggan (1–5★)</span>
                </div>
                <div className="admin-chart-wrap">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const cnt = stats.ratingCounts?.[star] || 0;
                    const maxR = Math.max(1, stats.totalReviews);
                    return (
                      <div key={star} className="chart-row">
                        <span className="chart-lbl">{star} Bintang</span>
                        <div className="chart-track">
                          <div
                            className="chart-fill"
                            style={{
                              width: `${Math.round((cnt / maxR) * 100)}%`,
                              backgroundColor:
                                star >= 4
                                  ? '#16A34A'
                                  : star === 3
                                  ? '#F59E0B'
                                  : '#EF4444',
                            }}
                          />
                        </div>
                        <span className="chart-num">{cnt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Grafik Kepuasan Pelanggan (1-5★) di Semua 9 Layanan Jasa */}
            <div className="booking-card saas-panel-card" style={{ marginBottom: 16 }}>
              <div className="saas-panel-head-row">
                <div className="booking-card-head" style={{ marginBottom: 0 }}>
                  <Sparkles size={17} color="#F59E0B" />
                  <span>Grafik Kepuasan Pelanggan (1–5★) Semua Layanan Jasa</span>
                </div>
                <button
                  type="button"
                  className="admin-touch-btn primary compact-btn"
                  onClick={() => openAddRatingForService(SERVICES[0].id)}
                >
                  <Plus size={14} />
                  <span>Kelola & Tambah Rating</span>
                </button>
              </div>
              <div className="srv-sat-overview-grid">
                {serviceSatisfaction.map((srv) => (
                  <div key={srv.serviceId} className="srv-sat-mini-card">
                    <div className="srv-sat-mini-head">
                      <div className="srv-sat-mini-name">{srv.serviceName}</div>
                      <span className="srv-sat-star-pill">
                        <Star size={11} fill="#F59E0B" color="#F59E0B" />
                        <span>{srv.totalCount > 0 ? srv.avgRating : '0.0'}</span>
                      </span>
                    </div>
                    <div className="srv-sat-mini-sub">
                      {srv.category} • {srv.totalCount} penilaian
                    </div>
                    <div className="chart-track" style={{ marginTop: 7 }}>
                      <div
                        className="chart-fill"
                        style={{
                          width: `${Math.round(((srv.avgRating || 0) / 5) * 100)}%`,
                          backgroundColor: srv.accentColor || '#0B63F6',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pesanan Terbaru + Ketersediaan Anggota */}
            <div className="saas-overview-split">
              <div className="booking-card saas-panel-card">
                <div className="saas-panel-head-row">
                  <div className="booking-card-head" style={{ marginBottom: 0 }}>
                    <ClipboardList size={17} color="#0C2F75" />
                    <span>Pesanan Terbaru</span>
                  </div>
                  <button
                    type="button"
                    className="saas-text-link"
                    onClick={() => handleSelectNav('orders')}
                  >
                    <span>Lihat Semua</span>
                    <ChevronRight size={14} />
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="saas-empty-inline">
                    Belum ada pesanan masuk saat ini.
                  </div>
                ) : (
                  <div className="saas-recent-list">
                    {orders.slice(0, 5).map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        className="saas-recent-item"
                        onClick={() => setActiveOrderId(ord.id)}
                      >
                        <div style={{ minWidth: 0, textAlign: 'left' }}>
                          <div className="saas-recent-top">
                            <span className="ticket-pill">{ord.ticketCode}</span>
                            <span className={getStatusClass(ord.status)}>
                              {ord.status}
                            </span>
                          </div>
                          <div className="saas-recent-title">
                            {ord.packageLabel}
                          </div>
                          <div className="saas-recent-meta">
                            {ord.customerName} • {ord.village} • {ord.scheduleDate}
                          </div>
                        </div>
                        <ChevronRight size={16} color="#94A3B8" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="booking-card saas-panel-card">
                <div className="saas-panel-head-row">
                  <div className="booking-card-head" style={{ marginBottom: 0 }}>
                    <Users size={17} color="#16A34A" />
                    <span>Kesiapan Tim Anggota</span>
                  </div>
                  <button
                    type="button"
                    className="saas-text-link"
                    onClick={() => handleSelectNav('members')}
                  >
                    <span>Kelola Tim</span>
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="saas-member-mini-list">
                  {members.slice(0, 5).map((m) => {
                    const stMeta =
                      MEMBER_STATUS_META[m.status_avail] ||
                      MEMBER_STATUS_META.siap;
                    return (
                      <div key={m.id} className="saas-member-mini-row">
                        <div className="saas-member-mini-left">
                          {m.avatar_url ? (
                            <img
                              src={m.avatar_url}
                              alt={m.display_name}
                              className="saas-mini-avatar"
                            />
                          ) : (
                            <div className="saas-mini-avatar placeholder">
                              {m.display_name.charAt(0)}
                            </div>
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div className="saas-recent-title">
                              {m.display_name}
                            </div>
                            <div className="saas-recent-meta">
                              {m.specialty} • {m.village}
                            </div>
                          </div>
                        </div>
                        <span className={`saas-avail-pill ${stMeta.cls}`}>
                          {stMeta.short}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= ORDERS MANAGEMENT ================= */}
        {nav === 'orders' && (
          <div className="saas-content page-enter">
            <div className="booking-card saas-toolbar-card">
              <div className="admin-filter-row">
                <label className="catalog-search-box admin-search-grow">
                  <Search size={16} color="#64748B" />
                  <input
                    type="text"
                    value={ticketSearch}
                    onChange={(e) => setTicketSearch(e.target.value)}
                    placeholder="Cari nomor tiket (JK-...)"
                  />
                </label>
                <label className="catalog-search-box admin-date-picker">
                  <Calendar size={15} color="#64748B" />
                  <input
                    type="date"
                    aria-label="Filter tanggal pesanan"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                  />
                </label>
                {hasOrderFilter && (
                  <button
                    type="button"
                    className="admin-reset-btn"
                    onClick={handleResetOrderFilters}
                  >
                    <RotateCcw size={14} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div className="catalog-chip-row admin-status-chips">
                {['Semua', ...ORDER_STATUS_FLOW, 'Dibatalkan'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="skeleton-list">
                <div className="skeleton-card" />
                <div className="skeleton-card" />
                <div className="skeleton-card" />
              </div>
            ) : orders.length > 0 ? (
              <>
                {/* DESKTOP/LAPTOP VIEW (>= 1024px): Rapi & Spacious Orders Table */}
                <div className="admin-desktop-only">
                  <div className="booking-card admin-table-card">
                    <div className="admin-table-header-bar">
                      <span>
                        Menampilkan <strong>{orders.length}</strong> pesanan
                      </span>
                      <span className="admin-table-hint">
                        Klik tombol <strong>Kelola</strong> pada baris pesanan
                        untuk pencarian anggota, 7 tahap progres, catatan, &
                        penilaian.
                      </span>
                    </div>
                    <div className="admin-table-wrap">
                      <table className="admin-orders-table">
                        <thead>
                          <tr>
                            <th>Tiket & Layanan</th>
                            <th>Customer & Lokasi</th>
                            <th>Jadwal</th>
                            <th>Status & Progres (7 Tahap)</th>
                            <th>Pelaksana & Penilaian</th>
                            <th style={{ textAlign: 'right' }}>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orders.map((ord) => {
                            const stageIdx = getOrderStageIndex(ord);
                            const waDigits = toInternationalWa(ord.customerWa);
                            return (
                              <tr key={ord.id}>
                                <td>
                                  <span
                                    className="ticket-pill"
                                    style={{ marginBottom: 4 }}
                                  >
                                    {ord.ticketCode}
                                  </span>
                                  <div className="tbl-primary-text">
                                    {ord.packageLabel}
                                  </div>
                                  <div className="tbl-sub-text">
                                    {ord.category || ord.serviceName}
                                  </div>
                                </td>

                                <td>
                                  <div className="tbl-primary-text">
                                    {ord.customerName}
                                  </div>
                                  <div className="tbl-sub-text">
                                    WA: {ord.customerWa}
                                  </div>
                                  <div className="tbl-sub-text tbl-clamp">
                                    <MapPin size={11} color="#F59E0B" />{' '}
                                    {ord.village} — {ord.address}
                                  </div>
                                  {ord.destination && (
                                    <div className="tbl-sub-text tbl-clamp">
                                      <Navigation size={11} color="#0B63F6" />{' '}
                                      Tujuan: <strong>{ord.destination}</strong>
                                    </div>
                                  )}
                                  {ord.adminName && (
                                    <div className="tbl-sub-text">
                                      PJ Admin: <strong>{ord.adminName}</strong>
                                    </div>
                                  )}
                                </td>

                                <td>
                                  <div className="tbl-primary-text">
                                    {ord.scheduleDate}
                                  </div>
                                  <div className="tbl-sub-text">
                                    {ord.scheduleTime} WIB
                                  </div>
                                </td>

                                <td>
                                  <span className={getStatusClass(ord.status)}>
                                    {ord.status}
                                  </span>
                                  {stageIdx >= 0 && (
                                    <div
                                      className="tbl-stage-bar"
                                      title={`Tahap ${stageIdx + 1} dari ${
                                        TRACKING_STAGES.length
                                      }: ${TRACKING_STAGES[stageIdx]}`}
                                    >
                                      {TRACKING_STAGES.map((stLabel, i) => (
                                        <span
                                          key={stLabel}
                                          className={`tbl-stage-dot ${
                                            i <= stageIdx ? 'done' : ''
                                          } ${i === stageIdx ? 'current' : ''}`}
                                        />
                                      ))}
                                      <span className="tbl-stage-caption">
                                        {stageIdx + 1}/{TRACKING_STAGES.length}
                                      </span>
                                    </div>
                                  )}
                                </td>

                                <td>
                                  {ord.assignedMemberName ? (
                                    <div>
                                      <div className="tbl-primary-text">
                                        {ord.assignedMemberName}
                                      </div>
                                      <div className="tbl-sub-text">
                                        {ord.assignedMemberPhone}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="tbl-unassigned">
                                      Belum ditugaskan
                                    </span>
                                  )}
                                  {ord.review && (
                                    <div className="tbl-review-pill">
                                      <Star
                                        size={11}
                                        fill="#F59E0B"
                                        color="#F59E0B"
                                      />
                                      <span>
                                        {ord.review.rating}/5 Dinilai
                                      </span>
                                    </div>
                                  )}
                                </td>

                                <td>
                                  <div className="tbl-actions-col">
                                    {renderQuickOrderAction(ord, true)}
                                    <div className="tbl-mini-row">
                                      {waDigits && (
                                        <a
                                          href={buildCustomerWaUrl(ord)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="tbl-icon-btn wa"
                                          title="WhatsApp Customer"
                                          aria-label={`WhatsApp ${ord.customerName}`}
                                        >
                                          <MessageCircle size={14} />
                                        </a>
                                      )}
                                      <button
                                        type="button"
                                        className="tbl-manage-btn"
                                        onClick={() => setActiveOrderId(ord.id)}
                                      >
                                        <SlidersHorizontal size={13} />
                                        <span>Kelola</span>
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* MOBILE & TABLET VIEW (< 1024px): Vertical Touch-Friendly Cards */}
                <div className="admin-mobile-only">
                  <div className="admin-mobile-order-list">
                    {orders.map((ord) => {
                      const waCustomerDigits = toInternationalWa(ord.customerWa);
                      const stageIdx = getOrderStageIndex(ord);
                      return (
                        <div key={ord.id} className="booking-card admin-order-card">
                          <div className="admin-card-head-row">
                            <div style={{ minWidth: 0 }}>
                              <span
                                className="ticket-pill"
                                style={{ marginBottom: 5 }}
                              >
                                {ord.ticketCode}
                              </span>
                              <h3 className="admin-card-title">
                                {ord.packageLabel}
                              </h3>
                              <div className="admin-card-customer">
                                <strong>{ord.customerName}</strong> • WA:{' '}
                                {ord.customerWa}
                              </div>
                            </div>
                            <span className={getStatusClass(ord.status)}>
                              {ord.status}
                            </span>
                          </div>

                          {stageIdx >= 0 && (
                            <div className="mobile-stage-strip">
                              <div className="mobile-stage-label">
                                <span>
                                  Tahap {stageIdx + 1}/{TRACKING_STAGES.length}:{' '}
                                  <strong>{TRACKING_STAGES[stageIdx]}</strong>
                                </span>
                                {ord.review && (
                                  <span className="tbl-review-pill">
                                    <Star
                                      size={11}
                                      fill="#F59E0B"
                                      color="#F59E0B"
                                    />
                                    {ord.review.rating}★
                                  </span>
                                )}
                              </div>
                              <div className="mobile-stage-track">
                                {TRACKING_STAGES.map((stLabel, i) => (
                                  <span
                                    key={stLabel}
                                    className={`mobile-stage-seg ${
                                      i <= stageIdx ? 'done' : ''
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="admin-order-meta">
                            <div>
                              <MapPin size={14} color="#F59E0B" />
                              <span>
                                Jemput: {ord.village} — {ord.address}
                              </span>
                            </div>
                            {ord.destination && (
                              <div>
                                <Navigation size={14} color="#0B63F6" />
                                <span>
                                  <strong>Tujuan Pengantaran:</strong>{' '}
                                  {ord.destination}
                                </span>
                              </div>
                            )}
                            {ord.adminName && (
                              <div>
                                <ShieldCheck size={14} color="#0C2F75" />
                                <span>
                                  <strong>Admin PJ:</strong> {ord.adminName}
                                </span>
                              </div>
                            )}
                            <div>
                              <Calendar size={14} color="#0B63F6" />
                              <span>
                                {ord.scheduleDate}, {ord.scheduleTime}
                              </span>
                            </div>
                            <div>
                              <strong>Keperluan:</strong> {ord.description}
                            </div>
                            {ord.notes && (
                              <div>
                                <strong>Catatan Customer:</strong> {ord.notes}
                              </div>
                            )}
                            {ord.photoUrl && (
                              <button
                                type="button"
                                className="admin-photo-thumb-btn"
                                onClick={() => setPreviewPhoto(ord.photoUrl)}
                              >
                                <img
                                  src={ord.photoUrl}
                                  alt={ord.ticketCode}
                                  className="review-saved-img"
                                  style={{ maxHeight: 110 }}
                                />
                              </button>
                            )}
                          </div>

                          {/* Kontrol Status & Penugasan Anggota */}
                          <div className="admin-assigned-box">
                            {(ord.status === 'Permintaan Masuk' ||
                              ord.status === 'Menunggu Konfirmasi' ||
                              ord.status === 'Pesanan Masuk') && (
                              <button
                                type="button"
                                className="admin-touch-btn primary"
                                style={{ marginBottom: 10 }}
                                disabled={busyId === `req-${ord.id}`}
                                onClick={() => handleRequestMembers(ord.id)}
                              >
                                {busyId === `req-${ord.id}` ? (
                                  <Loader2 size={16} className="spin-icon" />
                                ) : (
                                  <Users size={16} />
                                )}
                                <span>Terima & Cari Anggota Tersedia</span>
                              </button>
                            )}

                            {ord.status !== 'Selesai' &&
                              ord.status !== 'Dibatalkan' && (
                                <div className="assign-picker-stack">
                                  <select
                                    aria-label={`Pilih anggota untuk ${ord.ticketCode}`}
                                    className="form-control admin-touch-select"
                                    value={
                                      selectedMemberMap[ord.id] ||
                                      readyMembers[0]?.id ||
                                      ''
                                    }
                                    onChange={(e) =>
                                      setSelectedMemberMap((m) => ({
                                        ...m,
                                        [ord.id]: e.target.value,
                                      }))
                                    }
                                  >
                                    {readyMembers.length === 0 && (
                                      <option value="">
                                        Tidak ada anggota Siap Bertugas
                                      </option>
                                    )}
                                    {readyMembers.map((m) => (
                                      <option key={m.id} value={m.id}>
                                        🟢 {m.display_name} — {m.specialty} (
                                        {m.village})
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="admin-touch-btn navy"
                                    disabled={
                                      !readyMembers.length ||
                                      busyId === `asg-${ord.id}`
                                    }
                                    onClick={() => handleAssignMember(ord.id)}
                                  >
                                    {busyId === `asg-${ord.id}` ? (
                                      <Loader2 size={16} className="spin-icon" />
                                    ) : (
                                      <UserCheck size={16} />
                                    )}
                                    <span>Tugaskan Anggota</span>
                                  </button>
                                </div>
                              )}

                            {ord.assignedMemberName && (
                              <div className="admin-assigned-badge">
                                <strong>Pelaksana:</strong>{' '}
                                {ord.assignedMemberName} (
                                {ord.assignedMemberUnit} •{' '}
                                {ord.assignedMemberPhone})
                              </div>
                            )}

                            <div className="admin-touch-grid">
                              {waCustomerDigits && (
                                <a
                                  href={buildCustomerWaUrl(ord)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-touch-btn whatsapp"
                                >
                                  <MessageCircle size={16} />
                                  <span>WA Customer</span>
                                </a>
                              )}
                              {ord.assignedMemberPhone && (
                                <a
                                  href={buildMemberWaUrl(ord)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-touch-btn dark-navy"
                                >
                                  <Phone size={15} />
                                  <span>WA Anggota</span>
                                </a>
                              )}
                              {ord.status === 'Anggota Ditugaskan' && (
                                <button
                                  type="button"
                                  className="admin-touch-btn primary"
                                  onClick={() =>
                                    handleStatusChange(ord.id, 'Sedang Diproses')
                                  }
                                >
                                  <Send size={15} />
                                  <span>Mulai Sedang Diproses</span>
                                </button>
                              )}
                              {ord.status === 'Sedang Diproses' && (
                                <button
                                  type="button"
                                  className="admin-touch-btn whatsapp"
                                  onClick={() =>
                                    handleStatusChange(ord.id, 'Selesai')
                                  }
                                >
                                  <CheckCircle2 size={16} />
                                  <span>Tandai Selesai</span>
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-touch-btn outline"
                                onClick={() => setActiveOrderId(ord.id)}
                              >
                                <SlidersHorizontal size={15} />
                                <span>Detail & 7 Tahap</span>
                              </button>
                            </div>
                          </div>

                          <div className="internal-note-row">
                            <input
                              type="text"
                              className="form-control admin-touch-input"
                              placeholder="Catatan internal admin..."
                              value={
                                internalDrafts[ord.id] !== undefined
                                  ? internalDrafts[ord.id]
                                  : ord.internalNotes || ''
                              }
                              onChange={(e) =>
                                setInternalDrafts((d) => ({
                                  ...d,
                                  [ord.id]: e.target.value,
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="admin-touch-btn outline-sm"
                              onClick={() => handleSaveInternalNote(ord.id)}
                            >
                              Simpan Catatan
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="empty-card" style={{ textAlign: 'center', padding: 28 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>
                  Belum ada pesanan sesuai filter saat ini.
                </div>
                {hasOrderFilter && (
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ width: 'auto', margin: '8px auto 0', padding: '8px 16px' }}
                    onClick={handleResetOrderFilters}
                  >
                    Tampilkan Semua Pesanan
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= DRIVERS MANAGEMENT ================= */}
        {nav === 'drivers' && <AdminDriversSection onToast={onToast} />}

        {/* ================= MEMBERS MANAGEMENT ================= */}
        {nav === 'members' && (
          <div className="saas-content page-enter">
            <div className="booking-card saas-toolbar-card">
              <div className="admin-filter-row" style={{ alignItems: 'center' }}>
                <label className="catalog-search-box admin-search-grow">
                  <Search size={16} color="#64748B" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Cari nama anggota, keahlian, atau wilayah..."
                  />
                </label>
                <button
                  type="button"
                  className="admin-touch-btn primary admin-add-member-btn"
                  onClick={() => setShowAddMember((v) => !v)}
                >
                  {showAddMember ? <X size={16} /> : <Plus size={16} />}
                  <span>{showAddMember ? 'Tutup Form' : 'Tambah Anggota'}</span>
                </button>
              </div>

              <div className="catalog-chip-row admin-status-chips">
                {[
                  { id: 'Semua', label: 'Semua Status' },
                  { id: 'siap', label: '🟢 Siap Bertugas' },
                  { id: 'bertugas', label: '🟡 Sedang Bertugas' },
                  { id: 'tidak_tersedia', label: '🔴 Tidak Tersedia' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`filter-chip ${
                      memberStatusFilter === f.id ? 'active' : ''
                    }`}
                    onClick={() => setMemberStatusFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {showAddMember && (
              <form
                className="booking-card page-enter saas-panel-card"
                style={{ marginBottom: 14 }}
                onSubmit={handleAddMember}
              >
                <div className="booking-card-head">
                  <UserCheck size={17} color="#0B63F6" />
                  <span>Tambah Anggota Karang Taruna</span>
                </div>
                <div className="booking-two-col">
                  <div className="form-group">
                    <label className="form-label">Nama Anggota *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      placeholder="Nama lengkap anggota"
                      value={newMember.displayName}
                      onChange={(e) =>
                        setNewMember((m) => ({
                          ...m,
                          displayName: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nomor WhatsApp *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      placeholder="08xxxxxxxxxx"
                      value={newMember.phone}
                      onChange={(e) =>
                        setNewMember((m) => ({ ...m, phone: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      Keahlian / Jenis Layanan *
                    </label>
                    <select
                      className="form-control"
                      value={newMember.specialty}
                      onChange={(e) =>
                        setNewMember((m) => ({
                          ...m,
                          specialty: e.target.value,
                        }))
                      }
                    >
                      {SERVICES.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.category})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Wilayah Pelayanan</label>
                    <select
                      className="form-control"
                      value={newMember.village}
                      onChange={(e) =>
                        setNewMember((m) => ({ ...m, village: e.target.value }))
                      }
                    >
                      {VILLAGES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="admin-member-form-actions">
                  <button
                    type="button"
                    className="admin-touch-btn outline"
                    style={{ width: 'auto' }}
                    onClick={() => memberFileRef.current?.click()}
                  >
                    <ImagePlus size={15} />
                    <span>
                      {newMember.avatarUrl
                        ? 'Foto Terunggah ✓'
                        : 'Upload Foto Profil'}
                    </span>
                  </button>
                  <input
                    ref={memberFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleMemberPhotoUpload}
                    style={{ display: 'none' }}
                  />
                  <button type="submit" className="admin-touch-btn primary">
                    <CheckCircle2 size={16} />
                    <span>Simpan Anggota ke Database</span>
                  </button>
                </div>
              </form>
            )}

            <div className="member-grid">
              {filteredMembers.map((mem) => {
                const stMeta =
                  MEMBER_STATUS_META[mem.status_avail] ||
                  MEMBER_STATUS_META.siap;
                return (
                  <div key={mem.id} className="booking-card admin-member-card">
                    <div className="admin-member-head">
                      {mem.avatar_url ? (
                        <img
                          src={mem.avatar_url}
                          alt={mem.display_name}
                          className="member-avatar-img"
                        />
                      ) : (
                        <div className="admin-avatar-badge">
                          {mem.display_name.charAt(0)}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="admin-member-name">
                          {mem.display_name}
                        </div>
                        <div className="admin-member-meta">
                          {mem.unit} • {mem.village}
                        </div>
                        <div className="admin-member-spec">{mem.specialty}</div>
                      </div>
                    </div>

                    <div className="admin-member-metrics">
                      <span>
                        Rating: <strong>{mem.avgRating || 0} ★</strong>
                      </span>
                      <span>
                        Tugas: <strong>{mem.assignedCount || 0}</strong>
                      </span>
                      <span>
                        Ulasan: <strong>{mem.reviewCount || 0}</strong>
                      </span>
                    </div>

                    <div className="member-status-bar">
                      <select
                        aria-label={`Ubah status ${mem.display_name}`}
                        className={`form-control status-select ${stMeta.cls}`}
                        value={mem.status_avail || 'siap'}
                        onChange={(e) =>
                          handleMemberStatusChange(mem.id, e.target.value)
                        }
                      >
                        <option value="siap">🟢 Siap Bertugas</option>
                        <option value="bertugas">🟡 Sedang Bertugas</option>
                        <option value="tidak_tersedia">🔴 Tidak Tersedia</option>
                      </select>

                      <a
                        href={`https://wa.me/${mem.wa_number}?text=${encodeURIComponent(
                          `Halo ${mem.display_name}, koordinasi tugas JASA KARTA.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-touch-btn whatsapp compact-wa"
                      >
                        <MessageCircle size={15} />
                        <span>WA ({mem.phone})</span>
                      </a>
                    </div>
                  </div>
                );
              })}
              {filteredMembers.length === 0 && (
                <div className="empty-card" style={{ textAlign: 'center', gridColumn: '1 / -1' }}>
                  Tidak ada anggota yang cocok dengan pencarian Anda.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= RATINGS & REVIEWS ================= */}
        {nav === 'reviews' && (
          <div className="saas-content page-enter">
            {/* Hero Rating Summary */}
            <div className="booking-card saas-panel-card" style={{ marginBottom: 14 }}>
              <div className="booking-card-head">
                <Star size={17} fill="#F59E0B" color="#F59E0B" />
                <span>Dashboard Rating & Kepuasan Pelanggan</span>
              </div>
              <div className="saas-two-col">
                <div className="rating-hero-summary">
                  <div className="rating-big-num">{stats.avgRating || 0}</div>
                  <div className="rating-stars-row">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={16}
                        color="#F59E0B"
                        fill={
                          s <= Math.round(stats.avgRating || 0)
                            ? '#F59E0B'
                            : 'none'
                        }
                      />
                    ))}
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#92400E', marginTop: 4 }}>
                    Rata-Rata Seluruh Layanan
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                    Berdasarkan <strong>{stats.totalReviews}</strong> ulasan
                    terverifikasi
                  </div>
                </div>
                <div className="admin-chart-wrap" style={{ justifyContent: 'center' }}>
                  {[5, 4, 3, 2, 1].map((s) => {
                    const cnt = stats.ratingCounts?.[s] || 0;
                    const maxR = Math.max(1, stats.totalReviews);
                    return (
                      <div key={s} className="chart-row">
                        <span className="chart-lbl">{s} ★</span>
                        <div className="chart-track">
                          <div
                            className="chart-fill"
                            style={{
                              width: `${Math.round((cnt / maxR) * 100)}%`,
                              backgroundColor: '#F59E0B',
                            }}
                          />
                        </div>
                        <span className="chart-num">{cnt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Evaluasi Kinerja Anggota */}
            <div className="booking-card saas-panel-card" style={{ marginBottom: 14 }}>
              <div className="booking-card-head">
                <Award size={17} color="#0C2F75" />
                <span>Evaluasi Kinerja Anggota</span>
              </div>
              <div className="eval-grid">
                {members.map((mem) => (
                  <div key={mem.id} className="eval-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 800 }}>
                        {mem.display_name}
                      </div>
                      <span
                        className={`eval-badge ${
                          mem.evaluationBadge === 'Pelayanan Terbaik'
                            ? 'best'
                            : mem.evaluationBadge === 'Perlu Evaluasi'
                            ? 'warn'
                            : 'neutral'
                        }`}
                      >
                        {mem.evaluationBadge}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>
                      Rating: <strong>{mem.avgRating || 0} ★</strong> (
                      {mem.reviewCount} ulasan) • Tugas:{' '}
                      <strong>{mem.assignedCount}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Grafik & Pengelolaan Kepuasan Pelanggan (1-5★) Semua 9 Layanan Jasa */}
            <div className="booking-card saas-panel-card" style={{ marginBottom: 14 }}>
              <div className="saas-panel-head-row" style={{ marginBottom: 14 }}>
                <div>
                  <div className="booking-card-head" style={{ marginBottom: 2 }}>
                    <Sparkles size={17} color="#F59E0B" />
                    <span>Grafik Kepuasan Pelanggan (1–5★) Semua Layanan Jasa</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    Pantau, tambah, ubah, atau moderasi rating kepuasan pelanggan di seluruh 9 layanan JASA KARTA
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-touch-btn primary compact-btn"
                  onClick={() => {
                    if (showServiceRatingForm) {
                      setShowServiceRatingForm(false);
                      setEditingServiceRatingId(null);
                    } else {
                      openAddRatingForService(
                        serviceFilterId !== 'Semua' ? serviceFilterId : SERVICES[0].id
                      );
                    }
                  }}
                >
                  {showServiceRatingForm ? <X size={15} /> : <Plus size={15} />}
                  <span>
                    {showServiceRatingForm ? 'Tutup Form' : 'Tambah Rating Layanan'}
                  </span>
                </button>
              </div>

              {showServiceRatingForm && (
                <form
                  className="srv-rating-form page-enter"
                  onSubmit={handleSubmitServiceRating}
                >
                  <div className="booking-card-head">
                    <Star size={16} fill="#F59E0B" color="#F59E0B" />
                    <span>
                      {editingServiceRatingId
                        ? 'Edit Data Kepuasan Layanan'
                        : 'Tambah Penilaian Kepuasan Pelanggan (1–5★)'}
                    </span>
                  </div>

                  <div className="booking-two-col">
                    <div className="form-group">
                      <label className="form-label">Pilih Layanan Jasa *</label>
                      <select
                        className="form-control"
                        value={serviceRatingForm.serviceId}
                        onChange={(e) =>
                          setServiceRatingForm((f) => ({
                            ...f,
                            serviceId: e.target.value,
                          }))
                        }
                      >
                        {SERVICES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.category})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Nama Pelanggan *</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        placeholder="Contoh: Ibu Siti Aminah"
                        value={serviceRatingForm.customerName}
                        onChange={(e) =>
                          setServiceRatingForm((f) => ({
                            ...f,
                            customerName: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="booking-two-col">
                    <div className="form-group">
                      <label className="form-label">Skor Kepuasan (1–5 Bintang) *</label>
                      <div className="srv-star-picker">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            className={`srv-star-btn ${
                              starVal <= serviceRatingForm.rating ? 'active' : ''
                            }`}
                            onClick={() =>
                              setServiceRatingForm((f) => ({
                                ...f,
                                rating: starVal,
                              }))
                            }
                            aria-label={`Beri ${starVal} bintang`}
                          >
                            <Star
                              size={20}
                              color="#F59E0B"
                              fill={
                                starVal <= serviceRatingForm.rating
                                  ? '#F59E0B'
                                  : 'none'
                              }
                            />
                          </button>
                        ))}
                        <span className="srv-star-label">
                          {serviceRatingForm.rating}/5 —{' '}
                          {RATING_LABELS[serviceRatingForm.rating]}
                        </span>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Status Publikasi</label>
                      <select
                        className="form-control"
                        value={serviceRatingForm.status}
                        onChange={(e) =>
                          setServiceRatingForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        <option value="approved">Tampil Publik (Sinkron ke Beranda)</option>
                        <option value="hidden">Disembunyikan (Internal Admin)</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Komentar / Ulasan Pelanggan</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Contoh: Pengantaran cepat, petugas ramah & amanah"
                      value={serviceRatingForm.comment}
                      onChange={(e) =>
                        setServiceRatingForm((f) => ({
                          ...f,
                          comment: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="admin-member-form-actions">
                    <button
                      type="submit"
                      className="admin-touch-btn primary"
                      disabled={busyId === 'srv-rating-save'}
                    >
                      {busyId === 'srv-rating-save' ? (
                        <Loader2 size={16} className="spin-icon" />
                      ) : (
                        <CheckCircle2 size={16} />
                      )}
                      <span>
                        {editingServiceRatingId
                          ? 'Simpan Perubahan'
                          : 'Simpan Rating Layanan'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="admin-touch-btn outline-sm"
                      onClick={() => {
                        setShowServiceRatingForm(false);
                        setEditingServiceRatingId(null);
                      }}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              {/* 9 Layanan Satisfaction Cards */}
              <div className="srv-sat-grid">
                {serviceSatisfaction.map((srv) => {
                  const isSelected = serviceFilterId === srv.serviceId;
                  const maxSrvBar = Math.max(1, srv.totalCount);
                  return (
                    <div
                      key={srv.serviceId}
                      className={`srv-sat-card ${isSelected ? 'selected' : ''}`}
                    >
                      <div className="srv-sat-card-top">
                        <div style={{ minWidth: 0 }}>
                          <div className="srv-sat-name">{srv.serviceName}</div>
                          <div className="srv-sat-cat">
                            {srv.category} • {srv.totalCount} rating
                            {srv.hiddenCount > 0 ? ` (${srv.hiddenCount} tersembunyi)` : ''}
                          </div>
                        </div>
                        <div className="srv-sat-avg-badge">
                          <Star size={13} fill="#F59E0B" color="#F59E0B" />
                          <span>{srv.totalCount > 0 ? srv.avgRating : '0.0'}</span>
                        </div>
                      </div>

                      <div className="srv-sat-bars">
                        {[5, 4, 3, 2, 1].map((st) => {
                          const cnt = srv.ratingCounts?.[st] || 0;
                          return (
                            <div key={st} className="srv-sat-bar-row">
                              <span className="srv-sat-bar-lbl">{st}★</span>
                              <div className="chart-track">
                                <div
                                  className="chart-fill"
                                  style={{
                                    width: `${Math.round((cnt / maxSrvBar) * 100)}%`,
                                    backgroundColor:
                                      st >= 4
                                        ? '#16A34A'
                                        : st === 3
                                        ? '#F59E0B'
                                        : '#EF4444',
                                  }}
                                />
                              </div>
                              <span className="srv-sat-bar-num">{cnt}</span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="srv-sat-card-actions">
                        <button
                          type="button"
                          className="tbl-manage-btn"
                          onClick={() => openAddRatingForService(srv.serviceId)}
                        >
                          <Plus size={13} />
                          <span>Tambah</span>
                        </button>
                        <button
                          type="button"
                          className={`tbl-manage-btn ${isSelected ? 'active' : ''}`}
                          onClick={() =>
                            setServiceFilterId((prev) =>
                              prev === srv.serviceId ? 'Semua' : srv.serviceId
                            )
                          }
                        >
                          <span>{isSelected ? 'Semua Data' : 'Lihat Data'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Kelola Data Rating per Layanan */}
              <div className="srv-entries-section">
                <div className="saas-panel-head-row" style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                    Data Rating Layanan ({filteredServiceRatings.length})
                  </div>
                  <select
                    aria-label="Filter data rating menurut layanan"
                    className="form-control admin-filter-select"
                    style={{ width: 'auto', minWidth: 190 }}
                    value={serviceFilterId}
                    onChange={(e) => setServiceFilterId(e.target.value)}
                  >
                    <option value="Semua">Semua 9 Layanan Jasa</option>
                    {SERVICES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredServiceRatings.length === 0 ? (
                  <div className="saas-empty-inline">
                    Belum ada data kepuasan layanan yang ditambahkan admin untuk filter ini.
                  </div>
                ) : (
                  <div className="srv-entry-list">
                    {filteredServiceRatings.map((item) => (
                      <div key={item.id} className="srv-entry-item">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="srv-entry-top">
                            <strong>{item.service_name}</strong>
                            <span className="tbl-review-pill" style={{ marginTop: 0 }}>
                              <Star size={11} fill="#F59E0B" color="#F59E0B" />
                              {item.rating}.0
                            </span>
                            <span
                              className="package-tag"
                              style={{
                                marginBottom: 0,
                                background:
                                  item.status === 'approved' ? '#DCFCE7' : '#FEE2E2',
                                color:
                                  item.status === 'approved' ? '#15803D' : '#B91C1C',
                              }}
                            >
                              {item.status === 'approved' ? 'Publik' : 'Tersembunyi'}
                            </span>
                          </div>
                          <div className="srv-entry-meta">
                            Pelanggan: <strong>{item.customer_name}</strong> •{' '}
                            {formatDateTimeId(item.created_at)}
                          </div>
                          {item.comment && (
                            <div className="srv-entry-comment">
                              &ldquo;{item.comment}&rdquo;
                            </div>
                          )}
                        </div>

                        <div className="srv-entry-actions">
                          <button
                            type="button"
                            className="tbl-manage-btn"
                            title="Edit rating"
                            onClick={() => handleEditServiceRating(item)}
                          >
                            <Pencil size={13} />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            className="tbl-manage-btn"
                            title={
                              item.status === 'approved'
                                ? 'Sembunyikan'
                                : 'Tampilkan Publik'
                            }
                            onClick={() => handleToggleServiceRatingStatus(item)}
                          >
                            {item.status === 'approved' ? (
                              <EyeOff size={13} />
                            ) : (
                              <Eye size={13} />
                            )}
                          </button>
                          <button
                            type="button"
                            className="tbl-manage-btn danger"
                            title="Hapus rating"
                            onClick={() => handleDeleteServiceRating(item.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Filter Ulasan */}
            <div className="booking-card saas-toolbar-card">
              <div className="admin-review-filter-grid">
                <label className="catalog-search-box" style={{ height: 42 }}>
                  <Search size={15} color="#64748B" />
                  <input
                    type="text"
                    value={revTicketSearch}
                    onChange={(e) => setRevTicketSearch(e.target.value)}
                    placeholder="Cari nomor tiket..."
                  />
                </label>
                <select
                  aria-label="Filter bintang rating"
                  className="form-control admin-filter-select"
                  value={revRatingFilter}
                  onChange={(e) => setRevRatingFilter(e.target.value)}
                >
                  <option value="Semua">Semua Bintang</option>
                  {[5, 4, 3, 2, 1].map((s) => (
                    <option key={s} value={s}>
                      {s} Bintang
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter anggota"
                  className="form-control admin-filter-select"
                  value={revMemberFilter}
                  onChange={(e) => setRevMemberFilter(e.target.value)}
                >
                  <option value="Semua">Semua Anggota</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.display_name}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter paket layanan"
                  className="form-control admin-filter-select"
                  value={revPackageFilter}
                  onChange={(e) => setRevPackageFilter(e.target.value)}
                >
                  {uniquePackages.map((p) => (
                    <option key={p} value={p}>
                      {p === 'Semua' ? 'Semua Paket' : p}
                    </option>
                  ))}
                </select>
              </div>
              {hasReviewFilter && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="admin-reset-btn"
                    onClick={handleResetReviewFilters}
                  >
                    <RotateCcw size={13} />
                    <span>Reset Filter Ulasan</span>
                  </button>
                </div>
              )}
            </div>

            {/* Daftar Moderasi Ulasan */}
            <div className="admin-reviews-grid">
              {reviews.map((rev) => (
                <div key={rev.id} className="booking-card admin-review-card">
                  <div className="admin-card-head-row">
                    <div style={{ minWidth: 0 }}>
                      <span className="ticket-pill" style={{ marginBottom: 5 }}>
                        {rev.ticket_code}
                      </span>
                      <div className="admin-card-title" style={{ fontSize: 13.5 }}>
                        {rev.customer_name} • {rev.package_label}
                      </div>
                      <div className="admin-card-customer">
                        Anggota:{' '}
                        <strong>{rev.assigned_member_name || '-'}</strong> •{' '}
                        {new Date(rev.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </div>

                    <div className="admin-review-badges">
                      <span
                        className="package-tag"
                        style={{
                          marginBottom: 0,
                          background:
                            rev.status === 'approved' ? '#DCFCE7' : '#FEE2E2',
                          color:
                            rev.status === 'approved' ? '#15803D' : '#B91C1C',
                        }}
                      >
                        {rev.status === 'approved'
                          ? 'Tampil Publik'
                          : 'Disembunyikan'}
                      </span>
                      {Boolean(rev.followed_up) && (
                        <span
                          className="package-tag"
                          style={{
                            marginBottom: 0,
                            background: '#EFF6FF',
                            color: '#1D4ED8',
                          }}
                        >
                          Sudah Ditindaklanjuti
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="admin-review-stars">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={16}
                        color="#F59E0B"
                        fill={s <= rev.rating ? '#F59E0B' : 'none'}
                      />
                    ))}
                    <span className="admin-review-score">{rev.rating}.0</span>
                  </div>

                  {rev.comment && (
                    <blockquote className="admin-review-quote">
                      &ldquo;{rev.comment}&rdquo;
                    </blockquote>
                  )}
                  {rev.feedback && (
                    <p className="admin-review-feedback">
                      <strong>Masukan:</strong> {rev.feedback}
                    </p>
                  )}
                  {rev.photo_url && (
                    <button
                      type="button"
                      className="admin-photo-thumb-btn"
                      onClick={() => setPreviewPhoto(rev.photo_url)}
                    >
                      <img
                        src={rev.photo_url}
                        alt={rev.ticket_code}
                        className="review-saved-img"
                        style={{ maxHeight: 130 }}
                      />
                    </button>
                  )}

                  {/* Tanggapan Resmi */}
                  <div className="internal-note-row">
                    <input
                      type="text"
                      className="form-control admin-touch-input"
                      placeholder="Tulis tanggapan resmi admin..."
                      value={
                        replyDrafts[rev.id] !== undefined
                          ? replyDrafts[rev.id]
                          : rev.admin_reply || ''
                      }
                      onChange={(e) =>
                        setReplyDrafts((d) => ({
                          ...d,
                          [rev.id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="admin-touch-btn primary compact-btn"
                      onClick={() =>
                        handleModerateReview(rev.id, {
                          adminReply:
                            replyDrafts[rev.id] !== undefined
                              ? replyDrafts[rev.id]
                              : rev.admin_reply || '',
                        })
                      }
                    >
                      <Send size={14} />
                      <span>Kirim Tanggapan</span>
                    </button>
                  </div>

                  <div className="admin-review-actions">
                    {rev.status === 'approved' ? (
                      <button
                        type="button"
                        className="admin-touch-btn outline-sm"
                        onClick={() =>
                          handleModerateReview(rev.id, { status: 'hidden' })
                        }
                      >
                        <EyeOff size={14} />
                        <span>Sembunyikan</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="admin-touch-btn whatsapp compact-btn"
                        onClick={() =>
                          handleModerateReview(rev.id, { status: 'approved' })
                        }
                      >
                        <Eye size={14} />
                        <span>Aktifkan Kembali</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="admin-touch-btn outline-sm"
                      onClick={() =>
                        handleModerateReview(rev.id, {
                          followedUp: !rev.followed_up,
                        })
                      }
                    >
                      <CheckCircle2 size={14} />
                      <span>
                        {rev.followed_up
                          ? 'Batal Tindak Lanjut'
                          : 'Tandai Ditindaklanjuti'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
              {reviews.length === 0 && (
                <div
                  className="empty-card"
                  style={{ textAlign: 'center', gridColumn: '1 / -1' }}
                >
                  Belum ada ulasan sesuai filter.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= BOT ASISTEN & PENGATURAN BOT ================= */}
        {nav === 'bot' && (
          <div className="saas-content page-enter">
            <div className="saas-overview-split">
              {/* Interactive Admin Bot Chat */}
              <div className="booking-card saas-panel-card bot-workspace-card">
                <div className="saas-panel-head-row">
                  <div className="booking-card-head" style={{ marginBottom: 0 }}>
                    <Bot size={18} color="#0B63F6" />
                    <span>Bot Asisten Operasional Admin</span>
                  </div>
                  <span className="bot-live-badge">Online • SQLite Live</span>
                </div>

                <div className="bot-quick-prompts">
                  {[
                    { label: '📊 Ringkasan Pesanan', prompt: 'Ringkasan pesanan hari ini' },
                    { label: '🟢 Anggota Siap', prompt: 'Siapa anggota yang siap bertugas?' },
                    { label: '⭐ Analisis 9 Layanan', prompt: 'Analisis kepuasan rating semua layanan' },
                    { label: '✍️ Template Pesan WA', prompt: 'Buat template pesan WA untuk pelanggan' },
                  ].map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      className="bot-prompt-chip"
                      onClick={() => handleAskBot(qp.prompt)}
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>

                <div className="bot-chat-stream">
                  {botMessages.map((msg) => (
                    <div key={msg.id} className={`bot-msg-bubble ${msg.from}`}>
                      <div className="bot-msg-text">{msg.text}</div>
                      {msg.copyText && (
                        <button
                          type="button"
                          className="bot-copy-btn"
                          onClick={() => handleCopyBotText(msg.copyText)}
                        >
                          <Copy size={13} />
                          <span>Salin Template</span>
                        </button>
                      )}
                      {msg.actions?.length > 0 && (
                        <div className="bot-msg-actions">
                          {msg.actions.map((act, i) => (
                            <button
                              key={`${msg.id}-a-${i}`}
                              type="button"
                              className="bot-act-btn"
                              onClick={() => handleBotAction(act)}
                            >
                              {act.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {botSending && (
                    <div className="bot-msg-bubble bot">
                      <Loader2 size={15} className="spin-icon" />
                    </div>
                  )}
                  <div ref={botScrollRef} />
                </div>

                <form
                  className="bot-input-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskBot();
                  }}
                >
                  <input
                    type="text"
                    className="form-control admin-touch-input"
                    placeholder="Tanya bot (misal: cek tiket JK-..., anggota siap, rating layanan)..."
                    value={botInput}
                    onChange={(e) => setBotInput(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="admin-touch-btn primary compact-btn"
                    disabled={botSending || !botInput.trim()}
                  >
                    <Send size={15} />
                    <span>Kirim</span>
                  </button>
                </form>
              </div>

              {/* Bot Settings & Auto-Reply Customer FAQ */}
              <div className="booking-card saas-panel-card">
                <div className="booking-card-head">
                  <Sparkles size={17} color="#F59E0B" />
                  <span>Pengaturan Bot Layanan Pelanggan</span>
                </div>

                <form onSubmit={handleSaveBotConfig}>
                  <label className="bot-toggle-row">
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                        Aktifkan Auto-Reply Bot di Chat Warga
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748B' }}>
                        Bot otomatis menjawab cek tiket & info layanan di Inbox & Pusat Bantuan
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(botConfigDraft.autoReplyEnabled)}
                      onChange={(e) =>
                        setBotConfigDraft((c) => ({
                          ...c,
                          autoReplyEnabled: e.target.checked,
                        }))
                      }
                    />
                  </label>

                  <div className="form-group">
                    <label className="form-label">Nama Bot</label>
                    <input
                      type="text"
                      className="form-control"
                      value={botConfigDraft.botName || ''}
                      onChange={(e) =>
                        setBotConfigDraft((c) => ({ ...c, botName: e.target.value }))
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Pesan Sambutan Otomatis</label>
                    <textarea
                      rows={3}
                      className="form-control"
                      value={botConfigDraft.welcomeMessage || ''}
                      onChange={(e) =>
                        setBotConfigDraft((c) => ({
                          ...c,
                          welcomeMessage: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <button
                    type="submit"
                    className="admin-touch-btn primary"
                    disabled={busyId === 'bot-cfg'}
                  >
                    {busyId === 'bot-cfg' ? (
                      <Loader2 size={15} className="spin-icon" />
                    ) : (
                      <CheckCircle2 size={15} />
                    )}
                    <span>Simpan Pengaturan Bot</span>
                  </button>
                </form>

                {/* Custom FAQ Rules */}
                <div className="bot-faq-manager">
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
                    Aturan Tanya-Jawab Otomatis ({botConfigDraft.customFaqs?.length || 0})
                  </div>
                  <div className="bot-faq-add-box">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Kata kunci pisah koma (misal: biaya, ongkir, tarif)"
                      value={newFaqKeyword}
                      onChange={(e) => setNewFaqKeyword(e.target.value)}
                    />
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Jawaban otomatis bot..."
                      value={newFaqAnswer}
                      onChange={(e) => setNewFaqAnswer(e.target.value)}
                    />
                    <button
                      type="button"
                      className="admin-touch-btn outline-sm"
                      onClick={handleAddBotFaq}
                    >
                      <Plus size={14} />
                      <span>Tambah Aturan Bot</span>
                    </button>
                  </div>

                  <div className="bot-faq-list">
                    {(botConfigDraft.customFaqs || []).map((faq) => (
                      <div key={faq.id} className="bot-faq-item">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="bot-faq-kw">Kata kunci: {faq.keyword}</div>
                          <div className="bot-faq-ans">{faq.answer}</div>
                        </div>
                        <button
                          type="button"
                          className="tbl-manage-btn danger"
                          aria-label="Hapus aturan bot"
                          onClick={() => handleDeleteBotFaq(faq.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= JASA LAINNYA (CUSTOM REQUESTS) ================= */}
        {nav === 'custom' && (
          <div className="saas-content page-enter">
            <div className="booking-card saas-panel-card">
              <div className="booking-card-head">
                <Sparkles size={17} color="#7C3AED" />
                <span>Permintaan Jasa Lainnya ({customRequests.length})</span>
              </div>

              {customRequests.length === 0 ? (
                <div className="saas-empty-inline">
                  Belum ada pengajuan Jasa Lainnya dari customer.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {customRequests.map((reqItem) => {
                    const draft = customDrafts[reqItem.id] || {};
                    const chosenMemberId =
                      draft.memberId || reqItem.assignedMemberId || readyMembers[0]?.id || '';
                    const chosenMember = members.find((m) => m.id === chosenMemberId);
                    const qPrice =
                      draft.quotedPrice !== undefined
                        ? draft.quotedPrice
                        : reqItem.quotedPrice || '';
                    const eFee =
                      draft.extraFee !== undefined ? draft.extraFee : reqItem.extraFee || '';
                    const aNote =
                      draft.adminNote !== undefined ? draft.adminNote : reqItem.adminNote || '';
                    const totalCost = Number(qPrice || 0) + Number(eFee || 0);

                    return (
                      <div key={reqItem.id} className="booking-card admin-order-card">
                        <div className="admin-card-head-row">
                          <div>
                            <span className="ticket-pill">{reqItem.requestCode}</span>
                            <h3 className="admin-card-title">{reqItem.serviceType}</h3>
                            <div className="admin-card-customer">
                              <strong>{reqItem.customerName}</strong> • WA: {reqItem.customerWa}
                            </div>
                          </div>
                          <span className="package-tag" style={{ marginBottom: 0 }}>
                            {reqItem.status}
                          </span>
                        </div>

                        <div className="admin-order-meta">
                          <div>
                            <MapPin size={14} color="#F59E0B" />
                            <span>{reqItem.address}</span>
                          </div>
                          <div>
                            <Calendar size={14} color="#0B63F6" />
                            <span>
                              {reqItem.scheduleDate}, {reqItem.scheduleTime}
                            </span>
                          </div>
                          <div>
                            <strong>Deskripsi:</strong> {reqItem.description}
                          </div>
                          {reqItem.budgetEstimate && (
                            <div>
                              <strong>Estimasi Anggaran Customer:</strong>{' '}
                              {reqItem.budgetEstimate}
                            </div>
                          )}
                          {reqItem.photoUrl && (
                            <button
                              type="button"
                              className="admin-photo-thumb-btn"
                              onClick={() => setPreviewPhoto(reqItem.photoUrl)}
                            >
                              <img
                                src={reqItem.photoUrl}
                                alt={reqItem.requestCode}
                                className="review-saved-img"
                                style={{ maxHeight: 110 }}
                              />
                            </button>
                          )}
                        </div>

                        <div className="booking-two-col" style={{ marginTop: 10 }}>
                          <div className="form-group">
                            <label className="form-label">Biaya Jasa (Rp)</label>
                            <input
                              type="number"
                              min="0"
                              className="form-control"
                              placeholder="Contoh: 50000"
                              value={qPrice}
                              onChange={(e) =>
                                setCustomDrafts((d) => ({
                                  ...d,
                                  [reqItem.id]: { ...draft, quotedPrice: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Biaya Tambahan (Rp)</label>
                            <input
                              type="number"
                              min="0"
                              className="form-control"
                              placeholder="0"
                              value={eFee}
                              onChange={(e) =>
                                setCustomDrafts((d) => ({
                                  ...d,
                                  [reqItem.id]: { ...draft, extraFee: e.target.value },
                                }))
                              }
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Catatan / Informasi Tambahan Admin</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Tulis catatan atau pertanyaan untuk customer..."
                            value={aNote}
                            onChange={(e) =>
                              setCustomDrafts((d) => ({
                                ...d,
                                [reqItem.id]: { ...draft, adminNote: e.target.value },
                              }))
                            }
                          />
                        </div>

                        {/* Admin Approval Buttons */}
                        <div className="admin-touch-grid" style={{ marginBottom: 10 }}>
                          <button
                            type="button"
                            className="admin-touch-btn whatsapp"
                            disabled={busyId === `cus-${reqItem.id}`}
                            onClick={() =>
                              handleCustomAction(reqItem.id, {
                                action: 'approve',
                                quotedPrice: Number(qPrice || 0),
                                extraFee: Number(eFee || 0),
                                adminNote: aNote,
                              })
                            }
                          >
                            <CheckCircle2 size={15} />
                            <span>SETUJUI PERMINTAAN</span>
                          </button>
                          <button
                            type="button"
                            className="admin-touch-btn outline"
                            disabled={busyId === `cus-${reqItem.id}`}
                            onClick={() =>
                              handleCustomAction(reqItem.id, {
                                action: 'request_info',
                                adminNote: aNote,
                              })
                            }
                          >
                            <span>MINTA INFORMASI TAMBAHAN</span>
                          </button>
                          <button
                            type="button"
                            className="admin-touch-btn danger-outline"
                            disabled={busyId === `cus-${reqItem.id}`}
                            onClick={() =>
                              handleCustomAction(reqItem.id, {
                                action: 'reject',
                                adminNote: aNote,
                              })
                            }
                          >
                            <XCircle size={15} />
                            <span>TOLAK PERMINTAAN</span>
                          </button>
                          <a
                            href={`https://wa.me/${toInternationalWa(reqItem.customerWa)}?text=${encodeURIComponent(
                              `Halo ${reqItem.customerName}, terkait pengajuan Jasa Lainnya (${reqItem.requestCode} - ${reqItem.serviceType}): status ${reqItem.status}${
                                totalCost > 0 ? `, estimasi biaya Rp ${totalCost.toLocaleString('id-ID')}` : ''
                              }.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="admin-touch-btn dark-navy"
                          >
                            <MessageCircle size={15} />
                            <span>Hubungi Customer</span>
                          </a>
                        </div>

                        {/* Assign Member (Only after Admin Approval) */}
                        {reqItem.status !== 'Menunggu Konfirmasi Admin' &&
                          reqItem.status !== 'Ditolak atau Dibatalkan' && (
                            <div className="admin-assigned-box">
                              <div className="assign-picker-stack">
                                <select
                                  className="form-control admin-touch-select"
                                  value={chosenMemberId}
                                  onChange={(e) =>
                                    setCustomDrafts((d) => ({
                                      ...d,
                                      [reqItem.id]: { ...draft, memberId: e.target.value },
                                    }))
                                  }
                                >
                                  {members.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.status_avail === 'siap' ? '🟢' : '🟡'} {m.display_name} —{' '}
                                      {m.specialty} ({m.village})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="admin-touch-btn primary"
                                  disabled={!chosenMemberId || busyId === `cus-${reqItem.id}`}
                                  onClick={() =>
                                    handleCustomAction(reqItem.id, {
                                      action: 'assign',
                                      memberId: chosenMemberId,
                                      quotedPrice: Number(qPrice || 0),
                                      extraFee: Number(eFee || 0),
                                      adminNote: aNote,
                                    })
                                  }
                                >
                                  <UserCheck size={15} />
                                  <span>KONFIRMASI & TUGASKAN</span>
                                </button>
                              </div>

                              {chosenMember && (
                                <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                  <a
                                    href={`https://wa.me/${toInternationalWa(
                                      chosenMember.phone
                                    )}?text=${encodeURIComponent(
                                      `TUGAS JASA LAINNYA — JASA KARTA\nKode: ${reqItem.requestCode}\nLayanan: ${reqItem.serviceType}\nCustomer: ${reqItem.customerName}\nLokasi: ${reqItem.address}\nJadwal: ${reqItem.scheduleDate}, ${reqItem.scheduleTime}\nBiaya: Rp ${totalCost.toLocaleString('id-ID')}\nMohon konfirmasi kesediaan Anda.`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="wa-mini-btn"
                                  >
                                    <MessageCircle size={14} />
                                    <span>Kirim ke WA Petugas ({chosenMember.display_name})</span>
                                  </a>
                                  {reqItem.status !== 'Selesai' && (
                                    <button
                                      type="button"
                                      className="tbl-manage-btn"
                                      onClick={() =>
                                        handleCustomAction(reqItem.id, {
                                          status:
                                            reqItem.status === 'Sedang Dikerjakan'
                                              ? 'Selesai'
                                              : 'Sedang Dikerjakan',
                                        })
                                      }
                                    >
                                      <span>
                                        {reqItem.status === 'Sedang Dikerjakan'
                                          ? 'Tandai Selesai'
                                          : 'Mulai Sedang Dikerjakan'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= PEMBAYARAN & KEUANGAN ================= */}
        {nav === 'payments' && (
          <div className="saas-content page-enter">
            {/* Financial Report Summary */}
            <div className="saas-kpi-grid" style={{ marginBottom: 14 }}>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#0C2F75' }}>
                  {financeSummary.totalTransactions}
                </div>
                <div className="saas-kpi-lbl">Total Transaksi</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#0B63F6' }}>
                  Rp {Number(financeSummary.qrisTotal || 0).toLocaleString('id-ID')}
                </div>
                <div className="saas-kpi-lbl">Total Pembayaran QRIS</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#16A34A' }}>
                  Rp {Number(financeSummary.cashTotal || 0).toLocaleString('id-ID')}
                </div>
                <div className="saas-kpi-lbl">Total Pembayaran CASH</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#059669' }}>
                  Rp {Number(financeSummary.totalRevenue || 0).toLocaleString('id-ID')}
                </div>
                <div className="saas-kpi-lbl">Total Pendapatan (Lunas)</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#D97706' }}>
                  {financeSummary.unverifiedCount}
                </div>
                <div className="saas-kpi-lbl">Belum Diverifikasi</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#DC2626' }}>
                  {financeSummary.rejectedCount}
                </div>
                <div className="saas-kpi-lbl">Pembayaran Ditolak</div>
              </div>
            </div>

            {/* Official QRIS & Payment Settings */}
            <form
              className="booking-card saas-panel-card"
              style={{ marginBottom: 14 }}
              onSubmit={handleSavePaymentConfig}
            >
              <div className="booking-card-head">
                <QrCode size={17} color="#0C2F75" />
                <span>Pengaturan Pembayaran Resmi (QRIS & CASH)</span>
              </div>

              <div className="booking-two-col">
                <div className="form-group">
                  <label className="form-label">Nama Merchant QRIS</label>
                  <input
                    type="text"
                    className="form-control"
                    value={payConfigDraft.merchantName || ''}
                    onChange={(e) =>
                      setPayConfigDraft((c) => ({ ...c, merchantName: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Upload / Ubah Gambar QRIS Resmi</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="admin-touch-btn outline-sm"
                      onClick={() => qrisFileRef.current?.click()}
                    >
                      <ImagePlus size={14} />
                      <span>
                        {payConfigDraft.qrisImageUrl
                          ? 'Ganti Gambar QRIS'
                          : 'Upload Gambar QRIS'}
                      </span>
                    </button>
                    {payConfigDraft.qrisImageUrl && (
                      <button
                        type="button"
                        className="tbl-manage-btn"
                        onClick={() => setPreviewPhoto(payConfigDraft.qrisImageUrl)}
                      >
                        Lihat QRIS
                      </button>
                    )}
                    <input
                      ref={qrisFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQrisUpload}
                      style={{ display: 'none' }}
                    />
                  </div>
                </div>
              </div>

              <div className="booking-two-col">
                <label className="bot-toggle-row">
                  <span style={{ fontSize: 13, fontWeight: 700 }}>Aktifkan Metode QRIS</span>
                  <input
                    type="checkbox"
                    checked={Boolean(payConfigDraft.qrisEnabled)}
                    onChange={(e) =>
                      setPayConfigDraft((c) => ({ ...c, qrisEnabled: e.target.checked }))
                    }
                  />
                </label>
                <label className="bot-toggle-row">
                  <span style={{ fontSize: 13, fontWeight: 700 }}>Aktifkan Metode CASH</span>
                  <input
                    type="checkbox"
                    checked={Boolean(payConfigDraft.cashEnabled)}
                    onChange={(e) =>
                      setPayConfigDraft((c) => ({ ...c, cashEnabled: e.target.checked }))
                    }
                  />
                </label>
              </div>

              <button
                type="submit"
                className="admin-touch-btn primary compact-btn"
                disabled={busyId === 'pay-cfg'}
              >
                <CheckCircle2 size={15} />
                <span>Simpan Pengaturan Pembayaran</span>
              </button>
            </form>

            {/* Pengaturan WhatsApp Admin Resmi & Akurasi GPS */}
            {(() => {
              const digits = String(waConfigDraft.officialAdminWa || '').replace(/\D/g, '');
              let normalizedWa = digits;
              if (normalizedWa.startsWith('0')) {
                normalizedWa = '62' + normalizedWa.slice(1);
              } else if (normalizedWa && !normalizedWa.startsWith('62')) {
                normalizedWa = '62' + normalizedWa;
              }
              if (normalizedWa.startsWith('620')) {
                normalizedWa = '62' + normalizedWa.slice(2).replace(/^0+/, '');
              }
              const waValid = /^62[1-9][0-9]{7,13}$/.test(normalizedWa);

              const handleSaveWaConfig = async (e) => {
                e.preventDefault();
                if (!waValid) {
                  onToastRef.current?.(
                    'Nomor WhatsApp Admin tidak valid. Gunakan format 6285199324870 atau 085199324870 (tanpa angka 0 setelah 62).'
                  );
                  return;
                }
                setBusyId('wa-cfg');
                try {
                  const res = await api.updateWhatsappConfig({
                    officialAdminWa: normalizedWa,
                    officialAdminName: waConfigDraft.officialAdminName,
                    gpsMaxAccuracyMeters: Number(waConfigDraft.gpsMaxAccuracyMeters || 150),
                  });
                  if (res?.whatsappConfig) {
                    setWaConfigDraft({
                      officialAdminWa: res.whatsappConfig.officialAdminWa,
                      officialAdminName: res.whatsappConfig.officialAdminName,
                      gpsMaxAccuracyMeters: res.whatsappConfig.gpsMaxAccuracyMeters,
                    });
                  }
                  if (res?.dutyAdmins) {
                    setDashboard((prev) => (prev ? { ...prev, dutyAdmins: res.dutyAdmins } : prev));
                  }
                  onToastRef.current?.('Pengaturan WhatsApp Admin Resmi & GPS tersimpan & tersinkron.');
                  await fetchDashboard();
                  onDataChanged?.();
                } catch (err) {
                  onToastRef.current?.(err.message || 'Gagal menyimpan pengaturan WhatsApp.');
                } finally {
                  setBusyId('');
                }
              };

              return (
                <form className="booking-card" onSubmit={handleSaveWaConfig}>
                  <div className="booking-card-head">
                    <Phone size={17} color="#0C2F75" />
                    <span>Pengaturan WhatsApp Admin Resmi & Akurasi GPS</span>
                  </div>

                  <div className="booking-two-col">
                    <div className="form-group">
                      <label className="form-label">
                        Nomor WhatsApp Admin Resmi (Format 62...)
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="6285199324870"
                        value={waConfigDraft.officialAdminWa || ''}
                        onChange={(e) =>
                          setWaConfigDraft((c) => ({ ...c, officialAdminWa: e.target.value }))
                        }
                      />
                      {!waValid ? (
                        <div className="field-error" style={{ marginTop: 4 }}>
                          Nomor tidak valid. Contoh benar: 6285199324870 (tanpa 0 setelah 62).
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: '#15803D', marginTop: 4 }}>
                          Format valid: https://wa.me/{normalizedWa}
                        </div>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        Nama Admin Resmi & Batas Akurasi GPS (meter)
                      </label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Admin Resmi JASKAR"
                          value={waConfigDraft.officialAdminName || ''}
                          onChange={(e) =>
                            setWaConfigDraft((c) => ({ ...c, officialAdminName: e.target.value }))
                          }
                        />
                        <input
                          type="number"
                          min={10}
                          max={2000}
                          className="form-control"
                          style={{ maxWidth: 110 }}
                          title="Batas maksimal akurasi GPS (meter)"
                          value={waConfigDraft.gpsMaxAccuracyMeters ?? 150}
                          onChange={(e) =>
                            setWaConfigDraft((c) => ({
                              ...c,
                              gpsMaxAccuracyMeters: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      className="admin-touch-btn primary compact-btn"
                      disabled={busyId === 'wa-cfg' || !waValid}
                    >
                      <CheckCircle2 size={15} />
                      <span>Simpan Pengaturan WhatsApp & GPS</span>
                    </button>

                    <a
                      href={
                        waValid
                          ? `https://wa.me/${normalizedWa}?text=${encodeURIComponent(
                              'Halo Admin Resmi JASKAR, ini adalah uji koneksi WhatsApp dari Dashboard Admin JASA KARTA.'
                            )}`
                          : '#'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-touch-btn outline-sm"
                      style={{
                        textDecoration: 'none',
                        pointerEvents: waValid ? 'auto' : 'none',
                        opacity: waValid ? 1 : 0.5,
                      }}
                    >
                      <MessageCircle size={15} />
                      <span>Uji Koneksi WhatsApp</span>
                    </a>
                  </div>
                </form>
              );
            })()}

            {/* Filter & Export Financial Report */}
            <div className="booking-card saas-toolbar-card">
              <div className="admin-filter-row" style={{ alignItems: 'center' }}>
                <select
                  className="form-control admin-filter-select"
                  style={{ width: 'auto', minWidth: 160 }}
                  value={payMethodFilter}
                  onChange={(e) => setPayMethodFilter(e.target.value)}
                >
                  <option value="Semua">Semua Metode</option>
                  <option value="QRIS">QRIS</option>
                  <option value="CASH">CASH (Tunai)</option>
                </select>
                <label className="catalog-search-box admin-date-picker">
                  <Calendar size={15} color="#64748B" />
                  <input
                    type="date"
                    value={payDateFilter}
                    onChange={(e) => setPayDateFilter(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="admin-touch-btn primary compact-btn"
                  onClick={handleExportFinanceCsv}
                >
                  <Download size={14} />
                  <span>Export Excel (CSV)</span>
                </button>
                <button
                  type="button"
                  className="admin-touch-btn outline-sm"
                  onClick={() => window.print()}
                >
                  <span>Cetak / PDF</span>
                </button>
              </div>
            </div>

            {/* Payments Verification List */}
            <div className="booking-card saas-panel-card">
              <div className="booking-card-head">
                <ShieldCheck size={17} color="#16A34A" />
                <span>Verifikasi Pembayaran & Riwayat Transaksi ({filteredPayments.length})</span>
              </div>

              {filteredPayments.length === 0 ? (
                <div className="saas-empty-inline">
                  Belum ada transaksi pembayaran sesuai filter.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredPayments.map((pay) => (
                    <div key={pay.id} className="srv-entry-item">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="srv-entry-top">
                          <span className="ticket-pill">{pay.tx_code}</span>
                          <strong>{pay.ref_code}</strong>
                          <span className="package-tag" style={{ marginBottom: 0 }}>
                            {pay.method}
                          </span>
                          <span
                            className="package-tag"
                            style={{
                              marginBottom: 0,
                              background:
                                pay.status === 'Lunas'
                                  ? '#DCFCE7'
                                  : pay.status === 'Pembayaran Ditolak'
                                  ? '#FEE2E2'
                                  : '#FEF3C7',
                              color:
                                pay.status === 'Lunas'
                                  ? '#15803D'
                                  : pay.status === 'Pembayaran Ditolak'
                                  ? '#B91C1C'
                                  : '#B45309',
                            }}
                          >
                            {pay.status}
                          </span>
                        </div>

                        <div className="srv-entry-meta">
                          <strong>{pay.customer_name}</strong> ({pay.customer_wa || '-'}) •{' '}
                          {pay.service_name} • Nominal:{' '}
                          <strong>
                            Rp {Number(pay.total_amount || pay.paid_nominal || 0).toLocaleString('id-ID')}
                          </strong>{' '}
                          • {formatDateTimeId(pay.created_at)}
                        </div>
                        {pay.admin_note && (
                          <div className="srv-entry-comment">Catatan: {pay.admin_note}</div>
                        )}
                        {pay.proof_url && (
                          <button
                            type="button"
                            className="admin-photo-thumb-btn"
                            style={{ marginTop: 6 }}
                            onClick={() => setPreviewPhoto(pay.proof_url)}
                          >
                            <img
                              src={pay.proof_url}
                              alt={`Bukti ${pay.tx_code}`}
                              className="review-saved-img"
                              style={{ maxHeight: 90 }}
                            />
                          </button>
                        )}
                      </div>

                      <div className="srv-entry-actions" style={{ flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="admin-touch-btn whatsapp compact-btn"
                          disabled={busyId === `pay-${pay.id}` || pay.status === 'Lunas'}
                          onClick={() => handleVerifyPayment(pay.id, 'approve')}
                        >
                          <CheckCircle2 size={14} />
                          <span>VERIFIKASI & SETUJUI</span>
                        </button>
                        <button
                          type="button"
                          className="admin-touch-btn danger-outline compact-btn"
                          disabled={busyId === `pay-${pay.id}`}
                          onClick={() =>
                            handleVerifyPayment(
                              pay.id,
                              'reject',
                              'Bukti transfer tidak valid atau nominal tidak sesuai.'
                            )
                          }
                        >
                          <span>TOLAK BUKTI PEMBAYARAN</span>
                        </button>
                        {pay.customer_wa && (
                          <a
                            href={`https://wa.me/${toInternationalWa(pay.customer_wa)}?text=${encodeURIComponent(
                              `Halo ${pay.customer_name}, terkait pembayaran ${pay.tx_code} (${pay.ref_code}) sebesar Rp ${Number(pay.total_amount || 0).toLocaleString('id-ID')} status saat ini: ${pay.status}.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tbl-manage-btn"
                          >
                            <MessageCircle size={13} />
                            <span>HUBUNGI CUSTOMER</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= JASKAR PULSA (PPOB) ================= */}
        {nav === 'pulsa' && (
          <div className="saas-content page-enter">
            <div className="saas-kpi-grid" style={{ marginBottom: 14 }}>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#0C2F75' }}>
                  {ppobSummary.totalTx}
                </div>
                <div className="saas-kpi-lbl">Total Transaksi PPOB</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#D97706' }}>
                  {ppobSummary.pendingCount}
                </div>
                <div className="saas-kpi-lbl">Perlu Verifikasi / Proses</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#0B63F6' }}>
                  Rp {Number(ppobSummary.totalOmzet || 0).toLocaleString('id-ID')}
                </div>
                <div className="saas-kpi-lbl">Omzet Berhasil</div>
              </div>
              <div className="saas-kpi-card">
                <div className="saas-kpi-val" style={{ color: '#16A34A' }}>
                  Rp {Number(ppobSummary.totalMargin || 0).toLocaleString('id-ID')}
                </div>
                <div className="saas-kpi-lbl">Keuntungan / Margin</div>
              </div>
            </div>

            <div className="booking-card saas-panel-card">
              <div className="booking-card-head">
                <Smartphone size={17} color="#0B63F6" />
                <span>Daftar Transaksi JASKAR PULSA ({ppobTransactions.length})</span>
              </div>
              {ppobTransactions.length === 0 ? (
                <div className="saas-empty-inline">
                  Belum ada transaksi pulsa, paket data, token PLN, atau voucher game.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {ppobTransactions.map((tx) => (
                    <div key={tx.id} className="srv-entry-item">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="srv-entry-top">
                          <span className="ticket-pill">{tx.tx_code}</span>
                          <strong>{tx.product_name}</strong>
                          <span className="package-tag" style={{ marginBottom: 0 }}>
                            {tx.status}
                          </span>
                        </div>
                        <div className="srv-entry-meta">
                          {tx.operator} • Tujuan: <strong>{tx.target_number}</strong> • Bayar:{' '}
                          <strong>Rp {Number(tx.sell_price || 0).toLocaleString('id-ID')}</strong> ({tx.payment_method}) • Margin: Rp{' '}
                          {Number(tx.margin || 0).toLocaleString('id-ID')}
                        </div>
                      </div>

                      <div className="srv-entry-actions" style={{ flexWrap: 'wrap' }}>
                        <select
                          aria-label={`Status transaksi ${tx.tx_code}`}
                          className="form-control"
                          style={{ width: 'auto', minHeight: 38, fontSize: 12 }}
                          disabled={busyId === `ppob-${tx.id}`}
                          value={tx.status}
                          onChange={(e) => handleUpdatePpobStatus(tx.id, e.target.value)}
                        >
                          {[
                            'Menunggu Pembayaran',
                            'Menunggu Konfirmasi',
                            'Sedang Diproses',
                            'Berhasil',
                            'Gagal',
                            'Refund',
                          ].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TRACKING PESANAN (5-STAGE LIVE) ================= */}
        {nav === 'tracking' && (
          <div className="saas-content page-enter">
            <div className="booking-card saas-toolbar-card">
              <label className="catalog-search-box" style={{ height: 42 }}>
                <Search size={16} color="#64748B" />
                <input
                  type="text"
                  value={trackingSearch}
                  onChange={(e) => setTrackingSearch(e.target.value)}
                  placeholder="Cari kode booking (JK-...), nama pelanggan, atau driver..."
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {orders
                .filter((o) => {
                  const q = trackingSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    o.ticketCode.toLowerCase().includes(q) ||
                    o.customerName.toLowerCase().includes(q) ||
                    String(o.assignedMemberName || '').toLowerCase().includes(q)
                  );
                })
                .map((ord) => {
                  const draft = trackingDrafts[ord.id] || {};
                  const nextStatus = draft.status ?? ord.status;
                  const nextDriverId =
                    draft.driverId !== undefined
                      ? draft.driverId
                      : ord.assignedMemberId || '';
                  const nextVehicle =
                    draft.vehicleNumber !== undefined
                      ? draft.vehicleNumber
                      : ord.vehicleNumber || '';
                  const nextTripNote =
                    draft.tripNote !== undefined ? draft.tripNote : ord.tripNote || '';

                  return (
                    <div key={ord.id} className="booking-card admin-order-card">
                      <div className="admin-card-head-row">
                        <div>
                          <span className="ticket-pill">{ord.ticketCode}</span>
                          <h3 className="admin-card-title">
                            {ord.serviceName || ord.packageLabel} — {ord.packageLabel}
                          </h3>
                          <div className="admin-card-customer">
                            <strong>{ord.customerName}</strong> • {ord.village} — {ord.address}
                            {ord.destination ? ` → Tujuan: ${ord.destination}` : ''}
                          </div>
                        </div>
                        <span className={getStatusClass(ord.status)}>{ord.status}</span>
                      </div>

                      <div className="booking-two-col" style={{ marginTop: 8 }}>
                        <div className="form-group">
                          <label className="form-label">Tahapan Status Tracking</label>
                          <select
                            className="form-control"
                            value={nextStatus}
                            onChange={(e) =>
                              setTrackingDrafts((d) => ({
                                ...d,
                                [ord.id]: { ...draft, status: e.target.value },
                              }))
                            }
                          >
                            {[
                              'Menunggu Konfirmasi',
                              'Pesanan Diterima',
                              'Driver Menuju Lokasi',
                              'Dalam Perjalanan',
                              'Selesai',
                              'Dibatalkan',
                            ].map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Tentukan Driver / Petugas</label>
                          <select
                            className="form-control"
                            value={nextDriverId}
                            onChange={(e) =>
                              setTrackingDrafts((d) => ({
                                ...d,
                                [ord.id]: { ...draft, driverId: e.target.value },
                              }))
                            }
                          >
                            <option value="">-- Belum ditentukan --</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.status_avail === 'siap' ? '🟢' : '🟡'} {m.display_name} ({m.phone})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Nomor Kendaraan (Opsional)</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Contoh: D 1234 ABC"
                            value={nextVehicle}
                            onChange={(e) =>
                              setTrackingDrafts((d) => ({
                                ...d,
                                [ord.id]: { ...draft, vehicleNumber: e.target.value },
                              }))
                            }
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Catatan Perjalanan</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Contoh: Driver menuju titik jemput / menuju RS..."
                            value={nextTripNote}
                            onChange={(e) =>
                              setTrackingDrafts((d) => ({
                                ...d,
                                [ord.id]: { ...draft, tripNote: e.target.value },
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                        <button
                          type="button"
                          className="admin-touch-btn primary compact-btn"
                          disabled={busyId === `trk-${ord.id}`}
                          onClick={async () => {
                            setBusyId(`trk-${ord.id}`);
                            try {
                              await api.updateOrderStatus(ord.id, {
                                status: nextStatus,
                                driverId: nextDriverId || undefined,
                                vehicleNumber: nextVehicle,
                                tripNote: nextTripNote,
                              });
                              onToast?.(
                                `Tracking ${ord.ticketCode} diperbarui ke ${nextStatus}.`
                              );
                              await fetchDashboard();
                              onDataChanged?.();
                            } catch (err) {
                              onToast?.(err.message);
                            } finally {
                              setBusyId('');
                            }
                          }}
                        >
                          {busyId === `trk-${ord.id}` ? (
                            <Loader2 size={15} className="spin-icon" />
                          ) : (
                            <CheckCircle2 size={15} />
                          )}
                          <span>Simpan & Perbarui Tracking</span>
                        </button>
                      </div>

                      {ord.history?.length > 0 && (
                        <div className="drawer-history-list" style={{ marginTop: 10 }}>
                          {ord.history.slice(-4).map((h) => (
                            <div key={h.id} className="drawer-history-item">
                              <div className="drawer-history-head">
                                <strong>{h.status}</strong>
                                <span>{formatDateTimeId(h.created_at)}</span>
                              </div>
                              {h.note && <div className="drawer-history-note">{h.note}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ================= LOGS & BACKUP ================= */}
        {nav === 'logs' && (
          <div className="saas-content page-enter">
            <div className="booking-card saas-panel-card">
              <div className="saas-panel-head-row" style={{ marginBottom: 14 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    Riwayat Aktivitas Admin
                  </div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    Mencatat seluruh pembaruan status, penugasan anggota, dan moderasi ulasan
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-touch-btn primary compact-btn"
                  onClick={handleBackup}
                >
                  <DatabaseBackup size={15} />
                  <span>Backup SQLite</span>
                </button>
              </div>
              <div className="admin-logs-list">
                {(dashboard?.activityLogs || []).map((log) => (
                  <div key={log.id} className="admin-log-item">
                    <div className="admin-log-main">
                      <span className="admin-log-actor">{log.actor_name}</span>
                      <span className="admin-log-action">{log.action}</span>
                      {log.target_ticket && (
                        <span className="ticket-pill">{log.target_ticket}</span>
                      )}
                    </div>
                    <div className="admin-log-detail">{log.detail}</div>
                    <div className="admin-log-time">
                      {formatDateTimeId(log.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= SLIDE-OVER ORDER DETAIL & WORKFLOW DRAWER ================= */}
      {activeOrder && (
        <div
          className="order-drawer-overlay"
          onClick={() => setActiveOrderId(null)}
          role="presentation"
        >
          <div
            className="order-drawer-panel"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Detail pesanan ${activeOrder.ticketCode}`}
          >
            <div className="order-drawer-header">
              <div>
                <div className="saas-topbar-eyebrow">KELOLA PESANAN</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                  <span className="ticket-pill">{activeOrder.ticketCode}</span>
                  <span className={getStatusClass(activeOrder.status)}>
                    {activeOrder.status}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="order-drawer-close"
                onClick={() => setActiveOrderId(null)}
                aria-label="Tutup detail pesanan"
              >
                <X size={18} />
              </button>
            </div>

            <div className="order-drawer-body">
              {/* 7-Stage Visual Timeline */}
              <section className="drawer-section">
                <h3 className="drawer-sec-title">
                  Alur 7 Tahap Proses Layanan
                </h3>
                {activeOrder.status === 'Dibatalkan' ? (
                  <div className="form-alert-banner">
                    Pesanan ini berstatus <strong>Dibatalkan</strong>.
                  </div>
                ) : (
                  <div className="drawer-stepper">
                    {TRACKING_STAGES.map((stage, idx) => {
                      const currentIdx = getOrderStageIndex(activeOrder);
                      const isDone = idx <= currentIdx;
                      const isCurrent = idx === currentIdx;
                      return (
                        <div
                          key={stage}
                          className={`drawer-step ${isDone ? 'done' : ''} ${
                            isCurrent ? 'current' : ''
                          }`}
                        >
                          <div className="drawer-step-dot">
                            {isDone ? <CheckCircle2 size={13} /> : idx + 1}
                          </div>
                          <span>{stage}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* JASKAR DRIVER Assignment (Mode 1 Nearest / Mode 2 Willing) */}
              <section className="drawer-section">
                <AdminOrderDriverAssignPanel
                  order={activeOrder}
                  onAssigned={() => {
                    fetchDashboard();
                    onDataChanged?.();
                  }}
                  onToast={onToast}
                />
              </section>

              {/* Customer & Order Info */}
              <section className="drawer-section">
                <h3 className="drawer-sec-title">
                  Informasi Pelanggan & Kebutuhan
                </h3>
                <div className="drawer-info-card">
                  <div className="drawer-info-title">
                    {activeOrder.packageLabel}
                  </div>
                  <div className="admin-order-meta" style={{ marginTop: 6 }}>
                    <div>
                      <ShieldCheck size={14} color="#0C2F75" />
                      <span>
                        <strong>{activeOrder.customerName}</strong> • WA:{' '}
                        {activeOrder.customerWa}
                      </span>
                    </div>
                    <div>
                      <MapPin size={14} color="#F59E0B" />
                      <span>
                        Jemput: {activeOrder.village} — {activeOrder.address}
                      </span>
                    </div>
                    {activeOrder.destination && (
                      <div>
                        <Navigation size={14} color="#0B63F6" />
                        <span>
                          <strong>Tujuan Pengantaran:</strong>{' '}
                          {activeOrder.destination}
                        </span>
                      </div>
                    )}
                    {activeOrder.adminName && (
                      <div>
                        <ShieldCheck size={14} color="#059669" />
                        <span>
                          <strong>Admin Penanggung Jawab:</strong>{' '}
                          {activeOrder.adminName}
                        </span>
                      </div>
                    )}
                    <div>
                      <Calendar size={14} color="#0B63F6" />
                      <span>
                        {activeOrder.scheduleDate}, {activeOrder.scheduleTime}{' '}
                        WIB
                      </span>
                    </div>
                    <div>
                      <strong>Keperluan:</strong> {activeOrder.description}
                    </div>
                    {activeOrder.notes && (
                      <div>
                        <strong>Catatan Customer:</strong> {activeOrder.notes}
                      </div>
                    )}
                  </div>
                  {activeOrder.photoUrl && (
                    <button
                      type="button"
                      className="admin-photo-thumb-btn"
                      style={{ marginTop: 8 }}
                      onClick={() => setPreviewPhoto(activeOrder.photoUrl)}
                    >
                      <img
                        src={activeOrder.photoUrl}
                        alt={activeOrder.ticketCode}
                        className="review-saved-img"
                        style={{ maxHeight: 140 }}
                      />
                    </button>
                  )}

                  <div className="admin-touch-grid" style={{ marginTop: 10 }}>
                    {toInternationalWa(activeOrder.customerWa) && (
                      <a
                        href={buildCustomerWaUrl(activeOrder)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-touch-btn whatsapp"
                      >
                        <MessageCircle size={16} />
                        <span>Konfirmasi Customer (WA)</span>
                      </a>
                    )}
                    {activeOrder.assignedMemberPhone && (
                      <a
                        href={buildMemberWaUrl(activeOrder)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-touch-btn dark-navy"
                      >
                        <Phone size={15} />
                        <span>Hubungi Anggota (WA)</span>
                      </a>
                    )}
                  </div>
                </div>
              </section>

              {/* Pencarian & Penugasan Anggota */}
              <section className="drawer-section">
                <h3 className="drawer-sec-title">
                  Pencarian & Penugasan Anggota
                </h3>
                <div className="drawer-info-card">
                  {activeOrder.assignedMemberName && (
                    <div className="admin-assigned-badge" style={{ marginBottom: 10 }}>
                      <strong>Petugas Ditugaskan:</strong>{' '}
                      {activeOrder.assignedMemberName} (
                      {activeOrder.assignedMemberUnit} •{' '}
                      {activeOrder.assignedMemberPhone})
                    </div>
                  )}

                  {activeOrder.willingnessRequests?.length > 0 && (
                    <div className="drawer-willingness-box">
                      <div className="drawer-mini-label">
                        Status Permintaan Kesediaan Anggota:
                      </div>
                      <div className="drawer-willingness-chips">
                        {activeOrder.willingnessRequests.map((w) => (
                          <span
                            key={w.member_id}
                            className={`resp-badge ${
                              w.response === 'bersedia'
                                ? 'avail-siap'
                                : w.response === 'tidak_bersedia'
                                ? 'declined'
                                : 'pending'
                            }`}
                          >
                            {w.display_name}: {w.response}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeOrder.status !== 'Selesai' &&
                    activeOrder.status !== 'Dibatalkan' && (
                      <>
                        {(activeOrder.status === 'Permintaan Masuk' ||
                          activeOrder.status === 'Menunggu Konfirmasi' ||
                          activeOrder.status === 'Pesanan Masuk') && (
                          <button
                            type="button"
                            className="admin-touch-btn primary"
                            style={{ marginBottom: 10 }}
                            disabled={busyId === `req-${activeOrder.id}`}
                            onClick={() => handleRequestMembers(activeOrder.id)}
                          >
                            {busyId === `req-${activeOrder.id}` ? (
                              <Loader2 size={16} className="spin-icon" />
                            ) : (
                              <Users size={16} />
                            )}
                            <span>Terima & Cari Anggota Tersedia</span>
                          </button>
                        )}

                        <label
                          className="catalog-search-box"
                          style={{ height: 40, marginBottom: 8 }}
                        >
                          <Search size={14} color="#64748B" />
                          <input
                            type="text"
                            value={drawerMemberQuery}
                            onChange={(e) =>
                              setDrawerMemberQuery(e.target.value)
                            }
                            placeholder="Cari anggota siap (nama / keahlian / desa)..."
                          />
                        </label>

                        <div className="assign-picker-stack">
                          <select
                            className="form-control admin-touch-select"
                            value={
                              selectedMemberMap[activeOrder.id] ||
                              drawerFilteredReadyMembers[0]?.id ||
                              ''
                            }
                            onChange={(e) =>
                              setSelectedMemberMap((m) => ({
                                ...m,
                                [activeOrder.id]: e.target.value,
                              }))
                            }
                          >
                            {drawerFilteredReadyMembers.length === 0 && (
                              <option value="">
                                Tidak ada anggota Siap Bertugas yang cocok
                              </option>
                            )}
                            {drawerFilteredReadyMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                🟢 {m.display_name} — {m.specialty} ({m.village})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="admin-touch-btn navy"
                            disabled={
                              !drawerFilteredReadyMembers.length ||
                              busyId === `asg-${activeOrder.id}`
                            }
                            onClick={() =>
                              handleAssignMember(
                                activeOrder.id,
                                selectedMemberMap[activeOrder.id] ||
                                  drawerFilteredReadyMembers[0]?.id
                              )
                            }
                          >
                            {busyId === `asg-${activeOrder.id}` ? (
                              <Loader2 size={16} className="spin-icon" />
                            ) : (
                              <UserCheck size={16} />
                            )}
                            <span>Tugaskan Anggota</span>
                          </button>
                        </div>
                      </>
                    )}
                </div>
              </section>

              {/* Status Controls */}
              {activeOrder.status !== 'Dibatalkan' && (
                <section className="drawer-section">
                  <h3 className="drawer-sec-title">Kontrol Pengerjaan</h3>
                  <div className="admin-touch-grid">
                    {activeOrder.status === 'Anggota Ditugaskan' && (
                      <button
                        type="button"
                        className="admin-touch-btn primary"
                        disabled={busyId === `st-${activeOrder.id}`}
                        onClick={() =>
                          handleStatusChange(activeOrder.id, 'Sedang Diproses')
                        }
                      >
                        <Send size={15} />
                        <span>Mulai Sedang Diproses</span>
                      </button>
                    )}
                    {activeOrder.status === 'Sedang Diproses' && (
                      <button
                        type="button"
                        className="admin-touch-btn whatsapp"
                        disabled={busyId === `st-${activeOrder.id}`}
                        onClick={() =>
                          handleStatusChange(activeOrder.id, 'Selesai')
                        }
                      >
                        <CheckCircle2 size={16} />
                        <span>Tandai Selesai</span>
                      </button>
                    )}
                    {activeOrder.status !== 'Selesai' && (
                      <button
                        type="button"
                        className="admin-touch-btn danger-outline"
                        disabled={busyId === `st-${activeOrder.id}`}
                        onClick={() =>
                          handleStatusChange(activeOrder.id, 'Dibatalkan')
                        }
                      >
                        <XCircle size={15} />
                        <span>Batalkan Pesanan</span>
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Customer Review / Penilaian */}
              <section className="drawer-section">
                <h3 className="drawer-sec-title">Penilaian Customer</h3>
                {activeOrder.review ? (
                  <div className="drawer-info-card">
                    <div className="admin-review-stars">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={16}
                          color="#F59E0B"
                          fill={
                            s <= activeOrder.review.rating ? '#F59E0B' : 'none'
                          }
                        />
                      ))}
                      <span className="admin-review-score">
                        {activeOrder.review.rating}.0
                      </span>
                    </div>
                    {activeOrder.review.comment && (
                      <blockquote className="admin-review-quote">
                        &ldquo;{activeOrder.review.comment}&rdquo;
                      </blockquote>
                    )}
                    {activeOrder.review.feedback && (
                      <p className="admin-review-feedback">
                        Masukan: {activeOrder.review.feedback}
                      </p>
                    )}
                    {activeOrder.review.photo_url && (
                      <button
                        type="button"
                        className="admin-photo-thumb-btn"
                        onClick={() =>
                          setPreviewPhoto(activeOrder.review.photo_url)
                        }
                      >
                        <img
                          src={activeOrder.review.photo_url}
                          alt="Dokumentasi ulasan"
                          className="review-saved-img"
                          style={{ maxHeight: 120 }}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      className="saas-text-link"
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        setRevTicketSearch(activeOrder.ticketCode);
                        setActiveOrderId(null);
                        setNav('reviews');
                      }}
                    >
                      <span>Kelola & Balas di Tab Rating & Ulasan</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="saas-empty-inline">
                    {activeOrder.status === 'Selesai'
                      ? 'Menunggu pelanggan mengisi rating & ulasan.'
                      : 'Penilaian tersedia setelah pesanan diselesaikan.'}
                  </div>
                )}
              </section>

              {/* Internal Notes */}
              <section className="drawer-section">
                <h3 className="drawer-sec-title">Catatan Internal Admin</h3>
                <div className="internal-note-row" style={{ marginTop: 0 }}>
                  <input
                    type="text"
                    className="form-control admin-touch-input"
                    placeholder="Tambahkan catatan internal..."
                    value={
                      internalDrafts[activeOrder.id] !== undefined
                        ? internalDrafts[activeOrder.id]
                        : activeOrder.internalNotes || ''
                    }
                    onChange={(e) =>
                      setInternalDrafts((d) => ({
                        ...d,
                        [activeOrder.id]: e.target.value,
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="admin-touch-btn outline-sm"
                    disabled={busyId === `note-${activeOrder.id}`}
                    onClick={() => handleSaveInternalNote(activeOrder.id)}
                  >
                    Simpan Catatan
                  </button>
                </div>
              </section>

              {/* Status History */}
              {activeOrder.history?.length > 0 && (
                <section className="drawer-section">
                  <h3 className="drawer-sec-title">Riwayat Perubahan Status</h3>
                  <div className="drawer-history-list">
                    {activeOrder.history.map((h) => (
                      <div key={h.id} className="drawer-history-item">
                        <div className="drawer-history-head">
                          <strong>{h.status}</strong>
                          <span>{formatDateTimeId(h.created_at)}</span>
                        </div>
                        {h.note && (
                          <div className="drawer-history-note">{h.note}</div>
                        )}
                        <div className="drawer-history-actor">
                          Oleh: {h.actor_name}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Lightbox */}
      {previewPhoto && (
        <div
          className="photo-lightbox-overlay"
          onClick={() => setPreviewPhoto(null)}
          role="presentation"
        >
          <button
            type="button"
            className="photo-lightbox-close"
            onClick={() => setPreviewPhoto(null)}
            aria-label="Tutup pratinjau foto"
          >
            <X size={20} />
          </button>
          <img
            src={previewPhoto}
            alt="Pratinjau lampiran"
            className="photo-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Floating Admin Bot Assistant (Accessible on every tab, HP & PC) */}
      {nav !== 'bot' && (
        <div className="admin-bot-floating-wrap">
          {botDrawerOpen && (
            <div
              className="admin-bot-window page-enter"
              role="dialog"
              aria-label="Bot Asisten Admin JASA KARTA"
            >
              <div className="admin-bot-win-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="admin-bot-avatar">
                    <Bot size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                      Bot Asisten Admin
                    </div>
                    <div style={{ fontSize: 10.5, opacity: 0.82 }}>
                      Cek tiket, anggota siap & rating 9 layanan
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="saas-drawer-close"
                  onClick={() => setBotDrawerOpen(false)}
                  aria-label="Tutup Bot Asisten"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="bot-quick-prompts compact">
                {[
                  { label: 'Ringkasan', prompt: 'Ringkasan pesanan hari ini' },
                  { label: 'Anggota Siap', prompt: 'Anggota siap bertugas' },
                  { label: 'Rating 9 Jasa', prompt: 'Analisis rating kepuasan semua layanan' },
                ].map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    className="bot-prompt-chip"
                    onClick={() => handleAskBot(qp.prompt)}
                  >
                    {qp.label}
                  </button>
                ))}
              </div>

              <div className="bot-chat-stream compact">
                {botMessages.map((msg) => (
                  <div key={msg.id} className={`bot-msg-bubble ${msg.from}`}>
                    <div className="bot-msg-text">{msg.text}</div>
                    {msg.actions?.length > 0 && (
                      <div className="bot-msg-actions">
                        {msg.actions.map((act, i) => (
                          <button
                            key={`${msg.id}-fa-${i}`}
                            type="button"
                            className="bot-act-btn"
                            onClick={() => handleBotAction(act)}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {botSending && (
                  <div className="bot-msg-bubble bot">
                    <Loader2 size={14} className="spin-icon" />
                  </div>
                )}
              </div>

              <form
                className="bot-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskBot();
                }}
              >
                <input
                  type="text"
                  className="form-control"
                  style={{ minHeight: 40, fontSize: 13 }}
                  placeholder="Tanya Bot Admin..."
                  value={botInput}
                  onChange={(e) => setBotInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="admin-touch-btn primary compact-btn"
                  disabled={botSending || !botInput.trim()}
                >
                  <Send size={14} />
                </button>
              </form>
            </div>
          )}

          <button
            type="button"
            className="admin-bot-fab"
            onClick={() => setBotDrawerOpen((v) => !v)}
            aria-label="Buka Bot Asisten Admin"
          >
            <Bot size={22} />
            <span className="hide-mobile">Bot Admin</span>
          </button>
        </div>
      )}
    </div>
  );
}
