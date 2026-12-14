import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import repartidorService from '../../services/repartidorService';
import { useSocket } from '../../features/socket/SocketContext';
import { UiIcon } from '../../components/ui';
import { Cylinder, BrandFlame } from '../../components/inventory/CylinderArt';
import { fmt, unitLabel, formatUpdated, getBrandColors } from '../../utils/cylinderControl';
import { isUnitProductType } from '../../utils/constants';
import './RepartidorInventarioPage.css';

/**
 * Cuadre de Inventario — App del Repartidor (SOLO LECTURA).
 * Misma información que el módulo de Gerencia (GET /api/repartidor/inventory):
 * llenos por marca y tipo, vacíos, prestados a clientes, en poder de proveedores y
 * el stock en sistema por producto para compararlo con el conteo físico.
 * Se actualiza solo: cada 30 s con la app visible, al volver a la app y al reconectar.
 */

const AUTO_REFRESH_MS = 30000;
const WAREHOUSE_STORAGE_KEY = 'rep-inventario-almacen';

const readStoredWarehouse = () => {
  try {
    return localStorage.getItem(WAREHOUSE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

const storeWarehouse = (value) => {
  try {
    if (value) localStorage.setItem(WAREHOUSE_STORAGE_KEY, value);
    else localStorage.removeItem(WAREHOUSE_STORAGE_KEY);
  } catch {
    /* almacenamiento no disponible: solo se pierde la preferencia */
  }
};

const BALLOON_TYPE_LABEL = { NORMAL: 'Normal', PREMIUM: 'Premium' };

/* ------------------------------------------------------------------ */
/* Piezas                                                              */
/* ------------------------------------------------------------------ */

const ScopeChip = ({ children }) => (children ? <span className="rinv-chip">{children}</span> : null);

const SectionTitle = ({ icon, title, subtitle, scope }) => (
  <div className="rinv-section-title">
    <span className="rinv-section-title__icon"><UiIcon name={icon} size={20} strokeWidth={2.2} /></span>
    <div className="rinv-section-title__text">
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
      <ScopeChip>{scope}</ScopeChip>
    </div>
  </div>
);

const StatTile = ({ id, tone, art, label, value, openCard, onToggle }) => {
  const open = openCard === id;
  return (
    <button
      type="button"
      className={`rinv-stat rinv-stat--${tone}${open ? ' rinv-stat--open' : ''}`}
      onClick={() => onToggle(id)}
      aria-expanded={open}
      aria-controls={`rinv-detail-${id}`}
    >
      <span className="rinv-stat__art">{art}</span>
      <span className="rinv-stat__body">
        <span className="rinv-stat__label">{label}</span>
        <strong className="rinv-stat__value">{fmt(value)}</strong>
        <span className="rinv-stat__unit">{unitLabel(value)}</span>
      </span>
      <span className="rinv-stat__chevron"><UiIcon name="chevronRight" size={18} strokeWidth={2.6} /></span>
    </button>
  );
};

const SupplierBalance = ({ net }) => {
  if (net > 0) return <span className="rinv-balance rinv-balance--owes-us">Nos debe {fmt(net)}</span>;
  if (net < 0) return <span className="rinv-balance rinv-balance--we-owe">Le debemos {fmt(Math.abs(net))}</span>;
  return <span className="rinv-balance">Cuadrado</span>;
};

const StatDetail = ({ id, data, scopeLabel }) => {
  const { full, control, suppliers } = data;

  let content = null;
  if (id === 'full') {
    content = (
      <>
        <p className="rinv-detail__lead">
          Balones llenos disponibles para la venta y entrega · <strong>{scopeLabel}</strong>
        </p>
        <div className="rinv-detail__split">
          <div>
            <Cylinder tone="normal" className="rinv-cyl rinv-cyl--md" />
            <span>Normal</span>
            <strong>{fmt(full.normal)}</strong>
          </div>
          <div>
            <Cylinder tone="premium" className="rinv-cyl rinv-cyl--md" />
            <span>Premium</span>
            <strong>{fmt(full.premium)}</strong>
          </div>
        </div>
      </>
    );
  } else if (id === 'empty') {
    content = (
      <>
        <p className="rinv-detail__lead">
          Vacíos en almacén · <strong>{scopeLabel}</strong>
        </p>
        <p className="rinv-detail__text">
          Los balones vacíos se registran de forma general, sin separar marca ni tipo de balón.
        </p>
      </>
    );
  } else if (id === 'customers') {
    content = (
      <>
        <p className="rinv-detail__lead">Balones de Aló Ganagas en poder de clientes · <strong>Toda la empresa</strong></p>
        <p className="rinv-detail__text">
          Préstamos pendientes de devolución. Son cantidades de balones, no deudas de dinero.
        </p>
        {control.we_owe_customers > 0 && (
          <p className="rinv-detail__note">
            Además debemos <strong>{fmt(control.we_owe_customers)} {unitLabel(control.we_owe_customers)}</strong> a
            clientes (están en nuestro poder); no suman al total en control.
          </p>
        )}
      </>
    );
  } else if (id === 'suppliers') {
    content = (
      <>
        <p className="rinv-detail__lead">Balones de Aló Ganagas en poder de proveedores · <strong>Toda la empresa</strong></p>
        {suppliers.length === 0 ? (
          <p className="rinv-detail__text">No hay balones pendientes con proveedores.</p>
        ) : (
          <ul className="rinv-suppliers">
            {suppliers.map(s => (
              <li key={s.supplier_id}>
                <span className="rinv-suppliers__name">{s.supplier_name}</span>
                <span className="rinv-suppliers__nums">
                  <span>Nos deben <strong>{fmt(s.owes_us)}</strong></span>
                  <span>Les debemos <strong>{fmt(s.we_owe)}</strong></span>
                </span>
                <SupplierBalance net={s.net} />
              </li>
            ))}
          </ul>
        )}
        {control.we_owe_suppliers > 0 && (
          <p className="rinv-detail__note">
            Debemos <strong>{fmt(control.we_owe_suppliers)} {unitLabel(control.we_owe_suppliers)}</strong> a
            proveedores: están en nuestro poder y ya se cuentan dentro de los vacíos.
          </p>
        )}
      </>
    );
  }

  return (
    <div id={`rinv-detail-${id}`} className={`rinv-detail rinv-detail--${id}`} role="region">
      {content}
    </div>
  );
};

const BrandTile = ({ brand }) => {
  const colors = getBrandColors(brand);
  return (
    <article className="rinv-brand" style={{ '--brand-main': colors.main, '--brand-accent': colors.accent }}>
      <div className="rinv-brand__head">
        <BrandFlame main={colors.main} accent={colors.accent} width={24} height={27} />
        <span className="rinv-brand__name">{brand.brand_name}</span>
      </div>
      <div className="rinv-brand__total">
        <strong>{fmt(brand.total)}</strong>
        <span>{unitLabel(brand.total)}</span>
      </div>
      <div className="rinv-brand__types">
        <span>Normal <b>{fmt(brand.normal)}</b></span>
        <span>Premium <b>{fmt(brand.premium)}</b></span>
      </div>
    </article>
  );
};

const ProductRow = ({ product }) => (
  <li className={`rinv-product${product.stock === 0 ? ' rinv-product--zero' : ''}`}>
    <span className="rinv-product__info">
      <span className="rinv-product__name">{product.product_name}</span>
      <span className="rinv-product__meta">
        {product.balloon_type && (
          <span className={`rinv-type rinv-type--${product.balloon_type.toLowerCase()}`}>
            {BALLOON_TYPE_LABEL[product.balloon_type]}
          </span>
        )}
        {product.product_code}
      </span>
    </span>
    <strong className="rinv-product__stock">
      {fmt(product.stock)}
      {product.unit_abbreviation && isUnitProductType(product.product_type) && (
        <small> {product.unit_abbreviation}</small>
      )}
    </strong>
  </li>
);

const sumStock = (items) => items.reduce((acc, p) => acc + p.stock, 0);

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

export const RepartidorInventarioPage = () => {
  const { socket } = useSocket();
  const [warehouseId, setWarehouseId] = useState(readStoredWarehouse);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [staleError, setStaleError] = useState('');
  const [openCard, setOpenCard] = useState(null);
  const [showInfo, setShowInfo] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(async ({ silent = false } = {}) => {
    const requestId = ++requestRef.current;
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const response = await repartidorService.getInventoryControl(warehouseId || null);
      if (requestId !== requestRef.current) return;
      setData(response.data);
      setError('');
      setStaleError('');
    } catch (err) {
      if (requestId !== requestRef.current) return;
      // El almacén guardado ya no está activo: se vuelve a "Todos"
      if (err.status === 404 && warehouseId) {
        storeWarehouse('');
        setWarehouseId('');
        return;
      }
      const message = err.message || 'No se pudo cargar el cuadre de inventario';
      if (silent) setStaleError(message);
      else setError(message);
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [warehouseId]);

  // Carga inicial y al cambiar de almacén
  useEffect(() => {
    load();
  }, [load]);

  // Actualización automática desde el inventario central
  const silentLoadRef = useRef(load);
  useEffect(() => {
    silentLoadRef.current = load;
  }, [load]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') silentLoadRef.current({ silent: true });
    };
    const timer = setInterval(refreshIfVisible, AUTO_REFRESH_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);
    window.addEventListener('focus', refreshIfVisible);
    if (socket) socket.on('connect', refreshIfVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.removeEventListener('focus', refreshIfVisible);
      if (socket) socket.off('connect', refreshIfVisible);
    };
  }, [socket]);

  const handleWarehouseChange = (event) => {
    const value = event.target.value;
    storeWarehouse(value);
    setWarehouseId(value);
  };

  const toggleCard = (id) => setOpenCard(current => (current === id ? null : id));

  const warehouses = data?.warehouses || [];
  const selectedWarehouse = warehouses.find(w => String(w.id) === String(warehouseId));
  const scopeLabel = selectedWarehouse ? `Almacén: ${selectedWarehouse.name}` : 'Todos los almacenes';
  const globalScope = warehouseId ? 'Toda la empresa' : null;
  const updated = formatUpdated(data?.generated_at);

  const groups = useMemo(() => {
    const products = data?.stock?.products || [];
    const gas = products.filter(p => p.product_type === 'BALON_GAS');
    const water = products.filter(p => p.product_type === 'BIDON_AGUA');
    const others = products.filter(p => p.product_type !== 'BALON_GAS' && p.product_type !== 'BIDON_AGUA');

    const gasBrands = [];
    const byBrand = new Map();
    gas.forEach(p => {
      const key = p.brand_id ?? 'none';
      if (!byBrand.has(key)) {
        const group = { brand_id: p.brand_id, brand_name: p.brand_name || 'Sin marca', items: [] };
        byBrand.set(key, group);
        gasBrands.push(group);
      }
      byBrand.get(key).items.push(p);
    });

    return {
      gasBrands,
      gasTotal: sumStock(gas),
      water,
      waterTotal: sumStock(water),
      others
    };
  }, [data]);

  const control = data?.control;
  const thirdParty = control ? control.we_owe_suppliers + control.we_owe_customers : 0;
  const emptyContainers = data?.stock?.empty_containers || { BALON_GAS: 0, BIDON_AGUA: 0 };

  return (
    <div className="rinv">
      {/* ===== Título ===== */}
      <header className="rinv-head">
        <div className="rinv-head__row">
          <span className="rinv-head__emoji" aria-hidden="true">📦</span>
          <h1 className="rinv-head__title">Cuadre de Inventario</h1>
          <span className="rinv-readonly" title="Módulo de consulta: no permite modificar el inventario">
            <UiIcon name="lock" size={14} strokeWidth={2.6} />
            Solo lectura
          </span>
        </div>
        <p className="rinv-head__subtitle">Control total de tus balones y productos</p>
      </header>

      {/* ===== Almacén y actualización ===== */}
      <section className="rinv-card rinv-toolbar">
        <div className="rinv-toolbar__top">
          <div className="rinv-toolbar__brand">
            <span className="rinv-icon-box"><UiIcon name="database" size={26} strokeWidth={2.2} /></span>
            <strong>Cuadre de<br />Inventario</strong>
          </div>
          <span className="rinv-toolbar__divider" aria-hidden="true" />
          <button
            type="button"
            className="rinv-toolbar__updated"
            onClick={() => load({ silent: Boolean(data) })}
            disabled={loading || refreshing}
            title="Actualizar ahora"
          >
            <UiIcon name="calendar" size={30} strokeWidth={1.9} />
            <span className="rinv-toolbar__updated-text">
              <span>Actualizado</span>
              <strong>{updated.date}</strong>
              <strong>{updated.time}</strong>
            </span>
            <span className={`rinv-toolbar__refresh${loading || refreshing ? ' rinv-spin' : ''}`}>
              <UiIcon name="refresh" size={15} strokeWidth={2.4} />
            </span>
          </button>
        </div>

        <label className="rinv-toolbar__warehouse">
          <UiIcon name="warehouse" size={24} strokeWidth={2} />
          <span className="rinv-toolbar__warehouse-label">Almacén</span>
          <select value={warehouseId} onChange={handleWarehouseChange} disabled={!data && loading}>
            <option value="">Todos</option>
            {warehouses.map(w => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </label>

        <p className="rinv-toolbar__auto">
          <span className="rinv-live-dot" aria-hidden="true" />
          Se actualiza solo desde el inventario central
        </p>
      </section>

      {error && !data && (
        <div className="rinv-alert rinv-alert--error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => load()}>Reintentar</button>
        </div>
      )}

      {staleError && data && (
        <div className="rinv-alert rinv-alert--warning" role="status">
          <span>No se pudo actualizar. Mostrando datos de las {updated.time}.</span>
          <button type="button" onClick={() => load({ silent: true })}>Reintentar</button>
        </div>
      )}

      {!data && loading && (
        <div className="rinv-loading">
          <span className="rinv-loading__spinner" />
          <span>Cargando inventario...</span>
        </div>
      )}

      {data && (
        <div className={`rinv-body${loading ? ' rinv-body--loading' : ''}`}>
          {/* ===== Total en control ===== */}
          <section className="rinv-card rinv-hero">
            <div className="rinv-hero__main">
              <span className="rinv-icon-box rinv-icon-box--lg"><UiIcon name="database" size={32} strokeWidth={2.2} /></span>
              <div className="rinv-hero__content">
                <div className="rinv-hero__title-row">
                  <h2>Total de Balones en Control</h2>
                  <button
                    type="button"
                    className="rinv-info"
                    onClick={() => setShowInfo(v => !v)}
                    aria-expanded={showInfo}
                    aria-label="¿Qué incluye este total?"
                  >
                    i
                  </button>
                </div>
                <div className="rinv-hero__value">
                  <strong>{fmt(control.total_in_control)}</strong>
                  <span>{unitLabel(control.total_in_control)}</span>
                </div>
              </div>
              <p className="rinv-hero__formula">
                Llenos + vacíos + prestados a clientes + en poder de proveedores
              </p>
            </div>
            {thirdParty > 0 && (
              <p className="rinv-hero__deduct">
                Se restan <strong>{fmt(thirdParty)} {unitLabel(thirdParty)}</strong> de terceros que están en nuestro
                poder (ya contados dentro de los vacíos).
              </p>
            )}
            {showInfo && (
              <p className="rinv-hero__info">
                Solo balones propios de Aló Ganagas, estén en almacén o en circulación. Este total es siempre de
                toda la empresa; el almacén elegido solo cambia llenos, vacíos y el detalle por producto.
              </p>
            )}
            <ScopeChip>{globalScope}</ScopeChip>
          </section>

          {/* ===== Llenos, vacíos, clientes y proveedores ===== */}
          <section className="rinv-stats" aria-label="Resumen de balones">
            <StatTile
              id="full"
              tone="green"
              art={<Cylinder tone="green" className="rinv-cyl" />}
              label="Balones Llenos"
              value={data.full.total}
              openCard={openCard}
              onToggle={toggleCard}
            />
            <StatTile
              id="empty"
              tone="blue"
              art={<Cylinder tone="blue" className="rinv-cyl" />}
              label="Balones Vacíos"
              value={data.empty_in_warehouse}
              openCard={openCard}
              onToggle={toggleCard}
            />
            {(openCard === 'full' || openCard === 'empty') && (
              <StatDetail id={openCard} data={data} scopeLabel={scopeLabel} />
            )}
            <StatTile
              id="customers"
              tone="orange"
              art={<UiIcon name="users" size={34} strokeWidth={2.2} />}
              label="Prestados a Clientes"
              value={control.customers_owe_us}
              openCard={openCard}
              onToggle={toggleCard}
            />
            <StatTile
              id="suppliers"
              tone="purple"
              art={<UiIcon name="truck" size={34} strokeWidth={2.2} />}
              label="En Poder de Proveedores"
              value={control.suppliers_owe_us}
              openCard={openCard}
              onToggle={toggleCard}
            />
            {(openCard === 'customers' || openCard === 'suppliers') && (
              <StatDetail id={openCard} data={data} scopeLabel={scopeLabel} />
            )}
          </section>

          {/* ===== Detalle por marca ===== */}
          <section className="rinv-card">
            <SectionTitle icon="barChart" title="Detalle por Marca" subtitle="Balones llenos por marca y tipo" scope={scopeLabel} />
            {data.full.by_brand.length === 0 ? (
              <p className="rinv-empty">No hay balones de gas registrados.</p>
            ) : (
              <div className="rinv-brands">
                {data.full.by_brand.map(brand => <BrandTile key={brand.brand_id} brand={brand} />)}
              </div>
            )}
          </section>

          {/* ===== Cantidades en sistema para el conteo físico ===== */}
          <section className="rinv-card">
            <SectionTitle
              icon="list"
              title="Cantidades en Sistema"
              subtitle="Compáralas con tu conteo físico"
              scope={scopeLabel}
            />

            {!warehouseId && warehouses.length > 1 && (
              <p className="rinv-hint">
                <UiIcon name="info" size={15} />
                Elige tu almacén arriba para ver solo lo que debe haber en él.
              </p>
            )}

            <details className="rinv-group" open>
              <summary className="rinv-group__summary">
                <Cylinder tone="green" className="rinv-cyl rinv-cyl--sm" />
                <span>Balones de gas llenos</span>
                <strong>{fmt(groups.gasTotal)}</strong>
                <UiIcon name="chevronDown" size={18} strokeWidth={2.4} className="rinv-group__chevron" />
              </summary>
              {groups.gasBrands.length === 0 ? (
                <p className="rinv-empty">No hay balones de gas registrados.</p>
              ) : (
                groups.gasBrands.map(group => {
                  const colors = getBrandColors(group);
                  return (
                    <div key={group.brand_id ?? 'none'} className="rinv-brand-block">
                      <div className="rinv-brand-block__head">
                        <BrandFlame main={colors.main} accent={colors.accent} width={16} height={18} />
                        <span>{group.brand_name}</span>
                        <strong>{fmt(sumStock(group.items))}</strong>
                      </div>
                      <ul className="rinv-products">
                        {group.items.map(p => <ProductRow key={p.product_id} product={p} />)}
                      </ul>
                    </div>
                  );
                })
              )}
            </details>

            <div className="rinv-empty-row">
              <Cylinder tone="empty" className="rinv-cyl rinv-cyl--sm" />
              <span>
                Balones vacíos
                <small>General, sin marca ni tipo</small>
              </span>
              <strong>{fmt(emptyContainers.BALON_GAS)}</strong>
            </div>

            {groups.water.length > 0 && (
              <details className="rinv-group">
                <summary className="rinv-group__summary">
                  <span className="rinv-group__emoji" aria-hidden="true">💧</span>
                  <span>Bidones de agua llenos</span>
                  <strong>{fmt(groups.waterTotal)}</strong>
                  <UiIcon name="chevronDown" size={18} strokeWidth={2.4} className="rinv-group__chevron" />
                </summary>
                <ul className="rinv-products">
                  {groups.water.map(p => <ProductRow key={p.product_id} product={p} />)}
                </ul>
                <div className="rinv-empty-row rinv-empty-row--inner">
                  <span className="rinv-group__emoji rinv-group__emoji--muted" aria-hidden="true">💧</span>
                  <span>Bidones vacíos</span>
                  <strong>{fmt(emptyContainers.BIDON_AGUA)}</strong>
                </div>
              </details>
            )}

            {groups.others.length > 0 && (
              <details className="rinv-group">
                <summary className="rinv-group__summary">
                  <UiIcon name="box" size={20} strokeWidth={2} />
                  <span>Otros productos</span>
                  <UiIcon name="chevronDown" size={18} strokeWidth={2.4} className="rinv-group__chevron" />
                </summary>
                <ul className="rinv-products">
                  {groups.others.map(p => <ProductRow key={p.product_id} product={p} />)}
                </ul>
              </details>
            )}
          </section>

          <p className="rinv-footnote">
            <UiIcon name="lock" size={15} strokeWidth={2.4} />
            <span>
              Módulo de solo consulta: no modifica el inventario. Si tu conteo no coincide, avisa a Gerencia o Base
              para que registren el ajuste.
            </span>
          </p>
        </div>
      )}
    </div>
  );
};

export default RepartidorInventarioPage;
