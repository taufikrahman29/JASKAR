import {
  ArrowUpDown,
  Check,
  ChevronRight,
  Clock,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { CATEGORY_FILTERS } from '../data/mockData';
import Service3DIcon from './Service3DIcons';

function EmptySearchIllustration() {
  return (
    <svg
      width="88"
      height="88"
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="40" fill="#EFF6FF" />
      <circle
        cx="43"
        cy="43"
        r="19"
        fill="#FFFFFF"
        stroke="#0C2F75"
        strokeWidth="3.5"
      />
      <path
        d="M57 57L71 71"
        stroke="#0B63F6"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M36 43H50"
        stroke="#94A3B8"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="67" cy="27" r="4" fill="#F59E0B" />
      <circle cx="24" cy="66" r="3" fill="#CBD5E1" />
    </svg>
  );
}

export default function ServiceCatalog({
  services,
  totalCount,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  sortBy,
  onSortChange,
  selectedServiceId,
  onReset,
  onOpenDetail,
  onQuickBook,
}) {
  const isFiltered =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'Semua Layanan' ||
    sortBy !== 'populer';

  return (
    <section className="catalog-section" aria-label="Katalog Layanan JASA KARTA">
      {/* 1. Judul "TEMUKAN LAYANANMU" */}
      <div className="catalog-header">
        <div>
          <h2 className="catalog-title">TEMUKAN LAYANANMU</h2>
          {/* 2. Deskripsi singkat */}
          <p className="catalog-subtitle">
            Pilih layanan praktis Karang Taruna Kecamatan Cikancung sesuai
            kebutuhan Anda.
          </p>
        </div>
        {isFiltered && (
          <button type="button" className="reset-filter-btn" onClick={onReset}>
            <RotateCcw size={13} />
            <span>Reset Filter</span>
          </button>
        )}
      </div>

      {/* 3. Kolom pencarian */}
      <div className="catalog-search-wrap">
        <label className="catalog-search-box">
          <Search size={18} color="#64748B" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari layanan yang kamu butuhkan..."
            aria-label="Cari layanan yang kamu butuhkan"
          />
          {searchQuery && (
            <button
              type="button"
              className="clear-search-btn"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
            >
              <X size={15} />
            </button>
          )}
        </label>
      </div>

      {/* 4. Filter kategori horizontal yang bisa digeser di HP + pengurutan */}
      <div
        className="catalog-chip-row"
        role="tablist"
        aria-label="Filter kategori layanan"
      >
        {CATEGORY_FILTERS.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              className={`catalog-chip ${active ? 'active' : ''}`}
              onClick={() => onCategoryChange(cat)}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* 5. Informasi jumlah layanan & Sort */}
      <div className="catalog-meta-bar">
        <span className="catalog-count">
          Menampilkan <strong>{services.length}</strong> dari {totalCount}{' '}
          layanan
          {selectedCategory !== 'Semua Layanan' ? ` • ${selectedCategory}` : ''}
        </span>

        <button
          type="button"
          className="sort-inline-btn"
          onClick={() =>
            onSortChange(
              sortBy === 'populer' ? 'az' : sortBy === 'az' ? 'za' : 'populer'
            )
          }
          title="Urutkan layanan"
        >
          <ArrowUpDown size={12} />
          <span>
            {sortBy === 'populer'
              ? 'Urutkan: Default'
              : sortBy === 'az'
              ? 'Urutkan: A–Z'
              : 'Urutkan: Z–A'}
          </span>
        </button>
      </div>

      {/* 6. Grid kartu layanan */}
      {services.length > 0 ? (
        <div className="catalog-grid">
          {services.map((srv) => {
            const isSelected = selectedServiceId === srv.id;
            return (
              <div
                key={srv.id}
                className={`catalog-card theme-${srv.theme} ${
                  isSelected ? 'is-selected' : ''
                }`}
                onClick={() => onOpenDetail(srv)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenDetail(srv);
                  }
                }}
              >
                <div className="catalog-card-wave" aria-hidden="true" />

                <div className="catalog-card-top">
                  <span
                    className="catalog-ring-badge"
                    style={{ borderColor: srv.accentColor }}
                  >
                    <Service3DIcon id={srv.id} size={34} />
                  </span>
                  <span
                    className="catalog-cat-pill"
                    style={{ backgroundColor: srv.accentColor }}
                  >
                    {srv.category}
                  </span>
                </div>

                <div className="catalog-card-body">
                  <h3 className="catalog-card-title">{srv.name}</h3>
                  <p className="catalog-card-desc">{srv.desc}</p>
                  {srv.facilities?.[0] && (
                    <div className="catalog-card-facility">
                      <Check size={11} color={srv.accentColor} />
                      <span>{srv.facilities[0]}</span>
                    </div>
                  )}
                  <div className="catalog-card-duration">
                    <Clock size={11} color="#64748B" />
                    <span>{srv.duration}</span>
                  </div>
                </div>

                <div className="catalog-card-actions">
                  <button
                    type="button"
                    className="catalog-detail-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDetail(srv);
                    }}
                  >
                    Detail
                  </button>
                  <button
                    type="button"
                    className="catalog-book-btn"
                    style={{ backgroundColor: srv.accentColor }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickBook(srv);
                    }}
                  >
                    <span>Pesan</span>
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="catalog-empty" role="status">
          <EmptySearchIllustration />
          <h3 className="catalog-empty-title">Layanan tidak ditemukan</h3>
          <p className="catalog-empty-desc">
            Tidak ada layanan yang cocok dengan pencarian &ldquo;{searchQuery}
            &rdquo;
            {selectedCategory !== 'Semua Layanan'
              ? ` di kategori ${selectedCategory}`
              : ''}
            .
          </p>
          <button
            type="button"
            className="primary-btn"
            style={{ width: 'auto', padding: '10px 20px', marginTop: 12 }}
            onClick={onReset}
          >
            Lihat Semua Layanan
          </button>
        </div>
      )}
    </section>
  );
}
