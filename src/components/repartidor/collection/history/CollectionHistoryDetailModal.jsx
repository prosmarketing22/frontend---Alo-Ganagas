import { UiModal } from '../../../ui/UiModal';
import { UiButton } from '../../../ui/UiButton';
import { CustomerAddress } from '../../../common/CustomerIdentity';
import { CbIcon } from '../CollectionIcons';
import { formatPhone, methodLabel, money, unitLabel } from '../collectionUtils';
import { CollectorName, PaymentChip } from './CollectionHistoryCard';
import {
  RELATED_KIND_TEXT, STATUS_CONFIG, collectorRoleLabel, formatWhen, getStatus
} from './collectionHistoryUtils';

const Row = ({ label, children, tone }) => (
  <div className={`ch-row ${tone ? `ch-row--${tone}` : ''}`}>
    <span>{label}</span>
    <b>{children}</b>
  </div>
);

/**
 * Detalle del cobro en el Historial (solo lectura, también para cobros de otros repartidores).
 */
export const CollectionHistoryDetailModal = ({ row, onClose }) => {
  if (!row) return null;

  const status = getStatus(row);
  const cfg = STATUS_CONFIG[status];
  const when = formatWhen(row.moved_at);
  const orders = Array.isArray(row.related_orders) ? row.related_orders : [];
  const mixed = row.payment_method === 'MIXTO' && Array.isArray(row.mixed_payment_details) ? row.mixed_payment_details : [];
  const isLegacy = row.source === 'LEGACY';
  const registeredRole = collectorRoleLabel(row.registered_by_role);
  const title = isLegacy ? (row.origin_label || 'Cobro') : `Cobro ${row.operation_number}`;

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
            <small>{row.amount > 0 ? 'Cobrado por' : 'Recibido por'}</small>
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

        {/* Dinero */}
        <section className="ch-detail__section">
          <h4>Cobro</h4>
          {row.amount > 0 ? (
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
            <p className="ch-detail__muted">No se cobró dinero: solo se recibieron envases.</p>
          )}
        </section>

        {/* Envases */}
        <section className="ch-detail__section">
          <h4>Envases vacíos recibidos</h4>
          <div className="ch-detail__containers">
            <span className={`ch-chip ch-chip--balloon ${row.balloons_returned > 0 ? '' : 'ch-chip--zero'}`}>
              <CbIcon name="balloon" size={15} />{unitLabel(row.balloons_returned, 'balón', 'balones')}
            </span>
            <span className={`ch-chip ch-chip--bidon ${row.bidons_returned > 0 ? '' : 'ch-chip--zero'}`}>
              <CbIcon name="bidon" size={15} />{unitLabel(row.bidons_returned, 'bidón', 'bidones')}
            </span>
          </div>
        </section>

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
