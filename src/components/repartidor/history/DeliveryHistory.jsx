import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import repartidorService from '../../../services/repartidorService';
import { UiIcon } from '../../ui/UiIcon';
import { DateRangePicker } from '../../common/DateRangePicker';
import { DeliveryHistoryCard } from './DeliveryHistoryCard';
import { DeliveryHistoryDetailModal } from './DeliveryHistoryDetailModal';
import {
  HISTORY_SCOPES,
  EMPTY_HISTORY_FILTERS,
  STATUS_FILTER_OPTIONS,
  PAYMENT_FILTER_OPTIONS,
  ORIGIN_FILTER_OPTIONS
} from './historyUtils';
import './DeliveryHistory.css';

const PAGE_SIZE = 15;
const SEARCH_DEBOUNCE_MS = 350;

const ChevronDownIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const HistoryListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="17" rx="2" />
    <path d="M16 2v4M8 2v4M3 9h18" />
    <path d="M7 13h4M7 17h7" />
  </svg>
);

/**
 * Filtro tipo píldora: muestra el nombre del filtro (o lo elegido) y usa el
 * selector nativo del celular para elegir.
 */
const FilterPill = ({ label, allLabel, value, options, onChange }) => {
  const selected = options.find((option) => String(option.value) === String(value));
  return (
    <label className={`dh-pill ${selected ? 'dh-pill--active' : ''}`}>
      <span className="dh-pill__text">{selected ? selected.label : label}</span>
      <span className="dh-pill__chevron"><ChevronDownIcon /></span>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
};

const SkeletonCard = () => (
  <div className="dh-card dh-card--skeleton" aria-hidden="true">
    <span className="dh-skeleton dh-skeleton--title" />
    <span className="dh-skeleton dh-skeleton--line" />
    <span className="dh-skeleton dh-skeleton--line dh-skeleton--short" />
    <span className="dh-skeleton dh-skeleton--block" />
  </div>
);

/**
 * Historial de Pedidos del repartidor.
 *  - "Mis entregas": pedidos que atendió el repartidor que inició sesión.
 *  - "Todas las entregas": pedidos de todos los repartidores.
 * Búsqueda universal (pedido, cliente, teléfono, dirección, producto, repartidor)
 * y filtros. Es una consulta de solo lectura: las tarjetas no tienen acciones.
 *
 * @param {number} refreshKey  Al cambiar, se recarga en silencio la primera página
 */
export const DeliveryHistory = ({ refreshKey = 0 }) => {
  const [scope, setScope] = useState('mine');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY_HISTORY_FILTERS);
  const [options, setOptions] = useState({ deliverers: [], products: [], me: null });
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const requestIdRef = useRef(0);

  // Opciones de filtros (repartidores y productos); si fallan, los filtros quedan en "Todos"
  useEffect(() => {
    repartidorService.getDeliveryHistoryOptions()
      .then((result) => {
        if (result?.success) setOptions(result.data);
      })
      .catch(() => {});
  }, []);

  // Búsqueda con espera corta para no consultar en cada tecla
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildParams = useCallback((page) => ({
    scope,
    page,
    limit: PAGE_SIZE,
    search,
    date_from: filters.date_from,
    date_to: filters.date_to,
    order_status: filters.order_status,
    payment_method: filters.payment_method,
    origin: filters.origin,
    product_id: filters.product_id,
    deliverer_id: scope === 'all' ? filters.deliverer_id : ''
  }), [scope, search, filters]);

  const load = useCallback(async ({ page = 1, append = false, silent = false } = {}) => {
    const requestId = ++requestIdRef.current;
    if (append) setLoadingMore(true);
    else if (!silent) setLoading(true);
    setError(null);
    try {
      const result = await repartidorService.getDeliveryHistory(buildParams(page));
      if (requestId !== requestIdRef.current) return;
      const rows = result?.data || [];
      setItems((prev) => (append ? [...prev, ...rows.filter((row) => !prev.some((p) => p.id === row.id))] : rows));
      setPagination(result?.pagination || { page, total: rows.length, totalPages: 1 });
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err.message || 'No se pudo cargar el historial');
      if (!append) setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [buildParams]);

  // Recargar al cambiar pestaña, búsqueda o filtros
  useEffect(() => {
    load({ page: 1 });
  }, [load]);

  // Refresco en segundo plano (entrega confirmada, volver a la app, aviso de pedido)
  const paginationRef = useRef(pagination);
  paginationRef.current = pagination;
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (refreshKey === 0) return;
    // Si ya cargó más páginas, no se reinicia la lista mientras la revisa
    if (paginationRef.current.page > 1) return;
    loadRef.current({ page: 1, silent: true });
  }, [refreshKey]);

  const setFilter = (key, value) => {
    // Elegir un repartidor solo tiene sentido en "Todas las entregas"
    if (key === 'deliverer_id' && value && scope === 'mine') setScope('all');
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const changeScope = (next) => {
    if (next === scope) return;
    if (next === 'mine') setFilters((prev) => ({ ...prev, deliverer_id: '' }));
    setScope(next);
  };

  const clearAll = () => {
    setSearchInput('');
    setSearch('');
    setFilters(EMPTY_HISTORY_FILTERS);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.date_from || filters.date_to) count += 1;
    ['order_status', 'payment_method', 'origin', 'product_id'].forEach((key) => {
      if (filters[key]) count += 1;
    });
    if (scope === 'all' && filters.deliverer_id) count += 1;
    if (search) count += 1;
    return count;
  }, [filters, search, scope]);

  const productOptions = useMemo(
    () => (options.products || []).map((p) => ({ value: String(p.id), label: p.name })),
    [options.products]
  );

  const delivererOptions = useMemo(
    () => (options.deliverers || []).map((d) => ({
      value: String(d.id),
      label: d.id === options.me ? `${d.full_name} (Tú)` : d.full_name
    })),
    [options.deliverers, options.me]
  );

  const hasMore = pagination.page < pagination.totalPages;
  const total = pagination.total || 0;

  return (
    <section className="dh" aria-labelledby="dh-title">
      {/* Encabezado */}
      <div className="dh__head">
        <span className="dh__head-icon"><HistoryListIcon /></span>
        <div className="dh__head-text">
          <h2 id="dh-title">Historial de Pedidos</h2>
          <p>Revisa tus entregas anteriores y las de otros repartidores.</p>
        </div>
        <button
          type="button"
          className="dh__refresh"
          onClick={() => load({ page: 1 })}
          disabled={loading}
          aria-label="Actualizar historial"
          title="Actualizar"
        >
          <UiIcon name="refresh" size={16} strokeWidth={2.4} />
        </button>
      </div>

      {/* Mis entregas / Todas las entregas */}
      <div className="dh-tabs" role="tablist" aria-label="Alcance del historial">
        {Object.entries(HISTORY_SCOPES).map(([key, { label, hint }]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={scope === key}
            className={`dh-tab ${scope === key ? 'dh-tab--active' : ''}`}
            onClick={() => changeScope(key)}
          >
            <UiIcon name={key === 'mine' ? 'userFilled' : 'users'} size={18} />
            <span className="dh-tab__text">
              <strong>{label}</strong>
              <small>({hint})</small>
            </span>
          </button>
        ))}
      </div>

      {/* Búsqueda universal */}
      <div className="dh-search">
        <UiIcon name="search" size={17} className="dh-search__icon" />
        <input
          type="search"
          inputMode="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Pedido, cliente, teléfono o dirección"
          aria-label="Buscar por Nº de pedido, cliente, teléfono, dirección o producto"
          title="Busca por Nº de pedido, cliente, teléfono, dirección, producto o repartidor"
          enterKeyHint="search"
        />
        {searchInput && (
          <button
            type="button"
            className="dh-search__clear"
            onClick={() => setSearchInput('')}
            aria-label="Limpiar búsqueda"
          >
            <UiIcon name="close" size={16} strokeWidth={2.6} />
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="dh-filters">
        <div className={`dh-pill dh-pill--date ${filters.date_from ? 'dh-pill--active' : ''}`}>
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            placeholder="Fechas"
            onChange={({ startDate, endDate }) => setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate }))}
          />
        </div>
        <FilterPill
          label="Estado"
          allLabel="Todos los estados"
          value={filters.order_status}
          options={STATUS_FILTER_OPTIONS}
          onChange={(value) => setFilter('order_status', value)}
        />
        <FilterPill
          label="Tipo de pago"
          allLabel="Todas las formas de pago"
          value={filters.payment_method}
          options={PAYMENT_FILTER_OPTIONS}
          onChange={(value) => setFilter('payment_method', value)}
        />
        <FilterPill
          label="Origen"
          allLabel="Todos los orígenes"
          value={filters.origin}
          options={ORIGIN_FILTER_OPTIONS}
          onChange={(value) => setFilter('origin', value)}
        />
        <FilterPill
          label="Producto"
          allLabel="Todos los productos"
          value={filters.product_id}
          options={productOptions}
          onChange={(value) => setFilter('product_id', value)}
        />
        <FilterPill
          label="Repartidor"
          allLabel="Todos los repartidores"
          value={scope === 'all' ? filters.deliverer_id : ''}
          options={delivererOptions}
          onChange={(value) => setFilter('deliverer_id', value)}
        />
      </div>

      {/* Resumen de resultados */}
      <div className="dh-summary">
        <span>
          {loading
            ? 'Buscando pedidos…'
            : `${total} pedido${total !== 1 ? 's' : ''} · ${HISTORY_SCOPES[scope].label}`}
        </span>
        {activeFilterCount > 0 && (
          <button type="button" className="dh-summary__clear" onClick={clearAll}>
            Limpiar filtros ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Listado */}
      {loading ? (
        <div className="dh-list">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <div className="dh-empty dh-empty--error" role="alert">
          <UiIcon name="alert" size={28} />
          <p>{error}</p>
          <button type="button" className="dh-btn" onClick={() => load({ page: 1 })}>Reintentar</button>
        </div>
      ) : items.length === 0 ? (
        <div className="dh-empty">
          <UiIcon name="search" size={28} />
          <strong>No se encontraron pedidos</strong>
          <p>
            {activeFilterCount > 0
              ? 'Prueba con otra búsqueda o quita algunos filtros.'
              : scope === 'mine'
                ? 'Aún no tienes entregas registradas.'
                : 'Todavía no hay entregas registradas.'}
          </p>
        </div>
      ) : (
        <>
          <div className="dh-list">
            {items.map((order) => (
              <DeliveryHistoryCard key={order.id} order={order} onOpen={setSelected} />
            ))}
          </div>
          {hasMore && (
            <button
              type="button"
              className="dh-btn dh-btn--more"
              onClick={() => load({ page: pagination.page + 1, append: true })}
              disabled={loadingMore}
            >
              {loadingMore ? 'Cargando…' : `Ver más pedidos (${items.length} de ${total})`}
            </button>
          )}
        </>
      )}

      {selected && (
        <DeliveryHistoryDetailModal order={selected} onClose={() => setSelected(null)} />
      )}
    </section>
  );
};
