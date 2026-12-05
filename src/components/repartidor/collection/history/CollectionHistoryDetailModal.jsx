import { UiModal } from '../../../ui/UiModal';
import { UiButton } from '../../../ui/UiButton';
import { CustomerAddress } from '../../../common/CustomerIdentity';
import { CbIcon } from '../CollectionIcons';
import { formatPhone, methodLabel, money, unitLabel } from '../collectionUtils';
import { CollectorName, PaymentChip, PendingContainers } from './CollectionHistoryCard';
import {
  RELATED_KIND_TEXT, STATUS_CONFIG, collectorRoleLabel, containersText, formatVisitWhen, formatWhen,
  getStatus, hasContainersAfter, operationNumbers
} from './collectionHistoryUtils';

const Row = ({ label, children, tone }) => (
  <div className={`ch-row ${tone ? `ch-row--${tone}` : ''}`}>
    <span>{label}</span>
    <b>{children}</b>
  </div>
);

/** Qué se hizo en cada registro de la visita: "S/ 20.00 · Efectivo", "1 balón"… */
const partSummary = (part) => {
  const pieces = [];
  if (part.amount > 0) {
    const mixed = Array.isArray(part.mixed_payment_details) ? part.mixed_payment_details : [];
    const method = mixed.length > 0 ? mixed.map((m) => methodLabel(m.method)).join(' + ') : methodLabel(part.payment_method);
    pieces.push(`${money(part.amount)} · ${method}`);
  }
  const containers = containersText(part.balloons_returned, part.bidons_returned);
  if (containers) pieces.push(`${containers} recogido${part.balloons_returned + part.bidons_returned === 1 ? '' : 's'}`);
  return pieces.join(' + ') || 'Sin montos';
};

/**
 * Detalle de la visita en el Historial de Pagos (solo lectura, también para cobros de otros
 * repartidores). Pago de deuda, vacíos recogidos y envases pendientes en un solo lugar; si el
 * repartidor los registró por separado, se listan los registros que la componen.
 */
export const CollectionHistoryDetailModal = ({ row, onClose }) => {
  if (!row) return null;

  const status = getStatus(row);
  const cfg = STATUS_CONFIG[status];
  const when = formatVisitWhen(row);
  const orders = Array.isArray(row.related_orders) ? row.related_orders : [];
  const mixed = row.payment_method === 'MIXTO' && Array.isArray(row.mixed_payment_details) ? row.mixed_payment_details : [];
  const parts = Array.isArray(row.parts) ? row.parts : [];
  const isLegacy = row.source === 'LEGACY';
  const numbers = operationNumbers(row);
  const registeredRole = collectorRoleLabel(row.registered_by_role);
  const hasMoney = row.amount > 0;
  const hasContainers = row.balloons_returned > 0 || row.bidons_returned > 0;
  const title = isLegacy
    ? (row.origin_label || 'Cobro')
    : `Cobro ${numbers.list.join(' + ')}`;

  return (
    <UiModal
      open
      onClose={onClose}
      size="sm"
      icon={<CbIcon name="wallet" size={20} />}
      title={title}
      subtitle={when ? `${when.date} · ${when.time}` : undefined}
      className="cb-scope ch-modal"
      footer={<UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>}
    >
      <div className="ch-detail">
        <div className="ch-detail__status">
          <span className={`ch-badge ch-badge--${cfg.tone}`}>
            <CbIcon name={cfg.icon} size={13} strokeWidth={2.4} />{cfg.label}
          </span>
          <span className="ch-readonly"><CbIcon name="lock" size={13} /> Solo lectura</span>
        </div>

        {/* Quién cobró */}
        <div className={`ch-detail__by ${row.is_mine ? 'ch-detail__by--mine' : ''}`}>
          <span className="ch-detail__by-icon"><CbIcon name="moto" size={20} /></span>
          <div>
            <small>{hasMoney ? 'Cobrado por' : 'Recibido por'}</small>
            <strong><CollectorName row={row} /></strong>
            {row.registered_by_name && (
              <small className="ch-detail__registered">
                Registrado por {row.registered_by_name}{registeredRole ? ` (${registeredRole})` : ''}
              </small>
            )}
          </div>
        </div>

        {/* Cliente: dirección primero */}
        <section className="ch-detail__section">
          <h4>Cliente</h4>
          <CustomerAddress address={row.customer_address} district={row.customer_district} fallback="Sin dirección" clamp={false} />
          <span className="ch-detail__line"><CbIcon name="user" size={14} />{row.customer_name || 'Cliente'}</span>
          {row.customer_phone && (
            <a className="ch-detail__line ch-detail__phone" href={`tel:${row.customer_phone}`}>
              <CbIcon name="phone" size={14} />{formatPhone(row.customer_phone)}
            </a>
          )}
          {row.customer_reference && <p className="ch-detail__reference"><b>Referencia:</b> {row.customer_reference}</p>}
        </section>

        {/* Pago de deuda */}
        <section className="ch-detail__section">
          <h4>Pago de deuda</h4>
          {hasMoney ? (
            <>
              <Row label="Monto cobrado" tone="green">{money(row.amount)}</Row>
              <div className="ch-row">
                <span>Método de pago</span>
                <PaymentChip row={row} prefix={false} />
              </div>
              {mixed.length > 0 && (
                <ul className="ch-detail__mixed">
                  {mixed.map((part, i) => (
                    <li key={`${part.method}-${i}`}><span>{methodLabel(part.method)}</span><b>{money(part.amount)}</b></li>
                  ))}
                </ul>
              )}
              {status === 'PARTIAL'
                ? <Row label="Saldo pendiente" tone="amber">{money(row.debt_after)}</Row>
                : <Row label="Saldo pendiente" tone="green">Sin deuda</Row>}
            </>
          ) : (
            <p className="ch-detail__muted">Sin cobro de dinero: solo se recogieron envases.</p>
          )}
        </section>

        {/* Vacíos recogidos y lo que queda por devolver */}
        <section className="ch-detail__section">
          <h4>Envases vacíos recogidos</h4>
          {hasContainers ? (
            <div className="ch-detail__containers">
              {row.balloons_returned > 0 && (
                <span className="ch-chip ch-chip--balloon">
                  <CbIcon name="balloon" size={15} />{unitLabel(row.balloons_returned, 'balón', 'balones')}
                </span>
              )}
              {row.bidons_returned > 0 && (
                <span className="ch-chip ch-chip--bidon">
                  <CbIcon name="bidon" size={15} />{unitLabel(row.bidons_returned, 'bidón', 'bidones')}
                </span>
              )}
            </div>
          ) : (
            <p className="ch-detail__muted">No se recogieron envases vacíos.</p>
          )}
          {hasContainersAfter(row) && (
            <div className="ch-detail__containers ch-detail__pending">
              <PendingContainers row={row} label="Quedan por devolver:" />
            </div>
          )}
        </section>

        {/* Registros que componen la visita (cobro y recojo grabados por separado) */}
        {parts.length > 1 && (
          <section className="ch-detail__section">
            <h4>Registros de esta visita ({parts.length})</h4>
            <p className="ch-detail__muted ch-detail__parts-note">
              El cobro y el recojo se registraron por separado; aquí se muestran juntos.
            </p>
            <ol className="ch-parts">
              {parts.map((part, i) => {
                const partWhen = formatWhen(part.moved_at);
                const tone = part.amount > 0 ? 'money' : 'containers';
                return (
                  <li key={`${part.moved_at}-${i}`} className={`ch-parts__item ch-parts__item--${tone}`}>
                    <span className="ch-parts__dot" aria-hidden="true">
                      <CbIcon name={part.amount > 0 ? 'cash' : (part.balloons_returned > 0 ? 'balloon' : 'bidon')} size={14} />
                    </span>
                    <div>
                      <b>{part.label}</b>
                      <small>{partSummary(part)}</small>
                    </div>
                    {partWhen && <time>{partWhen.time}</time>}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Pedidos */}
        <section className="ch-detail__section">
          <h4>{orders.length > 1 ? 'Pedidos relacionados' : 'Pedido relacionado'}</h4>
          {orders.length === 0 ? (
            <p className="ch-detail__muted">Sin pedido asociado (deuda o préstamo registrado sin pedido).</p>
          ) : (
            <ul className="ch-detail__orders">
              {orders.map((order) => (
                <li key={order.order_id}>
                  <CbIcon name="note" size={15} />
                  <div>
                    <b>{order.order_number}</b>
                    <small>{RELATED_KIND_TEXT[order.kind] || ''}</small>
                  </div>
                  {order.applied > 0 && <span className="ch-detail__applied">{money(order.applied)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="ch-detail__note">
          <CbIcon name="alert" size={14} />
          Consulta informativa: desde el historial no se puede modificar ni anular el cobro.
        </p>
      </div>
    </UiModal>
  );
};

export default CollectionHistoryDetailModal;
