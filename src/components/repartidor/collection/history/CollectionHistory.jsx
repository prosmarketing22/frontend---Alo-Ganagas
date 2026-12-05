import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collectionService } from '../../../../services/collectionService';
import { DateRangePicker } from '../../../common/DateRangePicker';
import { CbIcon } from '../CollectionIcons';
import { formatShortDate, methodLabel, money, unitLabel } from '../collectionUtils';
import { CollectionHistoryCard } from './CollectionHistoryCard';
import { CollectionHistoryDetailModal } from './CollectionHistoryDetailModal';
import { EMPTY_FILTERS, HISTORY_SCOPES, STATUS_OPTIONS, defaultDateRange } from './collectionHistoryUtils';
import './CollectionHistory.css';

const PAGE_SIZE = 15;
const SEARCH_DEBOUNCE_MS = 350;

/** Píldora con el selector nativo del celular encima (mismo patrón que el Historial de Pedidos) */
const SelectPill = ({ icon, label, allLabel, value, options, onChange }) => {
  const selected = options.find((option) => String(option.value) === String(value));
  return (
    <label className={`ch-pill ${selected ? 'ch-pill--active' : ''}`}>
      {icon && <CbIcon name={icon} size={16} />}
      <span className="ch-pill__text">{selected ? selected.label : label}</span>
      <CbIcon name="chevronDown" size={16} className="ch-pill__chevron" />
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
};

const SkeletonCard = () => <div className="cb-card cb-card--skeleton ch-skeleton" aria-hidden="true" />;

/** "03/11/2026 – 03/12/2026" o "Todas las fechas" */
const rangeText = (from, to) => {
  if (!from && !to) return 'Todas las fechas';
  if (from && to && from === to) return formatShortDate(from, { year: true });
  return `${from ? formatShortDate(from, { year: true }) : '…'} – ${to ? formatShortDate(to, { year: true }) : 'hoy'}`;
};

/**
 * HISTORIAL DE PAGOS del repartidor (réplica de 1.png), solo lectura. Une lo que antes eran las
 * pestañas "Pagados" e "Historial": pagos, devoluciones y recuperación de envases.
 *  - "Todos los cobros": los de todos los repartidores (cada repartidor ve los de sus compañeros).
 *  - "Mis cobros": solo los del repartidor que inició sesión (lo que antes era "Pagados").
 * Cada tarjeta es una visita: el pago y el recojo de vacíos al mismo cliente salen juntos.
 * Búsqueda universal siempre a la vista; el botón Filtrar abre fechas, alcance, repartidor,
 * tipo de pago y estado.
 *
 * @param {number} refreshKey   Al cambiar, se recarga en silencio la primera página
 * @param {'all'|'mine'} initialScope
 * @param {Function} onBack     Flecha "atrás" del encabezado (vuelve a Pendientes)
 */
export const CollectionHistory = ({ refreshKey = 0, initialScope = 'all', onBack }) => {
  const [scope, setScope] = useState(initialScope === 'mine' ? 'mine' : 'all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [defaults] = useState(defaultDateRange);
  const [filters, setFilters] = useState(() => ({ ...EMPTY_FILTERS, ...defaults }));
  const [panelOpen, setPanelOpen] = useState(false);
  const [options, setOptions] = useState({ collectors: [], payment_methods: [], me: null });
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const requestIdRef = useRef(0);

  // Opciones de filtros (repartidores y métodos); si fallan, los filtros quedan en "Todos"
  useEffect(() => {
    collectionService.getHistoryOptions()
      .then((result) => { if (result?.success) setOptions(result.data); })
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
    user_id: scope === 'all' ? filters.user_id : '',
    payment_method: filters.payment_method,
    status: filters.status
  }), [scope, search, filters]);

  const load = useCallback(async ({ page = 1, append = false, silent = false } = {}) => {
    const requestId = ++requestIdRef.current;
    if (append) setLoadingMore(true);
    else if (!silent) setLoading(true);
    setError(null);
    try {
      const result = await collectionService.listHistory(buildParams(page));
      if (requestId !== requestIdRef.current) return;
      const rows = result?.data || [];
      setItems((prev) => (append ? [...prev, ...rows.filter((row) => !prev.some((p) => p.id === row.id))] : rows));
      setPagination(result?.pagination || { page, total: rows.length, totalPages: 1 });
      if (!append) setSummary(result?.summary || null);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err.message || 'No se pudo cargar el historial de pagos');
      if (!append) setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [buildParams]);

  // Recargar al cambiar alcance, búsqueda o filtros
  useEffect(() => { load({ page: 1 }); }, [load]);

  // Refresco en segundo plano (p. ej. después de registrar un cobro)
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
    // Elegir un repartidor solo tiene sentido en "Todos los cobros"
    if (key === 'user_id' && value && scope === 'mine') setScope('all');
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const changeScope = (next) => {
    if (next === scope) return;
    if (next === 'mine') setFilters((prev) => ({ ...prev, user_id: '' }));
    setScope(next);
  };

  const clearAll = () => {
    setSearchInput('');
    setSearch('');
    setFilters({ ...EMPTY_FILTERS, ...defaults });
  };

  const datesChanged = filters.date_from !== defaults.date_from || filters.date_to !== defaults.date_to;
  // Filtros del panel (la búsqueda y el alcance se ven siempre)
  const panelCount = useMemo(() => {
    let count = 0;
    if (datesChanged) count += 1;
    if (scope === 'all' && filters.user_id) count += 1;
    if (filters.payment_method) count += 1;
    if (filters.status) count += 1;
    return count;
  }, [datesChanged, filters, scope]);
  const activeCount = panelCount + (search ? 1 : 0);

  const collectorOptions = useMemo(() => (options.collectors || []).map((c) => ({
    value: String(c.id),
    label: c.id === options.me ? `${c.full_name} (Tú)` : c.full_name
  })), [options.collectors, options.me]);

  const methodOptions = useMemo(() => (options.payment_methods || []).map((code) => ({
    value: code,
    label: methodLabel(code)
  })), [options.payment_methods]);

  // Resumen de lo que se está viendo (debajo de la búsqueda)
  const collectorName = scope === 'all' && filters.user_id
    ? collectorOptions.find((o) => o.value === String(filters.user_id))?.label
    : null;
  const statusName = STATUS_OPTIONS.find((o) => o.value === filters.status)?.label;

  const hasMore = pagination.page < pagination.totalPages;
  const total = pagination.total || 0;

  return (
    <section className="ch" aria-labelledby="ch-title">
      {/* Encabezado azul de 1.png: atrás · título · Filtrar */}
      <header className={`ch-band ${onBack ? '' : 'ch-band--no-back'}`}>
        {onBack && (
          <button type="button" className="ch-band__back" onClick={onBack} aria-label="Volver a Pendientes">
            <CbIcon name="back" size={22} strokeWidth={2.4} />
          </button>
        )}
        <div className="ch-band__text">
          <h2 id="ch-title">Historial de Pagos</h2>
          <p>Pagos, devoluciones y recuperación de envases</p>
        </div>
        <button
          type="button"
          className={`ch-band__filter ${panelOpen ? 'is-open' : ''}`}
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          aria-controls="ch-panel"
        >
          <CbIcon name="filter" size={18} strokeWidth={2.2} />
          <span>Filtrar</span>
          {panelCount > 0 && <span className="ch-band__count">{panelCount}</span>}
        </button>
      </header>

      {/* Búsqueda universal */}
      <label className="cb-search ch-search">
        <CbIcon name="search" size={19} />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Buscar por cliente, dirección, N° de cobro o pedido..."
          aria-label="Buscar por cliente, teléfono, dirección, número de cobro o número de pedido"
        />
        {searchInput && (
          <button type="button" onClick={() => setSearchInput('')} aria-label="Limpiar búsqueda">
            <CbIcon name="close" size={16} strokeWidth={2.6} />
          </button>
        )}
      </label>

      {/* Panel Filtrar: fechas, alcance, repartidor, tipo de pago y estado */}
      {panelOpen && (
        <div className="ch-panel" id="ch-panel">
          <div className="ch-panel__group">
            <span className="ch-panel__label">Fechas</span>
            <div className={`ch__dates ${filters.date_from ? 'ch__dates--active' : ''}`}>
              <DateRangePicker
                startDate={filters.date_from}
                endDate={filters.date_to}
                placeholder="Todas las fechas"
                onChange={({ startDate, endDate }) => setFilters((prev) => ({ ...prev, date_from: startDate || '', date_to: endDate || '' }))}
              />
            </div>
          </div>

          <div className="ch-panel__group">
            <span className="ch-panel__label">Mostrar</span>
            <div className="ch-scope" role="tablist" aria-label="Alcance del historial">
              {['all', 'mine'].map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={scope === key}
                  className={scope === key ? 'is-on' : ''}
                  onClick={() => changeScope(key)}
                  title={HISTORY_SCOPES[key].hint}
                >
                  <CbIcon name={key === 'mine' ? 'user' : 'users'} size={15} />
                  {HISTORY_SCOPES[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="ch-panel__group ch-filters">
            <SelectPill
              icon="users"
              label="Todos los repartidores"
              allLabel="Todos los repartidores"
              value={scope === 'all' ? filters.user_id : ''}
              options={collectorOptions}
              onChange={(value) => setFilter('user_id', value)}
            />
            <SelectPill
              icon="wallet"
              label="Tipo de pago"
              allLabel="Todos los tipos de pago"
              value={filters.payment_method}
              options={methodOptions}
              onChange={(value) => setFilter('payment_method', value)}
            />
          </div>

          <div className="ch-panel__group">
            <span className="ch-panel__label">Estado</span>
            <div className="ch-more__chips" role="radiogroup" aria-label="Estado del cobro">
              {[{ value: '', label: 'Todos' }, ...STATUS_OPTIONS].map((option) => (
                <button
                  key={option.value || 'ALL'}
                  type="button"
                  role="radio"
                  aria-checked={filters.status === option.value}
                  className={filters.status === option.value ? 'is-on' : ''}
                  onClick={() => setFilter('status', option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ch-panel__foot">
            <button type="button" className="ch-panel__clear" onClick={clearAll} disabled={activeCount === 0}>
              <CbIcon name="close" size={14} /> Limpiar filtros{activeCount > 0 ? ` (${activeCount})` : ''}
            </button>
            <button type="button" className="ch-panel__done" onClick={() => setPanelOpen(false)}>
              <CbIcon name="check" size={16} strokeWidth={2.6} /> Listo
            </button>
          </div>
        </div>
      )}

      {/* Qué se está viendo: fechas, alcance y filtros activos (tocar abre Filtrar) */}
      {!panelOpen && (
        <button type="button" className="ch-context" onClick={() => setPanelOpen(true)} aria-label="Cambiar filtros del historial">
          <span><CbIcon name="calendar" size={14} />{rangeText(filters.date_from, filters.date_to)}</span>
          <span><CbIcon name={scope === 'mine' ? 'user' : 'users'} size={14} />{collectorName || HISTORY_SCOPES[scope].label}</span>
          {filters.payment_method && <span><CbIcon name="wallet" size={14} />{methodLabel(filters.payment_method)}</span>}
          {statusName && <span><CbIcon name="filter" size={14} />{statusName}</span>}
        </button>
      )}

      {/* Indicadores del resultado (todas las páginas) */}
      {summary && !error && (
        <>
          <div className={`ch-kpis ${loading ? 'ch-kpis--loading' : ''}`}>
            <div className="ch-kpi ch-kpi--blue">
              <span className="ch-kpi__icon"><CbIcon name="cash" size={22} /></span>
              <span className="ch-kpi__text"><small>Total cobrado</small><strong>{money(summary.amount)}</strong></span>
            </div>
            <div className="ch-kpi ch-kpi--green">
              <span className="ch-kpi__icon"><CbIcon name="checkCircle" size={22} /></span>
              <span className="ch-kpi__text"><small>Pagos</small><strong>{summary.collections}</strong></span>
            </div>
            <div className="ch-kpi ch-kpi--violet">
              <span className="ch-kpi__icon"><CbIcon name="refresh" size={22} /></span>
              <span className="ch-kpi__text"><small>Devoluciones</small><strong>{summary.returns ?? Math.max((summary.records || 0) - (summary.collections || 0), 0)}</strong></span>
            </div>
          </div>
          <p className="ch-received">
            <span className="ch-received__balloon"><CbIcon name="balloon" size={16} /><b>{unitLabel(summary.balloons, 'balón', 'balones')}</b></span>
            <span className="ch-received__bidon"><CbIcon name="bidon" size={16} /><b>{unitLabel(summary.bidons, 'bidón', 'bidones')}</b></span>
            <span>vacíos recogidos</span>
            {activeCount > 0 && (
              <button type="button" className="ch-received__clear" onClick={clearAll}>
                Limpiar filtros ({activeCount}) <CbIcon name="close" size={13} />
              </button>
            )}
          </p>
        </>
      )}

      {/* Listado */}
      {loading && items.length === 0 ? (
        <div className="cb-list"><SkeletonCard /><SkeletonCard /></div>
      ) : error ? (
        <div className="cb-state" role="alert">
          <CbIcon name="alert" size={30} />
          <p>{error}</p>
          <button type="button" className="cb-btn-soft" onClick={() => load({ page: 1 })}><CbIcon name="refresh" size={16} /> Reintentar</button>
        </div>
      ) : items.length === 0 ? (
        <div className="cb-state">
          <CbIcon name="search" size={30} />
          <p><b>No se encontraron pagos ni devoluciones</b></p>
          <p>
            {activeCount > 0
              ? 'Prueba con otra búsqueda, otras fechas o quita algunos filtros.'
              : scope === 'mine' ? 'Aún no registras cobros ni devoluciones en estas fechas.' : 'No hay cobros ni devoluciones registrados en estas fechas.'}
          </p>
        </div>
      ) : (
        <>
          <div className={`cb-list ${loading ? 'cb-list--loading' : ''}`}>
            {items.map((row) => <CollectionHistoryCard key={row.id} row={row} onOpen={setSelected} />)}
          </div>
          {hasMore && (
            <button
              type="button"
              className="cb-btn-soft ch-more-btn"
              onClick={() => load({ page: pagination.page + 1, append: true })}
              disabled={loadingMore}
            >
              {loadingMore ? 'Cargando…' : `Ver más (${items.length} de ${total})`}
            </button>
          )}
        </>
      )}

      {selected && <CollectionHistoryDetailModal row={selected} onClose={() => setSelected(null)} />}
    </section>
  );
};

export default CollectionHistory;
