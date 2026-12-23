import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Search,
  SlidersVertical,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import { api } from './api/client';
import KarangTarunaLogo from './components/KarangTarunaLogo';
import BottomNav from './components/BottomNav';
import ServiceCatalog from './components/ServiceCatalog';
import ServiceDetailModal from './components/ServiceDetailModal';
import HomepageExtras from './components/HomepageExtras';
import PemesananAkunPage from './components/PemesananAkunPage';
import JaskarPulsaPage from './components/JaskarPulsaPage';
import JasaLainnyaPage from './components/JasaLainnyaPage';
import TrackingSection from './components/TrackingSection';
import OrderDetailModal from './components/OrderDetailModal';
import AdminLoginPage from './components/AdminLoginPage';
import AdminPanel from './components/AdminPanel';
import DriverLoginPage from './components/DriverLoginPage';
import DriverDashboard from './components/DriverDashboard';
import DriverSplash from './components/DriverSplash';
import InboxTab from './components/InboxTab';
import BantuanTab from './components/BantuanTab';
import {
  ADMIN_CONTACTS,
  CATEGORY_FILTERS,
  ORDER_STATUS_FLOW,
  PROMO_SLIDES,
  SERVICES,
  VILLAGES,
} from './data/mockData';

const PREFS_KEY = 'jaskar_ui_prefs_v1';

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const mins = hour * 60 + minute;
  if (mins >= 240 && mins < 660) return 'Selamat Pagi,'; // 04:00 - 10:59
  if (mins >= 660 && mins < 900) return 'Selamat Siang,'; // 11:00 - 14:59
  if (mins >= 900 && mins < 1110) return 'Selamat Sore,'; // 15:00 - 18:29
  return 'Selamat Malam,'; // 18:30 - 03:59
}

export default function App() {
  const savedPrefs = useMemo(() => loadPrefs(), []);

  const [isAdminRoute, setIsAdminRoute] = useState(
    () =>
      window.location.pathname === '/admin' ||
      window.location.hash === '#/admin'
  );
  const [isDriverRoute, setIsDriverRoute] = useState(
    () =>
      window.location.pathname === '/driver' ||
      window.location.hash === '#/driver'
  );
  const [showDriverSplash, setShowDriverSplash] = useState(true);
  const [greeting, setGreeting] = useState(() => getTimeGreeting());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setGreeting(getTimeGreeting());
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);
  const secretTapRef = useRef({ count: 0, lastAt: 0 });
  const [activeTab, setActiveTab] = useState('beranda');
  const [activeSlide, setActiveSlide] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua Layanan');
  const [sortBy, setSortBy] = useState('populer');
  const [selectedVillage, setSelectedVillage] = useState(
    savedPrefs?.selectedVillage || 'Kecamatan Cikancung'
  );
  const [profile, setProfile] = useState(
    savedPrefs?.profile || {
      name: 'Warga Kecamatan Cikancung!',
      phone: '',
      address: '',
    }
  );

  // Live backend state
  const [stats, setStats] = useState({
    totalServices: 9,
    totalOrders: 0,
    approvedReviews: 0,
    activeMembers: 5,
  });
  const [admins, setAdmins] = useState(ADMIN_CONTACTS);
  const [publicReviews, setPublicReviews] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [orderFilter, setOrderFilter] = useState('Semua');
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  // Modals & sheets
  const [detailService, setDetailService] = useState(null);
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showNotifSheet, setShowNotifSheet] = useState(false);
  const [showProfileSheet, setShowProfileSheet] = useState(false);
  const [showWaFabMenu, setShowWaFabMenu] = useState(false);

  const [bookingContext, setBookingContext] = useState(null);
  const [returnTab, setReturnTab] = useState('beranda');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [toast, setToast] = useState('');

  const [profileDraft, setProfileDraft] = useState(profile);
  const touchStartX = useRef(null);

  // Save only non-sensitive UI preferences locally
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ selectedVillage, profile })
      );
    } catch {
      // ignore storage errors
    }
  }, [selectedVillage, profile]);

  const refreshAppData = useCallback(async (opts = {}) => {
    try {
      const [st, adm, revs, ords, notifs, thrs, meRes] = await Promise.all([
        api.getStats(),
        api.getAdmins(),
        api.getPublicReviews(),
        api.getOrders(),
        api.getNotifications(),
        api.getThreads(),
        api.getMe(),
      ]);
      setStats(st);
      if (adm?.length) setAdmins(adm);
      setPublicReviews(revs || []);
      setOrders(ords || []);
      setNotifications(notifs || []);
      setThreads(thrs || []);
      if (meRes?.user) {
        setCurrentUser(meRes.user);
      } else if (!opts.preserveUser) {
        setCurrentUser(null);
      }
    } catch {
      // keep existing UI gracefully if backend unreachable briefly
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    refreshAppData();
  }, [refreshAppData]);

  // Sync hidden /admin route with browser navigation
  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(
        window.location.pathname === '/admin' ||
          window.location.hash === '#/admin'
      );
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Escape closes popups
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      setDetailService(null);
      setShowLocationSheet(false);
      setShowFilterSheet(false);
      setShowNotifSheet(false);
      setShowProfileSheet(false);
      setShowWaFabMenu(false);
      setSelectedOrder(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Scroll reveal observer
  useEffect(() => {
    const nodes = document.querySelectorAll('.reveal-block');
    if (!nodes.length) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [activeTab, orderFilter, publicReviews.length]);

  // Promo carousel auto-slide
  useEffect(() => {
    if (activeTab !== 'beranda') return undefined;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % PROMO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  const unreadInboxCount = useMemo(
    () => threads.filter((t) => t.unread).length,
    [threads]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = SERVICES.filter((item) => {
      const matchCategory =
        selectedCategory === 'Semua Layanan' ||
        item.category === selectedCategory;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.variants.some((v) => v.name.toLowerCase().includes(q));
      return matchCategory && matchQuery;
    });
    if (sortBy === 'az') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'za') return [...list].sort((a, b) => b.name.localeCompare(a.name));
    return list;
  }, [searchQuery, selectedCategory, sortBy]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'Semua') return orders;
    if (orderFilter === 'Aktif') {
      return orders.filter(
        (o) => o.status !== 'Selesai' && o.status !== 'Dibatalkan'
      );
    }
    if (orderFilter === 'Ulasan') {
      return orders.filter((o) => o.status === 'Selesai');
    }
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const triggerToast = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(window.__jaskarToastTimer);
    window.__jaskarToastTimer = window.setTimeout(() => setToast(''), 2800);
  }, []);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('Semua Layanan');
    setSortBy('populer');
  };

  const handleOpenServiceBooking = (service = null, initialVariantId = null) => {
    setDetailService(null);
    setReturnTab(
      activeTab === 'pemesanan' || activeTab === 'pulsa' || activeTab === 'jasa-lainnya'
        ? 'beranda'
        : activeTab
    );
    if (service?.id === 'srv-pulsa') {
      setActiveTab('pulsa');
      return;
    }
    if (service?.id === 'srv-lainnya') {
      setActiveTab('jasa-lainnya');
      return;
    }
    setBookingContext({
      category: service?.category || selectedCategory,
      serviceId: service?.id || null,
      variantId: initialVariantId || null,
    });
    setActiveTab('pemesanan');
  };

  const enterHiddenAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
  };

  const exitHiddenAdmin = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    setActiveTab('beranda');
  };

  const handleSecretAdminTrigger = () => {
    const now = Date.now();
    if (now - secretTapRef.current.lastAt > 2500) {
      secretTapRef.current = { count: 1, lastAt: now };
    } else {
      secretTapRef.current = {
        count: secretTapRef.current.count + 1,
        lastAt: now,
      };
    }
    if (secretTapRef.current.count >= 5) {
      secretTapRef.current = { count: 0, lastAt: 0 };
      enterHiddenAdmin();
    }
  };

  const handlePromoCta = (slide) => {
    if (slide.action === 'scroll-catalog') {
      document
        .getElementById('katalog-layanan')
        ?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (slide.action === 'book-transport') {
      const srv = SERVICES.find((s) => s.id === 'srv-ojek');
      if (srv) handleOpenServiceBooking(srv, 'ojk-1');
      return;
    }
    if (slide.action === 'book-angkut') {
      const srv = SERVICES.find((s) => s.id === 'srv-angkut');
      if (srv) handleOpenServiceBooking(srv, 'ang-1');
    }
  };

  const handleBookingCreated = async (createdOrder) => {
    setProfile((prev) => ({
      ...prev,
      name: createdOrder.customerName || prev.name,
      phone: createdOrder.customerWa || prev.phone,
      address: createdOrder.address || prev.address,
    }));
    setSelectedVillage(createdOrder.village);
    await refreshAppData();
    triggerToast(`Tiket ${createdOrder.ticketCode} berhasil dibuat!`);
  };

  const handleCancelOrder = async (orderId) => {
    try {
      const updated = await api.cancelOrder(orderId);
      setSelectedOrder(updated);
      await refreshAppData();
      triggerToast(`Pesanan ${updated.ticketCode} dibatalkan`);
    } catch (err) {
      triggerToast(err.message);
    }
  };

  const handleReviewSubmitted = async (ticketCode, review) => {
    setSelectedOrder((prev) => (prev ? { ...prev, review } : prev));
    await refreshAppData();
    triggerToast(`Ulasan untuk tiket ${ticketCode} berhasil dikirim!`);
  };

  const handleSendChat = async (threadId, text) => {
    try {
      await api.sendThreadMessage(threadId, text);
      await refreshAppData();
    } catch (err) {
      triggerToast(err.message);
    }
  };

  const handleSubmitHelpQuestion = async (topic, text) => {
    const formatted = `[${topic}] ${text}`;
    setActiveTab('inbox');
    setActiveThreadId('thr-admin');
    await handleSendChat('thr-admin', formatted);
    triggerToast('Pesan terkirim ke Admin Karang Taruna');
  };

  const handleLogout = async () => {
    await api.logout();
    setCurrentUser(null);
    await refreshAppData();
    triggerToast('Anda telah keluar dari Dashboard Admin.');
  };

  const currentSlide = PROMO_SLIDES[activeSlide];
  const avatarInitial = (profile.name || 'W').trim().charAt(0).toUpperCase();
  const isDefaultName = profile.name === 'Warga Kecamatan Cikancung!';
  const hasActiveFilter =
    selectedCategory !== 'Semua Layanan' || sortBy !== 'populer';

  // JASKAR DRIVER Route (/driver or #/driver)
  if (isDriverRoute || currentUser?.role === 'driver') {
    const exitDriverRoute = () => {
      setIsDriverRoute(false);
      if (window.location.pathname === '/driver' || window.location.hash === '#/driver') {
        window.history.replaceState(null, '', '/');
      }
    };
    if (currentUser?.role === 'driver') {
      return (
        <>
          {showDriverSplash && (
            <DriverSplash onDone={() => setShowDriverSplash(false)} />
          )}
          <DriverDashboard
            onBackToSite={exitDriverRoute}
            onLogout={async () => {
              await handleLogout();
              exitDriverRoute();
            }}
            onToast={triggerToast}
          />
          {toast && (
            <div role="status" className="toast-pill">
              <CheckCircle2 size={15} color="#4ADE80" />
              <span>{toast}</span>
            </div>
          )}
        </>
      );
    }
    return (
      <>
        {showDriverSplash && (
          <DriverSplash onDone={() => setShowDriverSplash(false)} />
        )}
        <DriverLoginPage
          onBackToSite={exitDriverRoute}
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            refreshAppData({ preserveUser: true });
            triggerToast(`Selamat datang di JASKAR Driver, ${user.display_name}!`);
          }}
        />
      </>
    );
  }

  // Hidden Admin Route (/admin or #/admin) — strictly protected
  if (isAdminRoute) {
    if (currentUser?.role === 'admin') {
      return (
        <>
          <AdminPanel
            currentUser={currentUser}
            onBackToSite={exitHiddenAdmin}
            onLogout={handleLogout}
            onDataChanged={refreshAppData}
            onToast={triggerToast}
          />
          {toast && (
            <div role="status" className="toast-pill">
              <CheckCircle2 size={15} color="#4ADE80" />
              <span>{toast}</span>
            </div>
          )}
        </>
      );
    }
    return (
      <AdminLoginPage
        onBackToSite={exitHiddenAdmin}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          refreshAppData({ preserveUser: true });
          triggerToast(`Selamat datang, ${user.display_name}!`);
        }}
      />
    );
  }

  return (
    <div className="app-viewport">
      <div className="mobile-shell">
        <main className="screen-scroll">
          {/* Top Navy Header (100% Preserved Original Design) */}
          <header className="top-header">
            <div className="header-bar">
              <button
                type="button"
                className="brand-group"
                onClick={() => {
                  setActiveTab('beranda');
                  setActiveThreadId(null);
                  handleResetFilters();
                }}
              >
                <div className="brand-badge">
                  <KarangTarunaLogo size={28} />
                </div>
                <div>
                  <div className="brand-title">JASA KARTA</div>
                  <div className="brand-subtitle">Pelayanan Jasa Terpadu</div>
                </div>
              </button>

              <div className="header-actions">
                <button
                  type="button"
                  className="icon-circle-btn"
                  aria-label="Notifikasi"
                  onClick={() => setShowNotifSheet(true)}
                >
                  <Bell size={18} strokeWidth={2} />
                  {unreadNotifCount > 0 && <span className="notif-dot" />}
                </button>
                <button
                  type="button"
                  className="icon-circle-btn"
                  aria-label="Pesan"
                  onClick={() => {
                    setActiveTab('inbox');
                    setActiveThreadId('thr-admin');
                  }}
                >
                  <MessageSquare size={18} strokeWidth={2} />
                </button>
              </div>
            </div>

            {activeTab === 'beranda' && (
              <>
                <div className="greeting-row">
                  <button
                    type="button"
                    className="greeting-left"
                    onClick={() => {
                      setProfileDraft(profile);
                      setShowProfileSheet(true);
                    }}
                  >
                    <div className="avatar-circle" aria-hidden="true">
                      {avatarInitial}
                    </div>
                    <div>
                      <div className="greeting-hi">{greeting}</div>
                      <div className="greeting-name">
                        {isDefaultName ? (
                          <>
                            Warga Kecamatan
                            <br />
                            Cikancung!
                          </>
                        ) : (
                          profile.name
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="location-pill"
                    onClick={() => setShowLocationSheet(true)}
                  >
                    <MapPin size={13} fill="#FBBF24" color="#FBBF24" />
                    <span>{selectedVillage}</span>
                  </button>
                </div>

                <div className="search-row">
                  <label className="search-box">
                    <Search size={18} color="#8A94A6" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari jasa, bantuan, atau layanan yang kamu butuhkan"
                      aria-label="Cari jasa, bantuan, atau layanan"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Hapus pencarian"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#94A3B8',
                          display: 'flex',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </label>

                  <button
                    type="button"
                    className="filter-btn"
                    aria-label="Filter layanan"
                    onClick={() => setShowFilterSheet(true)}
                  >
                    <SlidersVertical size={18} strokeWidth={2.1} />
                    {hasActiveFilter && <span className="filter-active-badge" />}
                  </button>
                </div>
              </>
            )}
          </header>

          {/* TAB: BERANDA */}
          {activeTab === 'beranda' && (
            <div className="page-enter">
              <section
                className="promo-section reveal-block is-visible"
                aria-label="Promo Utama"
              >
                <div
                  className="promo-card"
                  style={{ background: currentSlide.gradient }}
                  onTouchStart={(e) => {
                    touchStartX.current = e.touches[0].clientX;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartX.current == null) return;
                    const diff = e.changedTouches[0].clientX - touchStartX.current;
                    if (diff < -40) {
                      setActiveSlide((prev) => (prev + 1) % PROMO_SLIDES.length);
                    } else if (diff > 40) {
                      setActiveSlide(
                        (prev) =>
                          (prev - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length
                      );
                    }
                    touchStartX.current = null;
                  }}
                >
                  <div className="promo-text">
                    <h2 className="promo-title">{currentSlide.title}</h2>
                    <p className="promo-desc">{currentSlide.desc}</p>
                    <button
                      type="button"
                      className="promo-cta"
                      onClick={() => handlePromoCta(currentSlide)}
                    >
                      {currentSlide.cta}
                    </button>
                  </div>

                  <div className="promo-visual">
                    <img
                      src="/promo-helpers.jpg"
                      alt="Pemuda Karang Taruna Jasa Karta"
                    />
                  </div>
                </div>

                <div className="carousel-dots" role="tablist" aria-label="Slide promo">
                  {PROMO_SLIDES.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={activeSlide === idx}
                      aria-label={`Slide ${idx + 1}`}
                      className={`dot-btn ${activeSlide === idx ? 'active' : ''}`}
                      onClick={() => setActiveSlide(idx)}
                    />
                  ))}
                </div>
              </section>

              <div id="katalog-layanan" className="reveal-block is-visible">
                <ServiceCatalog
                  services={filteredServices}
                  totalCount={SERVICES.length}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  sortBy={sortBy}
                  onSortChange={setSortBy}
                  selectedServiceId={detailService?.id}
                  onReset={handleResetFilters}
                  onOpenDetail={(srv) => setDetailService(srv)}
                  onQuickBook={(srv) => handleOpenServiceBooking(srv)}
                />
              </div>

              <HomepageExtras
                stats={stats}
                admins={admins}
                publicReviews={publicReviews}
                onStartBooking={() => handleOpenServiceBooking(null)}
                onOpenTracking={() => setActiveTab('pesanan')}
                onSecretAdminTrigger={handleSecretAdminTrigger}
              />
            </div>
          )}

          {/* TAB: PEMESANAN INTERAKTIF */}
          {activeTab === 'pemesanan' && (
            <div className="page-enter">
              <PemesananAkunPage
                initialCategory={bookingContext?.category}
                initialServiceId={bookingContext?.serviceId}
                initialVariantId={bookingContext?.variantId}
                defaultProfile={profile}
                defaultVillage={selectedVillage}
                admins={admins}
                onBack={() => setActiveTab(returnTab || 'beranda')}
                onBookingCreated={handleBookingCreated}
                onViewOrderDetail={(ord) => {
                  setActiveTab('pesanan');
                  setOrderFilter('Semua');
                  setSelectedOrder(ord);
                }}
                onNotifyToast={triggerToast}
              />
            </div>
          )}

          {/* TAB: JASKAR PULSA (PPOB) */}
          {activeTab === 'pulsa' && (
            <div className="page-enter">
              <JaskarPulsaPage
                defaultProfile={profile}
                onBack={() => setActiveTab(returnTab || 'beranda')}
                onNotifyToast={triggerToast}
                onOpenComplaint={(tx) => {
                  setActiveTab('inbox');
                  setActiveThreadId('thr-admin');
                  handleSendChat(
                    'thr-admin',
                    `[JASKAR PULSA ${tx.tx_code}] Mohon bantuan verifikasi/cek transaksi ${tx.product_name} ke ${tx.target_number}.`
                  );
                }}
              />
            </div>
          )}

          {/* TAB: JASA LAINNYA (CUSTOM REQUESTS) */}
          {activeTab === 'jasa-lainnya' && (
            <div className="page-enter">
              <JasaLainnyaPage
                defaultProfile={profile}
                defaultVillage={selectedVillage}
                onBack={() => setActiveTab(returnTab || 'beranda')}
                onNotifyToast={triggerToast}
              />
            </div>
          )}

          {/* TAB: PESANAN & TRACKING */}
          {activeTab === 'pesanan' && (
            <section className="subpage-wrap page-enter" aria-label="Pesanan dan Pelacakan">
              <div className="section-header" style={{ flexWrap: 'wrap', gap: 8 }}>
                <h2 className="section-title">Pesanan & Pelacakan</h2>
                <button
                  type="button"
                  className="section-link"
                  onClick={() => handleOpenServiceBooking(null)}
                >
                  + Booking Baru
                </button>
              </div>

              <TrackingSection onOpenOrderModal={(ord) => setSelectedOrder(ord)} />

              <div className="chip-row">
                {[
                  'Semua',
                  'Aktif',
                  ...ORDER_STATUS_FLOW,
                  'Ulasan',
                  'Dibatalkan',
                ].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={`filter-chip ${orderFilter === tab ? 'active' : ''}`}
                    onClick={() => setOrderFilter(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {isLoadingOrders ? (
                <div className="skeleton-list">
                  <div className="skeleton-card" />
                  <div className="skeleton-card" />
                </div>
              ) : filteredOrders.length > 0 ? (
                <div className="package-list">
                  {filteredOrders.map((ord) => {
                    const statusClass = ord.status
                      .toLowerCase()
                      .replace(/\s+/g, '-');

                    return (
                      <div
                        key={ord.id}
                        role="button"
                        tabIndex={0}
                        className="package-card clickable reveal-block"
                        onClick={() => setSelectedOrder(ord)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedOrder(ord);
                          }
                        }}
                      >
                        <div className="package-info">
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                              marginBottom: 4,
                            }}
                          >
                            <span className={`status-pill status-${statusClass}`}>
                              {ord.status}
                            </span>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                fontSize: 10.5,
                                fontWeight: 700,
                                color: '#0B63F6',
                              }}
                            >
                              <Ticket size={11} />
                              {ord.ticketCode}
                            </span>
                          </div>
                          <div className="package-name">{ord.packageLabel}</div>
                          <div className="package-meta">
                            {ord.assignedMemberName
                              ? `Petugas: ${ord.assignedMemberName}`
                              : `Admin: ${ord.adminName || 'Menunggu konfirmasi'}`}{' '}
                            • {ord.scheduleDate}, {ord.scheduleTime}
                          </div>
                          {ord.review && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                marginTop: 6,
                                fontSize: 11.5,
                                color: '#92400E',
                              }}
                            >
                              <Star size={13} fill="#F59E0B" color="#F59E0B" />
                              <strong>{ord.review.rating}/5</strong>
                              {ord.review.comment && (
                                <span
                                  style={{
                                    color: '#475569',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  — &ldquo;{ord.review.comment}&rdquo;
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="package-right">
                          <div
                            style={{
                              fontSize: 11.5,
                              color: '#0B63F6',
                              fontWeight: 700,
                            }}
                          >
                            {ord.status === 'Selesai' && !ord.review
                              ? 'Beri Ulasan ›'
                              : 'Detail ›'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                    Belum ada pesanan tersimpan
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                    Silakan pilih layanan di Beranda untuk membuat tiket booking baru.
                  </p>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{ width: 'auto', padding: '9px 18px', marginTop: 12 }}
                    onClick={() => handleOpenServiceBooking(null)}
                  >
                    Buat Pemesanan Pertama
                  </button>
                </div>
              )}
            </section>
          )}

          {/* TAB: BANTUAN */}
          {activeTab === 'bantuan' && (
            <div className="page-enter">
              <BantuanTab
                onSubmitQuestion={handleSubmitHelpQuestion}
                onOpenAdminChat={() => {
                  setActiveTab('inbox');
                  setActiveThreadId('thr-admin');
                }}
              />
            </div>
          )}

          {/* TAB: INBOX */}
          {activeTab === 'inbox' && (
            <div className="page-enter">
              <InboxTab
                threads={threads}
                activeThreadId={activeThreadId}
                onSelectThread={async (id) => {
                  setActiveThreadId(id);
                  if (id) {
                    await api.readThread(id);
                    await refreshAppData();
                  }
                }}
                onMarkAllRead={async () => {
                  await api.readAllThreads();
                  await refreshAppData();
                }}
                onSendMessage={handleSendChat}
              />
            </div>
          )}
        </main>

        {/* Floating WhatsApp Button */}
        <div className="floating-wa-wrap">
          {showWaFabMenu && (
            <div className="floating-wa-menu">
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0C2F75' }}>
                Chat Admin Resmi JASA KARTA
              </div>
              {admins.map((adm) => (
                <a
                  key={adm.id}
                  href={`https://wa.me/${adm.waNumber}?text=${encodeURIComponent(
                    `Halo ${adm.name}, saya butuh bantuan layanan JASA KARTA Cikancung.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wa-mini-btn"
                  style={{ justifyContent: 'flex-start' }}
                >
                  <MessageCircle size={14} />
                  <span>
                    {adm.name} ({adm.phoneDisplay})
                  </span>
                </a>
              ))}
            </div>
          )}
          <button
            type="button"
            className="floating-wa-fab"
            aria-label="Hubungi Admin via WhatsApp"
            onClick={() => setShowWaFabMenu((v) => !v)}
          >
            {showWaFabMenu ? <X size={20} /> : <MessageCircle size={22} />}
          </button>
        </div>

        {/* Bottom Navigation */}
        <BottomNav
          activeTab={activeTab === 'pemesanan' ? 'pesanan' : activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            if (tab !== 'inbox') setActiveThreadId(null);
          }}
          unreadCount={unreadInboxCount}
        />

        {/* Toast Notification */}
        {toast && (
          <div role="status" className="toast-pill">
            <CheckCircle2 size={15} color="#4ADE80" />
            <span>{toast}</span>
          </div>
        )}

        {/* Service Detail Modal */}
        {detailService && (
          <ServiceDetailModal
            service={detailService}
            onClose={() => setDetailService(null)}
            onBookNow={(srv, variantId) =>
              handleOpenServiceBooking(srv, variantId)
            }
          />
        )}

        {/* Order Detail Modal */}
        {selectedOrder && (
          <OrderDetailModal
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
            onCancelOrder={handleCancelOrder}
            onReviewSubmitted={handleReviewSubmitted}
            onContactWorker={(ord) => {
              setSelectedOrder(null);
              setActiveTab('inbox');
              setActiveThreadId('thr-admin');
              handleSendChat(
                'thr-admin',
                `Halo Admin, saya ingin menanyakan tiket ${ord.ticketCode} (${ord.packageLabel}).`
              );
            }}
          />
        )}

        {/* Location Bottom Sheet */}
        {showLocationSheet && (
          <div
            className="modal-backdrop"
            onClick={() => setShowLocationSheet(false)}
          >
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-handle" />
              <h3 className="section-title" style={{ marginBottom: 12 }}>
                Pilih Wilayah Cikancung
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {VILLAGES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setSelectedVillage(v);
                      setShowLocationSheet(false);
                      triggerToast(`Lokasi diatur ke ${v}`);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border:
                        selectedVillage === v
                          ? '1.5px solid #0B63F6'
                          : '1px solid #E2E8F0',
                      background:
                        selectedVillage === v ? '#EFF6FF' : '#FFFFFF',
                      fontWeight: selectedVillage === v ? 700 : 500,
                      fontSize: 13,
                      color: '#0F172A',
                      cursor: 'pointer',
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Filter & Sort Bottom Sheet */}
        {showFilterSheet && (
          <div
            className="modal-backdrop"
            onClick={() => setShowFilterSheet(false)}
          >
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-handle" />
              <div className="section-header" style={{ marginBottom: 10 }}>
                <h3 className="section-title">Filter & Urutkan Layanan</h3>
                <button
                  type="button"
                  className="section-link"
                  onClick={handleResetFilters}
                >
                  Reset Filter
                </button>
              </div>

              <div className="form-label">Kategori Jasa</div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`filter-chip ${
                      selectedCategory === cat ? 'active' : ''
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="form-label">Urutkan Layanan</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                {[
                  { id: 'populer', label: 'Default' },
                  { id: 'az', label: 'A – Z' },
                  { id: 'za', label: 'Z – A' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={`filter-chip ${sortBy === opt.id ? 'active' : ''}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="primary-btn"
                onClick={() => setShowFilterSheet(false)}
              >
                Terapkan ({filteredServices.length} layanan)
              </button>
            </div>
          </div>
        )}

        {/* Notification Sheet */}
        {showNotifSheet && (
          <div
            className="modal-backdrop"
            onClick={() => setShowNotifSheet(false)}
          >
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-handle" />
              <div className="section-header" style={{ marginBottom: 10 }}>
                <h3 className="section-title">Notifikasi Terbaru</h3>
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    className="section-link"
                    onClick={async () => {
                      await api.readAllNotifications();
                      await refreshAppData();
                    }}
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>
              <div className="package-list">
                {notifications.length > 0 ? (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      role="button"
                      tabIndex={0}
                      className="package-card clickable"
                      style={{
                        background: n.unread ? '#F8FBFF' : '#FFFFFF',
                        borderColor: n.unread ? '#BFDBFE' : '#E6ECF5',
                      }}
                      onClick={async () => {
                        await api.readNotification(n.id);
                        setShowNotifSheet(false);
                        setActiveTab(n.targetTab || 'pesanan');
                        await refreshAppData();
                      }}
                    >
                      <div className="package-info">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div className="package-name">{n.title}</div>
                          <span style={{ fontSize: 11, color: '#64748B' }}>
                            {n.time}
                          </span>
                        </div>
                        <div className="package-meta">{n.body}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="empty-card" style={{ textAlign: 'center', marginTop: 0 }}>
                    Belum ada notifikasi baru.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Profile Edit Sheet */}
        {showProfileSheet && (
          <div
            className="modal-backdrop"
            onClick={() => setShowProfileSheet(false)}
          >
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-handle" />
              <h3 className="section-title" style={{ marginBottom: 12 }}>
                Profil Warga & Portal
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setProfile({
                    name:
                      profileDraft.name.trim() || 'Warga Kecamatan Cikancung!',
                    phone: profileDraft.phone.trim(),
                    address: profileDraft.address.trim(),
                  });
                  setShowProfileSheet(false);
                  triggerToast('Profil warga berhasil diperbarui');
                }}
              >
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-name">
                    Nama Panggilan / Warga
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    className="form-control"
                    value={profileDraft.name}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-phone">
                    Nomor WhatsApp
                  </label>
                  <input
                    id="prof-phone"
                    type="text"
                    className="form-control"
                    value={profileDraft.phone}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-addr">
                    Alamat Default (Kampung / RT-RW)
                  </label>
                  <input
                    id="prof-addr"
                    type="text"
                    className="form-control"
                    value={profileDraft.address}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, address: e.target.value }))
                    }
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button type="submit" className="primary-btn">
                    Simpan Profil
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setShowProfileSheet(false);
                      handleOpenServiceBooking(null);
                    }}
                  >
                    Buka Formulir Pemesanan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
