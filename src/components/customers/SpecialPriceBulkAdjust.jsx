import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { specialPriceAdjustmentService } from '../../services/specialPriceAdjustmentService';
import { CustomerAddress } from '../common/CustomerIdentity';
import { SpecialPriceAdjustHistory } from './SpecialPriceAdjustHistory';
import { matchesCustomer } from '../../utils/textSearch';
import '../../styles/components/specialPriceBulkAdjust.css';

// ============================================================
// AJUSTE MASIVO DE PRECIOS ESPECIALES (solo Gerencia)
// Sube o baja (monto fijo o %) los precios especiales YA configurados, de
// todos los clientes o de uno solo, para todos los productos o uno. Muestra
// la vista previa, pide confirmación y deja historial con reversión.
// ============================================================

const money = (value) => `S/ ${(Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const count = (value) => (Number(value) || 0).toLocaleString('en-US');

export const formatAdjustment = ({ direction, mode, value }) => {
  const sign = direction === 'INCREMENTO' ? '+' : '−';
  return mode === 'PORCENTAJE' ? `${sign} ${Number(value)}%` : `${sign} ${money(value)}`;
};

const formatDelta = (amount) => `${amount >= 0 ? '+' : '−'} ${money(Math.abs(amount))}`;

/* ---------- Íconos ---------- */
const TagIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
    <circle cx="7.5" cy="7.5" r="1.6" fill="currentColor" />
  </svg>
);
const InfoIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="10" /><line x1="12" y1="11" x2="12" y2="17" /><circle cx="12" cy="7.5" r="1" fill="currentColor" />
  </svg>
);
const ArrowUp = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="12" y1="20" x2="12" y2="5" /><polyline points="5 11 12 4 19 11" />
  </svg>
);
const ArrowDown = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="12" y1="4" x2="12" y2="19" /><polyline points="5 13 12 20 19 13" />
  </svg>
);
const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 5C6.5 5 2.3 8.6 1 12c1.3 3.4 5.5 7 11 7s9.7-3.6 11-7c-1.3-3.4-5.5-7-11-7zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-2.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
  </svg>
);
const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="7.5" r="4.5" /><path d="M3.5 21c0-4.4 3.8-7.5 8.5-7.5s8.5 3.1 8.5 7.5z" />
  </svg>
);
const UsersIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="9" cy="8" r="3.6" /><path d="M2 20c0-3.6 3.1-6 7-6s7 2.4 7 6z" />
    <circle cx="17" cy="9" r="2.8" opacity="0.75" /><path d="M15.5 14.2c3.6-.4 6.5 1.7 6.5 5.8h-4.5c0-2.4-.7-4.3-2-5.8z" opacity="0.75" />
  </svg>
);
const BoxIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" />
  </svg>
);
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
    <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);
const HistoryIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" />
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const TargetIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="13" r="8" /><circle cx="11" cy="13" r="4" /><path d="M11 13 20 4M16 4h4v4" />
  </svg>
);
const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="currentColor" />
    <polyline points="8 12 11 15 16 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CheckItem = ({ children }) => (
  <li><span className="sa-check" aria-hidden="true"><CheckIcon /></span><span>{children}</span></li>
);

/* ---------- Selector de cliente (solo clientes con precio especial) ---------- */
const CustomerPicker = ({ customers, value, onChange }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const selected = customers.find((c) => c.id === value) || null;

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const matches = useMemo(() => {
    // Búsqueda universal (sin tildes ni mayúsculas, palabras en cualquier orden), igual que Clientes
    const list = customers.filter((c) => matchesCustomer(c, query));
    return list.slice(0, 30);
  }, [customers, query]);

  return (
    <div className="sa-picker" ref={boxRef}>
      <button type="button" className="sa-select sa-picker__trigger" onClick={() => setOpen((o) => !o)}>
        <span>{selected ? `${selected.full_name} · ${selected.special_prices} precio(s)` : 'Selecciona un cliente…'}</span>
      </button>
      {open && (
        <div className="sa-picker__menu">
          <input
            autoFocus
            className="sa-picker__search"
            placeholder="Buscar por nombre o dirección…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul>
            {matches.length === 0 && <li className="sa-picker__empty">Sin coincidencias</li>}
            {matches.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => { onChange(c.id); setOpen(false); setQuery(''); }}>
                  <CustomerAddress address={c.address} district={c.district} />
                  <span className="sa-picker__name">{c.full_name}</span>
                  <span className="sa-picker__meta">{c.special_prices} precio(s) especial(es)</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/* ---------- Componente principal ---------- */
/**
 * @param {boolean} embedded  Dentro de "Ajuste de Precios Especiales" (el encabezado lo pone el contenedor)
 */
export const SpecialPriceBulkAdjust = ({ onClose, initialCustomerId = null, embedded = false }) => {
  const [direction, setDirection] = useState('INCREMENTO');
  const [mode, setMode] = useState('MONTO');
  const [value, setValue] = useState('');
  const [productId, setProductId] = useState('');
  const [scope, setScope] = useState(initialCustomerId ? 'ONE' : 'ALL');
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [options, setOptions] = useState({ products: [], customers: [], totals: null });
  const [preview, setPreview] = useState({ loading: false, data: null, error: null });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showSkipped, setShowSkipped] = useState(false);
  const requestRef = useRef(0);

  const loadOptions = useCallback(async () => {
    try {
      const response = await specialPriceAdjustmentService.getOptions();
      setOptions(response.data);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudieron cargar los productos y clientes' });
    }
  }, []);

  useEffect(() => { loadOptions(); }, [loadOptions]);
  useEffect(() => {
    if (initialCustomerId) { setScope('ONE'); setCustomerId(initialCustomerId); }
  }, [initialCustomerId]);

  const numericValue = Number(value);
  const params = useMemo(() => ({
    direction,
    mode,
    value: numericValue,
    product_id: productId || undefined,
    customer_id: scope === 'ONE' ? customerId || undefined : undefined
  }), [direction, mode, numericValue, productId, scope, customerId]);

  const ready = numericValue > 0 && (scope === 'ALL' || customerId);

  const runPreview = useCallback(async () => {
    const requestId = ++requestRef.current;
    if (!ready) {
      setPreview({ loading: false, data: null, error: null });
      return;
    }
    setPreview((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await specialPriceAdjustmentService.preview(params);
      if (requestId === requestRef.current) setPreview({ loading: false, data: response.data, error: null });
    } catch (err) {
      if (requestId === requestRef.current) setPreview({ loading: false, data: null, error: err.message || 'No se pudo calcular la vista previa' });
    }
  }, [params, ready]);

  // Vista previa en vivo
  useEffect(() => {
    const timer = setTimeout(runPreview, 350);
    return () => clearTimeout(timer);
  }, [runPreview]);

  const summary = preview.data?.summary;
  const canApply = ready && summary && summary.affected_prices > 0 && !preview.loading && !applying;

  const handleApply = async () => {
    setApplying(true);
    setMessage(null);
    try {
      const response = await specialPriceAdjustmentService.apply({ ...params, expected_prices: summary.affected_prices });
      setConfirmOpen(false);
      setMessage({ type: 'success', text: `${response.message || 'Ajuste aplicado'}. Ajuste #${response.data.adjustment.id} registrado en el historial.` });
      setValue('');
      await loadOptions();
    } catch (err) {
      setConfirmOpen(false);
      setMessage({ type: 'error', text: err.message || 'No se pudo aplicar el ajuste' });
      runPreview();
    } finally {
      setApplying(false);
    }
  };

  const selectedProduct = options.products.find((p) => String(p.id) === String(productId));
  const selectedCustomer = options.customers.find((c) => c.id === customerId);

  return (
    <div className="sa-layout">
      <section className="sa-main" aria-labelledby="sa-title">
        {embedded ? (
          <h2 id="sa-title" className="sa-main__subtitle">Ajuste Masivo (General)</h2>
        ) : (
          <header className="sa-main__header">
            <span className="sa-main__icon"><TagIcon /></span>
            <h2 id="sa-title">Ajuste Masivo de Precios Especiales</h2>
            {onClose && (
              <button type="button" className="sa-main__close" onClick={onClose} aria-label="Cerrar">
                <CloseIcon />
              </button>
            )}
          </header>
        )}

        <div className="sa-main__body">
          <div className="sa-banner">
            <span className="sa-banner__icon"><InfoIcon /></span>
            <p>Aplica un incremento o disminución únicamente a los precios especiales que ya están configurados en cada cliente.</p>
          </div>

          {message && <div className={`sa-message sa-message--${message.type}`}>{message.text}</div>}

          {/* Tipo de ajuste */}
          <div className="sa-field">
            <span className="sa-label">Tipo de ajuste</span>
            <div className="sa-types" role="radiogroup" aria-label="Tipo de ajuste">
              <button type="button" role="radio" aria-checked={direction === 'INCREMENTO'}
                className={`sa-type sa-type--up ${direction === 'INCREMENTO' ? 'is-selected' : ''}`}
                onClick={() => setDirection('INCREMENTO')}>
                <span className="sa-type__radio" />
                <span className="sa-type__arrow"><ArrowUp /></span>
                <span className="sa-type__text">Incrementar precio especial (subir)</span>
              </button>
              <button type="button" role="radio" aria-checked={direction === 'DISMINUCION'}
                className={`sa-type sa-type--down ${direction === 'DISMINUCION' ? 'is-selected' : ''}`}
                onClick={() => setDirection('DISMINUCION')}>
                <span className="sa-type__radio" />
                <span className="sa-type__arrow"><ArrowDown /></span>
                <span className="sa-type__text">Disminuir precio especial (bajar)</span>
              </button>
            </div>
          </div>

          {/* Monto y producto */}
          <div className="sa-row">
            <div className="sa-field">
              <label className="sa-label" htmlFor="sa-value">Monto del ajuste ({mode === 'MONTO' ? 'S/' : '%'})</label>
              <div className="sa-amount">
                <div className="sa-amount__prefix" role="group" aria-label="Tipo de monto">
                  <button type="button" className={mode === 'MONTO' ? 'is-active' : ''} onClick={() => setMode('MONTO')}
                    title="Monto fijo en soles" aria-pressed={mode === 'MONTO'}>S/</button>
                  <button type="button" className={mode === 'PORCENTAJE' ? 'is-active' : ''} onClick={() => setMode('PORCENTAJE')}
                    title="Porcentaje sobre cada precio especial" aria-pressed={mode === 'PORCENTAJE'}>%</button>
                </div>
                <input
                  id="sa-value"
                  type="number"
                  min="0"
                  step={mode === 'MONTO' ? '0.10' : '1'}
                  inputMode="decimal"
                  placeholder={mode === 'MONTO' ? '0.00' : '0'}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </div>
              <span className="sa-hint">
                {mode === 'MONTO'
                  ? 'Monto fijo en soles que se suma o resta a cada precio especial. Cambia a % para un porcentaje.'
                  : 'Porcentaje sobre el precio especial de cada cliente. Cambia a S/ para un monto fijo.'}
              </span>
            </div>
            <div className="sa-field">
              <label className="sa-label" htmlFor="sa-product">Producto al que se aplicará</label>
              <select id="sa-product" className="sa-select" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Todos los productos con precio especial</option>
                {options.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.special_prices} cliente{p.special_prices === 1 ? '' : 's'})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Clientes */}
          <div className="sa-row">
            <div className="sa-field">
              <label className="sa-label" htmlFor="sa-scope">Clientes a los que se aplicará</label>
              <select id="sa-scope" className="sa-select" value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="ALL">Todos los clientes con precio especial</option>
                <option value="ONE">Un solo cliente</option>
              </select>
            </div>
            {scope === 'ONE' && (
              <div className="sa-field">
                <span className="sa-label">Cliente</span>
                <CustomerPicker customers={options.customers} value={customerId} onChange={setCustomerId} />
              </div>
            )}
          </div>

          {/* Vista previa */}
          <div className={`sa-preview ${preview.loading ? 'is-loading' : ''}`}>
            <div className="sa-preview__header">
              <span className="sa-preview__eye"><EyeIcon /></span>
              <h3>Vista previa del cambio</h3>
              {preview.loading && <span className="sa-preview__spinner" aria-label="Calculando" />}
            </div>
            {!ready ? (
              <p className="sa-preview__empty">
                {scope === 'ONE' && !customerId ? 'Selecciona el cliente' : 'Ingresa el monto del ajuste'} para ver cómo quedarán los precios.
              </p>
            ) : preview.error ? (
              <p className="sa-preview__empty sa-preview__empty--error">{preview.error}</p>
            ) : preview.data && preview.data.items.length === 0 && preview.data.skipped.length === 0 ? (
              <p className="sa-preview__empty">No hay precios especiales configurados con estos filtros.</p>
            ) : preview.data ? (
              <div className="sa-table-wrap">
                <table className="sa-table sa-table--preview">
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>Producto</th>
                      <th>Precio especial actual</th>
                      <th>Ajuste</th>
                      <th>Nuevo precio especial</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.data.items.map((item) => (
                      <tr key={item.special_price_id}>
                        <td><span className="sa-table__customer"><UserIcon />{item.customer_name}</span></td>
                        <td>{item.product_name}</td>
                        <td data-label="Actual">{money(item.previous_price)}</td>
                        <td data-label="Ajuste">{formatDelta(item.applied_amount)}</td>
                        <td className="sa-table__new">{money(item.new_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {preview.data?.skipped.length > 0 && (
              <div className="sa-skipped">
                <button type="button" onClick={() => setShowSkipped((s) => !s)}>
                  ⚠ {preview.data.skipped.length} precio(s) no se ajustarán porque quedarían en S/ 0.00 o menos {showSkipped ? '▲' : '▼'}
                </button>
                {showSkipped && (
                  <ul>
                    {preview.data.skipped.map((item) => (
                      <li key={item.special_price_id}>
                        {item.customer_name} · {item.product_name}: {money(item.previous_price)} → {item.reason.toLowerCase()}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Resumen */}
          <div className="sa-summary">
            <span className="sa-summary__item">
              <span className="sa-summary__icon"><UsersIcon /></span>
              Clientes afectados: <strong>{count(summary?.affected_customers ?? 0)}</strong>
            </span>
            <span className="sa-summary__divider" aria-hidden="true" />
            <span className="sa-summary__item">
              <span className="sa-summary__icon"><BoxIcon /></span>
              Productos con precio especial: <strong>{count(summary?.affected_prices ?? options.totals?.prices ?? 0)}</strong>
            </span>
          </div>

          <div className="sa-actions">
            <button type="button" className="sa-btn sa-btn--cancel" onClick={onClose}>
              <CloseIcon /> Cancelar
            </button>
            <button type="button" className="sa-btn sa-btn--history" onClick={() => setHistoryOpen(true)}>
              <HistoryIcon /> Historial de ajustes
            </button>
            <button type="button" className="sa-btn sa-btn--apply" disabled={!canApply} onClick={() => setConfirmOpen(true)}>
              <CheckIcon /> Aplicar ajuste
            </button>
          </div>
        </div>
      </section>

      {/* Panel informativo */}
      <aside className="sa-side">
        <section className="sa-card sa-card--about">
          <h3><span className="sa-card__icon"><TargetIcon /></span>¿Qué hace esta función?</h3>
          <p>Actualiza de forma masiva los precios especiales que tienes configurados en tus clientes.</p>
        </section>

        <section className="sa-card sa-card--features">
          <h3><span className="sa-card__badge"><CheckIcon /></span>Características:</h3>
          <ul className="sa-list">
            <CheckItem>Incrementa o disminuye en un monto (S/) o porcentaje (%) el precio especial.</CheckItem>
            <CheckItem>Aplica a todos los clientes que tienen precio especial o a uno solo.</CheckItem>
            <CheckItem>Permite elegir todos los productos o un producto específico.</CheckItem>
            <CheckItem>Mantiene el precio personalizado de cada cliente.</CheckItem>
            <CheckItem>No modifica los precios regulares.</CheckItem>
            <CheckItem>No modifica los puntos de recompensa.</CheckItem>
          </ul>
        </section>

        <section className="sa-card sa-card--security">
          <h3><span className="sa-card__shield"><ShieldIcon /></span>Control y seguridad:</h3>
          <ul className="sa-list">
            <CheckItem>Muestra una vista previa de los cambios.</CheckItem>
            <CheckItem>Solicita confirmación antes de aplicar.</CheckItem>
            <CheckItem>Registra un historial de ajustes (fecha, usuario, monto y detalle).</CheckItem>
            <CheckItem>Permite revertir un ajuste sin tocar los precios cambiados después.</CheckItem>
            <CheckItem>Nunca deja precios en cero o negativos.</CheckItem>
          </ul>
        </section>
      </aside>

      {/* Confirmación */}
      {confirmOpen && summary && (
        <div className="sa-overlay" role="dialog" aria-modal="true" aria-labelledby="sa-confirm-title">
          <div className="sa-dialog">
            <h3 id="sa-confirm-title">¿Aplicar el ajuste masivo?</h3>
            <dl className="sa-dialog__facts">
              <div><dt>Ajuste</dt><dd className={direction === 'INCREMENTO' ? 'sa-up' : 'sa-down'}>{formatAdjustment(params)}</dd></div>
              <div><dt>Producto</dt><dd>{selectedProduct ? selectedProduct.name : 'Todos los productos con precio especial'}</dd></div>
              <div><dt>Clientes</dt><dd>{selectedCustomer && scope === 'ONE' ? selectedCustomer.full_name : 'Todos los clientes con precio especial'}</dd></div>
              <div><dt>Clientes afectados</dt><dd>{count(summary.affected_customers)}</dd></div>
              <div><dt>Precios a actualizar</dt><dd>{count(summary.affected_prices)}</dd></div>
              {summary.skipped_prices > 0 && <div><dt>Se omiten</dt><dd>{count(summary.skipped_prices)} (quedarían en S/ 0 o menos)</dd></div>}
            </dl>
            <p className="sa-dialog__note">
              Los nuevos precios especiales se usarán desde ahora al registrar pedidos y ventas de estos clientes.
              Los precios regulares y los puntos no cambian. Podrás revertirlo desde el historial.
            </p>
            <div className="sa-dialog__actions">
              <button type="button" className="sa-btn sa-btn--cancel" onClick={() => setConfirmOpen(false)} disabled={applying}>Volver</button>
              <button type="button" className="sa-btn sa-btn--apply" onClick={handleApply} disabled={applying}>
                <CheckIcon /> {applying ? 'Aplicando…' : 'Sí, aplicar ajuste'}
              </button>
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <SpecialPriceAdjustHistory
          onClose={() => setHistoryOpen(false)}
          onReverted={() => { loadOptions(); runPreview(); }}
        />
      )}
    </div>
  );
};
