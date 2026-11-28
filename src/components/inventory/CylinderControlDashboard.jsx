import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { inventoryService } from '../../services/inventoryService';
import { useWarehouseApi } from '../../hooks/useApi/useWarehouseApi';
import { InventoryReconciliationTable } from './InventoryReconciliationTable';
import '../../styles/components/cylinderControl.css';

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmt = (value) => numberFormat.format(Number(value) || 0);
const unitLabel = (value) => (Number(value) === 1 ? 'balón' : 'balones');

const formatUpdated = (iso) => {
  if (!iso) return { date: '—', time: '' };
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString('es-PE', {
      timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
    }),
    time: d.toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: true
    })
  };
};

// Deben coincidir con cylinderControl.css (.cc-full__brands minmax, gap y ancho de .cc-full-total)
const BRAND_CARD_MIN_WIDTH = 230;
const FULL_GRID_GAP = 14;
const FULL_TOTAL_CARD_WIDTH = 210;

const BRAND_PALETTE = [
  { main: '#1d4ed8', accent: '#38bdf8' },
  { main: '#ea580c', accent: '#facc15' },
  { main: '#059669', accent: '#34d399' },
  { main: '#7c3aed', accent: '#c4b5fd' },
  { main: '#dc2626', accent: '#fb923c' },
  { main: '#0e7490', accent: '#67e8f9' }
];

const getBrandColors = (brand) => {
  const key = (brand.brand_name || '').toLowerCase().replace(/\s+/g, '');
  if (key.includes('solgas')) return BRAND_PALETTE[1];
  if (key.includes('progas')) return BRAND_PALETTE[0];
  return BRAND_PALETTE[Math.abs(Number(brand.brand_id) || 0) % BRAND_PALETTE.length];
};

/* ------------------------------------------------------------------ */
/* Íconos                                                              */
/* ------------------------------------------------------------------ */

const Icon = ({ children, size = 22, filled = false, className = '' }) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke={filled ? 'none' : 'currentColor'}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const DatabaseIcon = (p) => (
  <Icon {...p}>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
    <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
  </Icon>
);
const FlameIcon = (p) => (
  <Icon filled {...p}>
    <path d="M12 2c1.6 3.3 5.6 6.1 5.6 11.2a5.6 5.6 0 0 1-11.2 0c0-2.7 1.3-4.5 2.9-6.1.2 1.9 1 3.1 2.2 3.5C10.6 8 11 4.7 12 2z" />
  </Icon>
);
const WarehouseIcon = (p) => (
  <Icon {...p}>
    <path d="M3 21V9l9-5 9 5v12" />
    <path d="M7 21v-8h10v8" />
    <path d="M7 17h10" />
  </Icon>
);
const SwapIcon = (p) => (
  <Icon {...p}>
    <path d="M7 4 3 8l4 4" />
    <path d="M3 8h14" />
    <path d="m17 20 4-4-4-4" />
    <path d="M21 16H7" />
  </Icon>
);
const UserIcon = (p) => (
  <Icon filled {...p}>
    <circle cx="12" cy="7.5" r="4.5" />
    <path d="M3.5 21c0-4.4 3.8-7.5 8.5-7.5s8.5 3.1 8.5 7.5z" />
  </Icon>
);
const TruckIcon = (p) => (
  <Icon filled {...p}>
    <path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h10A1.5 1.5 0 0 1 15 6.5V16H2z" />
    <path d="M15 9h3.6a1.5 1.5 0 0 1 1.2.6l2 2.7c.2.3.2.6.2.9V16h-7z" />
    <circle cx="6.5" cy="17.5" r="2.2" />
    <circle cx="17.5" cy="17.5" r="2.2" />
  </Icon>
);
const CalendarIcon = (p) => (
  <Icon {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2" />
  </Icon>
);
const RefreshIcon = (p) => (
  <Icon {...p}>
    <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
    <path d="M21 3v5h-5" />
  </Icon>
);
const BarsIcon = (p) => (
  <Icon {...p}>
    <path d="M6 20v-7M12 20V5M18 20v-10" />
  </Icon>
);
const BoxCheckIcon = (p) => (
  <Icon {...p}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="m8 12 3 3 5-6" />
  </Icon>
);
const FactoryIcon = (p) => (
  <Icon {...p}>
    <path d="M3 21V10l6 4v-4l6 4V5h6v16z" />
    <path d="M7 17h2M13 17h2" />
  </Icon>
);
const ClipboardIcon = (p) => (
  <Icon {...p}>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1M9 11h6M9 15h4" />
  </Icon>
);
const ChartBarsFilled = () => (
  <svg className="cc-hero__note-chart" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="3" y="18" width="6" height="11" rx="1.5" />
    <rect x="13" y="12" width="6" height="17" rx="1.5" />
    <rect x="23" y="4" width="6" height="25" rx="1.5" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Ilustración de balón                                                */
/* ------------------------------------------------------------------ */

const CYLINDER_TONES = {
  normal: ['#f8fafc', '#cbd5e1', '#64748b'],
  premium: ['#93c5fd', '#2563eb', '#1e3a8a'],
  empty: ['#e5e7eb', '#9ca3af', '#4b5563'],
  green: ['#bbf7d0', '#22c55e', '#15803d'],
  blue: ['#bfdbfe', '#3b82f6', '#1d4ed8']
};

const Cylinder = ({ tone = 'normal', className = '' }) => {
  const gradientId = `cc-cyl-${useId().replace(/:/g, '')}`;
  const [light, mid, dark] = CYLINDER_TONES[tone] || CYLINDER_TONES.normal;

  return (
    <svg className={`cc-cylinder ${className}`} viewBox="0 0 64 100" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={dark} />
          <stop offset="0.3" stopColor={light} />
          <stop offset="0.58" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <path d="M20 27V12a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v15" fill="none" stroke={mid} strokeWidth="5" />
      <rect x="27" y="13" width="10" height="10" rx="2" fill={dark} />
      <path d="M8 40c0-12 10-18 24-18s24 6 24 18v44a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill={`url(#${gradientId})`} />
      <rect x="8" y="44" width="48" height="3" fill={dark} opacity="0.35" />
      <rect x="8" y="78" width="48" height="3" fill={dark} opacity="0.35" />
      <path d="M12 88h40v6a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z" fill={dark} />
      <rect x="15" y="33" width="5" height="44" rx="2.5" fill="#fff" opacity="0.35" />
      <path
        d="M32 53c3 3.5 5 6 5 9.2a5 5 0 0 1-10 0c0-2 1-3.6 2.5-5.1.3 1.6 1.2 2.4 2.2 2.6-.6-2.4-.3-4.7.3-6.7z"
        fill="#fff"
        opacity="0.85"
      />
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Piezas de la vista                                                  */
/* ------------------------------------------------------------------ */

const ScopeChip = ({ children }) => <span className="cc-scope-chip">{children}</span>;

const SectionHeader = ({ icon, title, subtitle, scope }) => (
  <div className="cc-section__header">
    <span className="cc-icon-box">{icon}</span>
    <div className="cc-section__heading">
      <h3 className="cc-section__title">{title}</h3>
      {subtitle && <p className="cc-section__subtitle">{subtitle}</p>}
    </div>
    {scope && <ScopeChip>{scope}</ScopeChip>}
  </div>
);

const BrandFlame = ({ main, accent }) => {
  const gradientId = `cc-flame-${useId().replace(/:/g, '')}`;
  return (
    <svg width="30" height="34" viewBox="0 0 24 26" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor={main} />
          <stop offset="1" stopColor={accent} />
        </linearGradient>
      </defs>
      <path
        d="M12 1c1.8 3.7 6.4 6.9 6.4 12.8a6.4 6.4 0 0 1-12.8 0c0-3.1 1.5-5.2 3.3-7 .2 2.2 1.1 3.5 2.5 4C10.4 7.2 10.9 3.5 12 1z"
        fill={`url(#${gradientId})`}
      />
      <path d="M12 13c1.3 1.6 2.4 2.8 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.3.8-2.4 2.4-4.4z" fill="#fff" opacity="0.9" />
    </svg>
  );
};

const BrandCard = ({ brand }) => {
  const colors = getBrandColors(brand);
  const name = (brand.brand_name || '').toUpperCase();

  return (
    <article
      className="cc-brand"
      style={{ '--brand-main': colors.main, '--brand-accent': colors.accent }}
    >
      <div className="cc-brand__logo">
        <span className="cc-brand__flame"><BrandFlame main={colors.main} accent={colors.accent} /></span>
        <span className="cc-brand__name">{name}</span>
      </div>
      <div className="cc-brand__types">
        <div className="cc-brand__type">
          <Cylinder tone="normal" />
          <span className="cc-brand__type-label">Normal</span>
          <span className="cc-brand__type-value">{fmt(brand.normal)}</span>
        </div>
        <div className="cc-brand__type">
          <Cylinder tone="premium" />
          <span className="cc-brand__type-label">Premium</span>
          <span className="cc-brand__type-value">{fmt(brand.premium)}</span>
        </div>
      </div>
      <div className="cc-brand__total">
        <span className="cc-brand__total-label">Total {name}</span>
        <strong className="cc-brand__total-value">{fmt(brand.total)}</strong>
      </div>
    </article>
  );
};

const MoveCard = ({ tone, icon, title, value, description }) => (
  <article className={`cc-move cc-move--${tone}`}>
    <span className="cc-move__icon">{icon}</span>
    <div className="cc-move__body">
      <h4 className="cc-move__title">{title}</h4>
      <strong className="cc-move__value">{fmt(value)}</strong>
      <span className="cc-move__unit">{unitLabel(value)}</span>
      <p className="cc-move__desc">{description}</p>
    </div>
  </article>
);

const SummaryTile = ({ tone, icon, label, value }) => (
  <div className={`cc-tile cc-tile--${tone}`}>
    <span className="cc-tile__icon">{icon}</span>
    <div className="cc-tile__body">
      <span className="cc-tile__label">{label}</span>
      <strong className="cc-tile__value">{fmt(value)}</strong>
    </div>
  </div>
);

const FormulaChip = ({ tone, value, label }) => (
  <div className={`cc-formula__chip cc-formula__chip--${tone}`}>
    <strong>{fmt(value)}</strong>
    <span>{label}</span>
  </div>
);

const SupplierBalance = ({ net }) => {
  if (net > 0) return <span className="cc-balance cc-balance--owes-us">Nos debe {fmt(net)}</span>;
  if (net < 0) return <span className="cc-balance cc-balance--we-owe">Le debemos {fmt(Math.abs(net))}</span>;
  return <span className="cc-balance cc-balance--even">Cuadrado</span>;
};

/* ------------------------------------------------------------------ */
/* Componente principal                                                */
/* ------------------------------------------------------------------ */

export const CylinderControlDashboard = () => {
  const [warehouseId, setWarehouseId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  const { data: warehouses, fetchWarehouses, loading: loadingWarehouses } = useWarehouseApi();

  useEffect(() => {
    fetchWarehouses({ limit: 100 }).catch(() => {});
  }, [fetchWarehouses]);

  const loadControl = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError('');
    try {
      const response = await inventoryService.getCylinderControl(warehouseId || null);
      if (requestId === requestRef.current) setData(response.data);
    } catch (err) {
      if (requestId === requestRef.current) {
        setError(err.message || 'No se pudo cargar el control de balones');
      }
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [warehouseId]);

  useEffect(() => {
    loadControl();
  }, [loadControl]);

  // Si todas las marcas no caben en una fila junto a la tarjeta del total,
  // el total pasa a una franja debajo (la cantidad de marcas es dinámica).
  const fullRef = useRef(null);
  const [stackFull, setStackFull] = useState(false);
  const brandCount = data?.full?.by_brand?.length || 0;

  useEffect(() => {
    const el = fullRef.current;
    if (!el) return undefined;
    const check = () => {
      const needed =
        brandCount * BRAND_CARD_MIN_WIDTH +
        brandCount * FULL_GRID_GAP +
        FULL_TOTAL_CARD_WIDTH;
      setStackFull(el.clientWidth < needed);
    };
    check();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [brandCount, data]);

  const selectedWarehouse = warehouses.find(w => String(w.id) === String(warehouseId));
  const scopeLabel = selectedWarehouse ? `Almacén: ${selectedWarehouse.name}` : 'Todos los almacenes';
  const globalScope = warehouseId ? 'Toda la empresa' : null;
  const updated = formatUpdated(data?.generated_at);

  const control = data?.control;
  const full = data?.full;
  const suppliers = data?.suppliers || [];

  return (
    <div className="cc">
      {/* ===== Cabecera ===== */}
      <header className="cc-header">
        <div className="cc-header__brand">
          <span className="cc-icon-box cc-icon-box--lg"><DatabaseIcon size={28} /></span>
          <div>
            <h2 className="cc-header__title">Cuadre de Inventario</h2>
            <p className="cc-header__subtitle">Control total de tus balones y productos</p>
          </div>
        </div>

        <div className="cc-header__meta">
          <label className="cc-header__field">
            <span className="cc-header__field-icon"><WarehouseIcon size={26} /></span>
            <span className="cc-header__field-body">
              <span className="cc-header__field-label">Almacén</span>
              <select
                className="cc-header__select"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                disabled={loadingWarehouses}
              >
                <option value="">Todos los almacenes</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </span>
          </label>

          <span className="cc-header__divider" aria-hidden="true" />

          <button
            type="button"
            className="cc-header__updated"
            onClick={loadControl}
            disabled={loading}
            title="Actualizar datos"
          >
            <span className="cc-header__field-icon"><CalendarIcon size={26} /></span>
            <span className="cc-header__field-body">
              <span className="cc-header__field-label">Actualizado</span>
              <span className="cc-header__updated-value">{updated.date}</span>
              <span className="cc-header__updated-value">{updated.time}</span>
            </span>
            <RefreshIcon size={16} className={`cc-header__refresh ${loading ? 'cc-spin' : ''}`} />
          </button>
        </div>
      </header>

      {error && (
        <div className="cc-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={loadControl}>Reintentar</button>
        </div>
      )}

      {!data && loading && (
        <div className="cc-loading">
          <span className="cc-loading__spinner" />
          <span>Cargando control de balones...</span>
        </div>
      )}

      {data && (
        <div className={`cc-body ${loading ? 'cc-body--refreshing' : ''}`}>
          {/* ===== Total de balones en control ===== */}
          <section className="cc-hero">
            <div className="cc-hero__main">
              <span className="cc-icon-box cc-icon-box--xl"><DatabaseIcon size={34} /></span>
              <div className="cc-hero__content">
                <div className="cc-hero__title-row">
                  <h3 className="cc-hero__title">Total de Balones en Control</h3>
                  <span
                    className="cc-info-dot"
                    title="Solo balones propios de Aló Ganagas. Los balones de proveedores o clientes que están en nuestro poder no se suman."
                  >
                    i
                  </span>
                  {globalScope && <ScopeChip>{globalScope}</ScopeChip>}
                </div>
                <p className="cc-hero__formula">
                  Llenos + vacíos + prestados a clientes + en poder de proveedores
                </p>
                <div className="cc-hero__value-row">
                  <div className="cc-hero__value-group">
                    <span className="cc-hero__value">{fmt(control.total_in_control)}</span>
                    <span className="cc-hero__unit">{unitLabel(control.total_in_control)}</span>
                  </div>
                  <div className="cc-hero__note">
                    <span>Total de balones propios de Aló Ganagas, estén en almacén o en circulación.</span>
                    <ChartBarsFilled />
                  </div>
                </div>
              </div>
            </div>
            <div className="cc-hero__slogan" aria-hidden="true">
              <span>Más hogares</span>
              <span>con buena energía</span>
              <svg viewBox="0 0 200 24" className="cc-hero__swoosh">
                <path d="M4 20C60 8 130 2 196 4" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
          </section>

          {/* ===== Balones llenos por marca y tipo ===== */}
          <section className="cc-section">
            <SectionHeader
              icon={<FlameIcon size={24} />}
              title="Balones Llenos por Marca y Tipo"
              subtitle="Disponibles para la venta y entrega"
              scope={scopeLabel}
            />
            <div ref={fullRef} className={`cc-full ${stackFull ? 'cc-full--stacked' : ''}`}>
              <div className="cc-full__brands">
                {full.by_brand.length === 0 ? (
                  <p className="cc-empty-state">No hay balones de gas registrados.</p>
                ) : (
                  full.by_brand.map(brand => <BrandCard key={brand.brand_id} brand={brand} />)
                )}
              </div>

              <aside className="cc-full-total">
                <div className="cc-full-total__head">
                  <FlameIcon size={34} />
                  <span>Total<br />Balones Llenos</span>
                </div>
                <div className="cc-full-total__box">
                  <strong>{fmt(full.total)}</strong>
                  <span>{unitLabel(full.total)}</span>
                </div>
                <div className="cc-full-total__split">
                  <div>
                    <Cylinder tone="normal" />
                    <span>Normal</span>
                    <strong>{fmt(full.normal)}</strong>
                  </div>
                  <div>
                    <Cylinder tone="premium" />
                    <span>Premium</span>
                    <strong>{fmt(full.premium)}</strong>
                  </div>
                </div>
              </aside>
            </div>
          </section>

          {/* ===== Balones vacíos ===== */}
          <section className="cc-section">
            <SectionHeader
              icon={<DatabaseIcon size={24} />}
              title="Balones Vacíos (General)"
              subtitle="Sin distinguir marca ni tipo de balón"
              scope={scopeLabel}
            />
            <div className="cc-empty">
              <div className="cc-empty__card">
                <span className="cc-icon-box cc-icon-box--lg"><WarehouseIcon size={28} /></span>
                <div className="cc-empty__body">
                  <span className="cc-empty__label">Vacíos en almacén</span>
                  <strong className="cc-empty__value">{fmt(data.empty_in_warehouse)}</strong>
                  <span className="cc-empty__unit">{unitLabel(data.empty_in_warehouse)}</span>
                </div>
                <div className="cc-empty__art" aria-hidden="true">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <Cylinder key={i} tone="empty" />
                  ))}
                </div>
              </div>
              <p className="cc-note">
                Los balones vacíos se registran de forma general, sin separar marca ni tipo.
              </p>
            </div>
          </section>

          {/* ===== Movimientos de balones vacíos ===== */}
          <section className="cc-section">
            <SectionHeader
              icon={<SwapIcon size={24} />}
              title="Movimientos de Balones Vacíos"
              subtitle="Control de préstamos"
              scope={globalScope}
            />
            <div className="cc-moves">
              <MoveCard
                tone="green"
                icon={<UserIcon size={26} />}
                title="Clientes nos deben"
                value={control.customers_owe_us}
                description="Balones de Aló Ganagas en poder de clientes."
              />
              <MoveCard
                tone="blue"
                icon={<TruckIcon size={26} />}
                title="Proveedores nos deben"
                value={control.suppliers_owe_us}
                description="Balones de Aló Ganagas en poder de proveedores."
              />
              <MoveCard
                tone="orange"
                icon={<WarehouseIcon size={26} />}
                title="Debemos a proveedores"
                value={control.we_owe_suppliers}
                description="Balones de proveedores en nuestro poder."
              />
              <div className="cc-moves__info">
                <span className="cc-info-dot cc-info-dot--lg">i</span>
                <p>Estos controles son de cantidad de balones, no representan deudas de dinero.</p>
              </div>
            </div>

            {control.we_owe_customers > 0 && (
              <p className="cc-callout">
                Además debemos <strong>{fmt(control.we_owe_customers)} {unitLabel(control.we_owe_customers)}</strong> a
                clientes (balones de clientes en nuestro poder); tampoco se suman al total en control.
              </p>
            )}

            <div className="cc-suppliers">
              <div className="cc-suppliers__header">
                <span className="cc-suppliers__icon"><FactoryIcon size={20} /></span>
                <div>
                  <h4 className="cc-suppliers__title">Balones por proveedor</h4>
                  <p className="cc-suppliers__subtitle">Cuántos balones y con quién hay que cuadrar</p>
                </div>
              </div>

              {suppliers.length === 0 ? (
                <p className="cc-empty-state">No hay balones pendientes con proveedores.</p>
              ) : (
                <div className="cc-suppliers__table-wrap">
                  <table className="cc-suppliers__table">
                    <thead>
                      <tr>
                        <th>Proveedor</th>
                        <th className="cc-num">Nos deben</th>
                        <th className="cc-num">Les debemos</th>
                        <th className="cc-num">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suppliers.map(s => (
                        <tr key={s.supplier_id}>
                          <td>
                            <span className="cc-suppliers__name">{s.supplier_name}</span>
                            {s.supplier_ruc && <span className="cc-suppliers__ruc">RUC {s.supplier_ruc}</span>}
                          </td>
                          <td className="cc-num cc-num--blue">{fmt(s.owes_us)}</td>
                          <td className="cc-num cc-num--orange">{fmt(s.we_owe)}</td>
                          <td className="cc-num"><SupplierBalance net={s.net} /></td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>Total</td>
                        <td className="cc-num cc-num--blue">{fmt(control.suppliers_owe_us)}</td>
                        <td className="cc-num cc-num--orange">{fmt(control.we_owe_suppliers)}</td>
                        <td className="cc-num">
                          <SupplierBalance net={control.suppliers_owe_us - control.we_owe_suppliers} />
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* ===== Resumen general ===== */}
          <section className="cc-section">
            <SectionHeader
              icon={<BarsIcon size={24} />}
              title="Resumen General de Balones"
              scope={globalScope}
            />

            <div className="cc-tiles">
              <SummaryTile tone="green" icon={<Cylinder tone="green" />} label="Llenos" value={control.full_total} />
              <SummaryTile tone="blue" icon={<Cylinder tone="blue" />} label="Vacíos en almacén" value={control.empty_in_warehouse} />
              <SummaryTile tone="green" icon={<UserIcon size={30} />} label="Clientes nos deben" value={control.customers_owe_us} />
              <SummaryTile tone="blue" icon={<TruckIcon size={30} />} label="Proveedores nos deben" value={control.suppliers_owe_us} />
              <SummaryTile tone="orange" icon={<WarehouseIcon size={30} />} label="Debemos a proveedores" value={control.we_owe_suppliers} />
            </div>

            <div className="cc-formula">
              <div className="cc-formula__label">
                <DatabaseIcon size={34} />
                <div>
                  <strong>Total de Balones en Control</strong>
                  <span>(Balones propios de Aló Ganagas)</span>
                </div>
              </div>
              <div className="cc-formula__equation">
                <div className="cc-formula__result">
                  <strong>{fmt(control.total_in_control)}</strong>
                  <span>{unitLabel(control.total_in_control)}</span>
                </div>
                <span className="cc-formula__op">=</span>
                <FormulaChip tone="green" value={control.full_total} label="Llenos" />
                <span className="cc-formula__op">+</span>
                <FormulaChip tone="blue" value={control.empty_in_warehouse} label="Vacíos en almacén" />
                <span className="cc-formula__op">+</span>
                <FormulaChip tone="green" value={control.customers_owe_us} label="Clientes nos deben" />
                <span className="cc-formula__op">+</span>
                <FormulaChip tone="blue" value={control.suppliers_owe_us} label="Proveedores nos deben" />
                <span className="cc-formula__op">−</span>
                <FormulaChip tone="orange" value={control.we_owe_suppliers} label="Debemos a proveedores" />
                {control.we_owe_customers > 0 && (
                  <>
                    <span className="cc-formula__op">−</span>
                    <FormulaChip tone="orange" value={control.we_owe_customers} label="Debemos a clientes" />
                  </>
                )}
              </div>
            </div>

            <div className="cc-third-party">
              <span className="cc-third-party__icon"><BoxCheckIcon size={24} /></span>
              <div className="cc-third-party__text">
                <strong>Balones de Proveedores en Nuestro Poder</strong>
                <span>(No se incluye en el total de control)</span>
              </div>
              <div className="cc-third-party__pill">
                <strong>{fmt(control.we_owe_suppliers)}</strong>
                <span>{unitLabel(control.we_owe_suppliers)}</span>
              </div>
              <p className="cc-third-party__note">
                Este número corresponde a balones que pertenecen a proveedores y están temporalmente en
                Aló Ganagas. Como ya están contados dentro de los vacíos en almacén, se restan para no inflar el total.
              </p>
            </div>
          </section>
        </div>
      )}

      {/* ===== Conteo físico (cuadre editable) ===== */}
      <section className="cc-section">
        <SectionHeader
          icon={<ClipboardIcon size={24} />}
          title="Conteo Físico por Almacén"
          subtitle="Ingresa el stock real contado y aplica el cuadre"
          scope={selectedWarehouse ? `Almacén: ${selectedWarehouse.name}` : null}
        />
        {warehouseId ? (
          <InventoryReconciliationTable warehouseId={warehouseId} onApplied={loadControl} />
        ) : (
          <p className="cc-empty-state">
            Selecciona un almacén en la parte superior para registrar el conteo físico y aplicar el cuadre.
          </p>
        )}
      </section>
    </div>
  );
};
