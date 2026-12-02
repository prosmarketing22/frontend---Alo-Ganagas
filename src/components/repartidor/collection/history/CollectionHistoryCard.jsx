import { CbIcon } from '../CollectionIcons';
import { formatPhone, fullAddress, initials, money } from '../collectionUtils';
import {
  STATUS_CONFIG, collectorRoleLabel, formatWhen, getStatus, methodTone, paymentText
} from './collectionHistoryUtils';

const METHOD_ICON = {
  cash: 'cash', yape: 'smartphone', plin: 'smartphone', transfer: 'transfer', fise: 'note', mixed: 'wallet', other: 'wallet'
};

/** Chip del método de pago ("Pago: Efectivo"), con el color de cada método */
export const PaymentChip = ({ row, prefix = true }) => {
  const tone = methodTone(row.payment_method);
  return (
    <span className={`ch-chip ch-chip--method ch-chip--${tone}`}>
      <CbIcon name={METHOD_ICON[tone]} size={14} />
      <span>{prefix && 'Pago: '}<b>{paymentText(row)}</b></span>
    </span>
  );
};

/** Quién cobró: "Tú", o la oficina (Gerencia/Base) cuando lo recibió ahí */
export const CollectorName = ({ row }) => {
  const role = collectorRoleLabel(row.collected_by_role);
  return (
    <>
      <b>{row.collected_by_name || 'Sin nombre'}</b>
      {row.is_mine && <em className="ch-me">Tú</em>}
      {role && <em className="ch-role">{role}</em>}
    </>
  );
};

/**
 * Tarjeta del Historial de Cobros (solo lectura). Al tocarla se abre el detalle.
 * Dirección primero y destacada, como en todas las vistas con datos del cliente.
 */
export const CollectionHistoryCard = ({ row, onOpen }) => {
  const status = getStatus(row);
  const cfg = STATUS_CONFIG[status];
  const when = formatWhen(row.moved_at);
  const orders = Array.isArray(row.related_orders) ? row.related_orders : [];
  const mainOrder = orders[0];
  const isLegacy = row.source === 'LEGACY';

  const open = () => onOpen?.(row);
  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  };

  return (
    <article
      className={`ch-card ch-card--${cfg.tone}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={onKeyDown}
      aria-label={`Ver detalle del cobro ${row.operation_number || ''} de ${row.customer_name || 'cliente'}`}
    >
      <div className="ch-card__top">
        <span className={`cb-avatar ch-card__avatar ch-card__avatar--${cfg.tone}`} aria-hidden="true">{initials(row.customer_name)}</span>

        <div className="ch-card__who">
          <strong className="ch-card__address">{fullAddress(row.customer_address, row.customer_district) || 'Sin dirección'}</strong>
          <span className="ch-card__name">{row.customer_name || 'Cliente'}</span>
          {row.customer_phone && (
            <a className="ch-card__phone" href={`tel:${row.customer_phone}`} onClick={(event) => event.stopPropagation()}>
              <CbIcon name="phone" size={13} />{formatPhone(row.customer_phone)}
            </a>
          )}
        </div>

        <div className="ch-card__aside">
          <span className={`ch-badge ch-badge--${cfg.tone}`}>
            <CbIcon name={cfg.icon} size={13} strokeWidth={2.4} />{cfg.label}
          </span>
          <span className={`ch-amount ch-amount--${cfg.tone}`}>{row.amount > 0 ? money(row.amount) : 'S/ 0.00'}</span>
        </div>
      </div>

      {/* Nº de cobro, fecha y hora */}
      <div className="ch-card__meta">
        <span className={`ch-number ${isLegacy ? 'ch-number--legacy' : ''}`}>
          <CbIcon name={isLegacy ? 'note' : 'checkCircle'} size={13} strokeWidth={2.2} />
          {isLegacy ? (row.origin_label || 'Registro anterior') : <>Cobro N° <b>{row.operation_number}</b></>}
        </span>
        {when && (
          <>
            <span><CbIcon name="calendar" size={13} />{when.date}</span>
            <span><CbIcon name="clock" size={13} />{when.time}</span>
          </>
        )}
      </div>

      {/* Envases recibidos, método de pago y saldo */}
      <div className="ch-card__chips">
        <span className={`ch-chip ch-chip--balloon ${row.balloons_returned > 0 ? '' : 'ch-chip--zero'}`} title="Balones vacíos recibidos">
          <CbIcon name="balloon" size={14} />Balones: <b>{row.balloons_returned}</b>
        </span>
        <span className={`ch-chip ch-chip--bidon ${row.bidons_returned > 0 ? '' : 'ch-chip--zero'}`} title="Bidones vacíos recibidos">
          <CbIcon name="bidon" size={14} />Bidones: <b>{row.bidons_returned}</b>
        </span>
        {row.amount > 0
          ? <PaymentChip row={row} />
          : <span className="ch-chip ch-chip--other"><CbIcon name="wallet" size={14} />Sin cobro de dinero</span>}
        {status === 'PARTIAL' && (
          <span className="ch-chip ch-chip--pending">
            <CbIcon name="clock" size={14} />Saldo pendiente: <b>{money(row.debt_after)}</b>
          </span>
        )}
      </div>

      {/* Quién cobró y pedido relacionado */}
      <footer className="ch-card__foot">
        <span className={`ch-by ${row.is_mine ? 'ch-by--mine' : ''}`}>
          <CbIcon name="moto" size={16} />
          <span>{row.amount > 0 ? 'Cobrado por' : 'Recibido por'}: <CollectorName row={row} /></span>
        </span>
        <span className="ch-order">
          <CbIcon name="note" size={14} />
          <span>
            Pedido: {mainOrder ? <b>{mainOrder.order_number}</b> : <i>—</i>}
            {orders.length > 1 && <em className="ch-order__more">+{orders.length - 1}</em>}
          </span>
        </span>
        <CbIcon name="chevronRight" size={18} className="ch-card__chevron" />
      </footer>
    </article>
  );
};

export default CollectionHistoryCard;
