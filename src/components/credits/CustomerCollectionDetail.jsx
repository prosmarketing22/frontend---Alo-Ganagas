import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { UiModal } from '../ui';
import { FilePreviewModal } from '../common/FilePreviewModal';
import { getUploadUrl } from '../../config/api.config';
import { collectionService } from '../../services/collectionService';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';
import { CbIcon } from '../repartidor/collection/CollectionIcons';
import { CollectionIdentity, CollectionStats } from '../repartidor/collection/CollectionCustomerCard';
import { formatShortDate, methodLabel, money, unitLabel } from '../repartidor/collection/collectionUtils';
import { CreditCustomerActions, CreditCustomerTags } from './CreditCollectionCard';
import '../../styles/components/collection.css';
import '../../styles/components/creditsCollections.css';

/**
 * VER DETALLE (Gerencia/Base): ficha de crédito del cliente + historial unificado de deudas,
 * cobros, préstamos de envases y devoluciones, con las mismas acciones de la tarjeta.
 */

const KINDS = [
  { key: 'ALL', label: 'Todo' },
  { key: 'DEBT', label: 'Deudas' },
  { key: 'PAYMENT', label: 'Cobros' },
  { key: 'CONTAINERS', label: 'Envases' }
];

const CONTAINER = {
  BALON_GAS: { icon: 'balloon', one: 'balón de gas', many: 'balones de gas' },
  BIDON_AGUA: { icon: 'bidon', one: 'bidón de agua', many: 'bidones de agua' }
};

const dateTime = (value) => (value
  ? new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true
  }).format(new Date(value))
  : '—');

/** voucher_path puede ser una ruta o, en pagos mixtos, un JSON { METODO: ruta } */
const parseVouchers = (path, method) => {
  if (!path) return [];
  if (String(path).trim().startsWith('{')) {
    try {
      return Object.entries(JSON.parse(path)).map(([m, p]) => ({ method: m, path: p }));
    } catch { return []; }
  }
  return [{ method, path }];
};

const debtTitle = (ev) => {
  if (ev.origin === 'AJUSTE_MANUAL') return 'Ajuste manual · suma a la deuda';
  if (ev.origin === 'PAGO_MIXTO') return 'Saldo a crédito de un pago mixto';
  return 'Venta a crédito';
};

/** Cuánto queda de una deuda (FIFO): pagada, pendiente o vencida. */
const ChargeState = ({ ev }) => {
  if (ev.charge_pending === null || ev.charge_pending === undefined) return null;
  if (ev.charge_pending <= 0.009) return <span className="cc-ev__state cc-ev__state--paid"><CbIcon name="check" size={12} strokeWidth={3} />Pagada</span>;
  const partial = ev.charge_pending < ev.amount - 0.009;
  if (ev.is_overdue) {
    return <span className="cc-ev__state cc-ev__state--overdue"><CbIcon name="alert" size={12} />Vencida · debe {money(ev.charge_pending)}</span>;
  }
  return <span className="cc-ev__state cc-ev__state--pending">{partial ? `Pago parcial · debe ${money(ev.charge_pending)}` : 'Pendiente'}</span>;
};

const HistoryEvent = ({ ev, onPreview }) => {
  let tone; let icon; let title; let value; let sub = null;
  const container = CONTAINER[ev.container_type] || CONTAINER.BALON_GAS;
  if (ev.kind === 'DEBT') {
    tone = 'debt'; icon = 'cash'; title = debtTitle(ev); value = `+ ${money(ev.amount)}`;
  } else if (ev.kind === 'PAYMENT') {
    const adjust = ev.origin === 'AJUSTE_MANUAL';
    tone = 'pay'; icon = 'wallet';
    title = adjust ? 'Ajuste manual · resta a la deuda' : `Cobro · ${methodLabel(ev.payment_method)}`;
    value = `− ${money(ev.amount)}`;
  } else if (ev.kind === 'LOAN') {
    tone = ev.container_type === 'BIDON_AGUA' ? 'bidon' : 'balloon'; icon = container.icon;
    title = `Préstamo de ${unitLabel(ev.quantity, container.one, container.many)}`;
    value = `+ ${ev.quantity}`;
  } else {
    tone = 'return'; icon = 'refresh';
    title = `Devolución de ${unitLabel(ev.quantity, container.one, container.many)}`;
    value = `− ${ev.quantity}`;
    if (ev.warehouse_name) sub = `Ingresó al almacén ${ev.warehouse_name}`;
  }

  const who = [];
  if (ev.kind === 'PAYMENT' && ev.actor_name) who.push(`Cobrado por ${ev.actor_name}`);
  if (ev.kind === 'RETURN' && ev.actor_name) who.push(`Recibido por ${ev.actor_name}`);
  if (ev.registered_by_name && ev.registered_by_name !== ev.actor_name) who.push(`Registrado por ${ev.registered_by_name}`);
  const vouchers = parseVouchers(ev.voucher_path, ev.payment_method);
  // "Cobro CD-000009 | nota" → "nota": el número de operación ya se muestra como etiqueta
  const description = ev.operation_number
    ? String(ev.description || '').replace(/^(Cobro|Devolución) CD-\d+\s*(\|\s*)?/, '').trim()
    : ev.description;

  return (
    <li className={`cc-ev cc-ev--${tone}`}>
      <span className="cc-ev__icon" aria-hidden="true"><CbIcon name={icon} size={17} strokeWidth={2} /></span>
      <div className="cc-ev__main">
        <div className="cc-ev__top">
          <strong className="cc-ev__title">{title}</strong>
          <b className="cc-ev__value">{value}</b>
        </div>
        <div className="cc-ev__meta">
          <span><CbIcon name="clock" size={12} />{dateTime(ev.at)}</span>
          {ev.order_number && <span className="cc-ev__chip">{ev.order_number}</span>}
          {ev.operation_number && <span className="cc-ev__chip cc-ev__chip--op">{ev.operation_number}</span>}
          {who.map((w) => <span key={w}>{w}</span>)}
        </div>
        {ev.kind === 'DEBT' && (
          <div className="cc-ev__meta">
            {ev.due_date && <span>Vence el {formatShortDate(ev.due_date, { year: true })}</span>}
            <ChargeState ev={ev} />
          </div>
        )}
        {(ev.kind === 'DEBT' || ev.kind === 'PAYMENT') && ev.previous_debt !== null && (
          <p className="cc-ev__balance">Saldo: {money(ev.previous_debt)} → <b>{money(ev.new_debt)}</b></p>
        )}
        {sub && <p className="cc-ev__balance">{sub}</p>}
        {description && ev.kind !== 'LOAN' && <p className="cc-ev__desc">{description}</p>}
        {vouchers.length > 0 && (
          <div className="cc-ev__vouchers">
            {vouchers.map((v) => (
              <button
                key={v.path}
                type="button"
                className="cc-ev__voucher"
                onClick={() => onPreview({ fileUrl: getUploadUrl(v.path), fileName: v.path.split('/').pop(), title: `Comprobante ${methodLabel(v.method)}` })}
              >
                <CbIcon name="image" size={13} /> Comprobante {vouchers.length > 1 ? methodLabel(v.method) : ''}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
};

export const CustomerCollectionDetail = ({ customerId, refreshKey = 0, onClose, onAction, onEditLimit }) => {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [kind, setKind] = useState('ALL');
  const [history, setHistory] = useState({ events: [], totals: null, pagination: null });
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [preview, setPreview] = useState(null);
  const requestRef = useRef(0);

  const loadInfo = useCallback(async () => {
    setError(null);
    try {
      const response = await collectionService.getStaffCustomer(customerId);
      setInfo(response.data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el cliente');
    }
  }, [customerId]);

  const loadHistory = useCallback(async (page = 1) => {
    const id = ++requestRef.current;
    setLoadingHistory(true);
    try {
      const response = await collectionService.getStaffHistory(customerId, { kind, page, limit: 30 });
      if (id !== requestRef.current) return;
      const d = response.data;
      setHistory((prev) => ({
        events: page === 1 ? d.events : [...prev.events, ...d.events],
        totals: d.totals,
        pagination: d.pagination
      }));
    } catch (err) {
      if (id === requestRef.current) setError(err.message || 'No se pudo cargar el historial');
    } finally {
      if (id === requestRef.current) setLoadingHistory(false);
    }
  }, [customerId, kind]);

  // Se recarga al abrir, al cambiar de filtro y cuando se registra una operación
  useEffect(() => { loadInfo(); }, [loadInfo, refreshKey]);
  useEffect(() => { loadHistory(1); }, [loadHistory, refreshKey]);

  const customer = info?.customer;
  const totals = history.totals;
  const pagination = history.pagination;
  const available = customer ? Math.max(0, customer.credit_limit - customer.pending_debt) : 0;

  return (
    <UiModal
      open
      onClose={onClose}
      size="lg"
      icon="fileText"
      title="Detalle del cliente"
      subtitle="Historial de deudas, cobros y devoluciones de envases"
      className="cc-detail cb-scope"
    >
      {error && !customer ? (
        <div className="cb-state">
          <CbIcon name="alert" size={30} />
          <p>{error}</p>
          <button type="button" className="cb-btn-soft" onClick={() => { loadInfo(); loadHistory(1); }}>Reintentar</button>
        </div>
      ) : !customer ? (
        <div className="cb-state"><span className="cb-spinner" /><p>Cargando cliente…</p></div>
      ) : (
        <div className="cc-detail__body">
          <section className="cc-detail__customer">
            <div className="cc-detail__identity">
              <CollectionIdentity customer={customer} phoneLink />
              <CreditCustomerTags customer={customer} />
            </div>
            <CollectionStats debt={customer.pending_debt} balloons={customer.balloons_pending} bidons={customer.bidons_pending} />
          </section>

          <dl className="cc-facts">
            <div>
              <dt>Límite de crédito</dt>
              <dd>{customer.credit_limit > 0 ? money(customer.credit_limit) : 'Sin crédito (contado)'}</dd>
            </div>
            <div>
              <dt>Disponible</dt>
              <dd className={available > 0 ? 'cc-green' : ''}>{customer.credit_limit > 0 ? money(available) : '—'}</dd>
            </div>
            <div>
              <dt>Días de crédito</dt>
              <dd>{customer.credit_days > 0 ? `${customer.credit_days} días` : '—'}</dd>
            </div>
            <div>
              <dt>Comportamiento</dt>
              <dd><PaymentBehaviorBadge behavior={customer.payment_behavior} size="sm" /></dd>
            </div>
            <div>
              <dt>Total cobrado</dt>
              <dd className="cc-green">{totals ? money(totals.total_paid) : '—'}{totals?.payments > 0 && <small> · {totals.payments} pago(s)</small>}</dd>
            </div>
            <div>
              <dt>Último pago</dt>
              <dd>{totals?.last_payment_at ? dateTime(totals.last_payment_at) : 'Sin pagos'}</dd>
            </div>
            <div>
              <dt>Balones prestados / devueltos</dt>
              <dd>{totals ? `${totals.containers.BALON_GAS.lent} / ${totals.containers.BALON_GAS.returned}` : '—'}</dd>
            </div>
            <div>
              <dt>Bidones prestados / devueltos</dt>
              <dd>{totals ? `${totals.containers.BIDON_AGUA.lent} / ${totals.containers.BIDON_AGUA.returned}` : '—'}</dd>
            </div>
          </dl>

          <div className="cc-detail__actions">
            <CreditCustomerActions customer={customer} onAction={onAction} showDetail={false} />
            <div className="cc-detail__links">
              {onEditLimit && (
                <button type="button" className="cb-link" onClick={() => onEditLimit(customer)}>
                  <CbIcon name="wallet" size={15} /> {customer.credit_limit > 0 ? 'Editar límite de crédito' : 'Configurar crédito'}
                </button>
              )}
              <Link className="cb-link" to={`/customers/${customer.id}?tab=credit`}>
                <CbIcon name="user" size={15} /> Ficha 360 del cliente
              </Link>
            </div>
          </div>

          <section className="cc-history">
            <header className="cc-history__head">
              <h3>Historial</h3>
              <div className="cc-history__kinds" role="radiogroup" aria-label="Tipo de movimiento">
                {KINDS.map((k) => (
                  <button
                    key={k.key}
                    type="button"
                    role="radio"
                    aria-checked={kind === k.key}
                    className={kind === k.key ? 'is-on' : ''}
                    onClick={() => setKind(k.key)}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </header>

            {loadingHistory && history.events.length === 0 ? (
              <div className="cb-state cc-history__state"><span className="cb-spinner" /><p>Cargando historial…</p></div>
            ) : history.events.length === 0 ? (
              <div className="cb-state cc-history__state"><CbIcon name="note" size={28} /><p>No hay movimientos de este tipo.</p></div>
            ) : (
              <>
                <ol className={`cc-timeline ${loadingHistory ? 'cc-timeline--loading' : ''}`}>
                  {history.events.map((ev) => <HistoryEvent key={ev.key} ev={ev} onPreview={setPreview} />)}
                </ol>
                {pagination && pagination.page < pagination.totalPages && (
                  <button
                    type="button"
                    className="cb-btn-soft cc-history__more"
                    disabled={loadingHistory}
                    onClick={() => loadHistory(pagination.page + 1)}
                  >
                    {loadingHistory ? 'Cargando…' : `Ver más (${pagination.total - history.events.length} restantes)`}
                  </button>
                )}
              </>
            )}
          </section>
        </div>
      )}

      <FilePreviewModal
        isOpen={!!preview}
        onClose={() => setPreview(null)}
        fileUrl={preview?.fileUrl}
        fileName={preview?.fileName}
        title={preview?.title}
      />
    </UiModal>
  );
};

export default CustomerCollectionDetail;
