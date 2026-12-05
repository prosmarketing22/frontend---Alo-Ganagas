import { CbIcon } from '../CollectionIcons';
import { fullAddress, initials, money } from '../collectionUtils';
import {
  STATUS_CONFIG, collectorRoleLabel, containersText, formatVisitWhen, getStatus, hasContainersAfter,
  methodTone, operationNumbers, paymentText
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

/** Envases que el cliente quedó debiendo después de la visita ("Balones: 0 · Bidones: 1") */
export const PendingContainers = ({ row, label = 'Por devolver:' }) => {
  if (!hasContainersAfter(row)) return null;
  const balloons = Number(row.balloons_after) || 0;
  const bidons = Number(row.bidons_after) || 0;
  return (
    <>
      {label && <span className="ch-chips-label">{label}</span>}
      <span className={`ch-chip ch-chip--balloon ${balloons > 0 ? '' : 'ch-chip--zero'}`} title="Balones vacíos que el cliente aún debe devolver">
        <CbIcon name="balloon" size={14} />Balones: <b>{balloons}</b>
      </span>
      <span className={`ch-chip ch-chip--bidon ${bidons > 0 ? '' : 'ch-chip--zero'}`} title="Bidones vacíos que el cliente aún debe devolver">
        <CbIcon name="bidon" size={14} />Bidones: <b>{bidons}</b>
      </span>
    </>
  );
};

/**
 * Tarjeta del Historial de Pagos (réplica de 1.png, solo lectura). Al tocarla se abre el detalle.
 * Una tarjeta por visita: el pago de deuda y los vacíos recogidos van juntos aunque el repartidor
 * los haya registrado por separado. Dirección primero y destacada.
 */
export const CollectionHistoryCard = ({ row, onOpen }) => {
  const status = getStatus(row);
  const cfg = STATUS_CONFIG[status];
  const when = formatVisitWhen(row);
  const orders = Array.isArray(row.related_orders) ? row.related_orders : [];
  const mainOrder = orders[0];
  const isLegacy = row.source === 'LEGACY';
  const numbers = operationNumbers(row);
  const received = containersText(row.balloons_returned, row.bidons_returned);
  const hasMoney = row.amount > 0;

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
      aria-label={`Ver detalle del cobro ${numbers.main || row.origin_label || ''} de ${row.customer_name || 'cliente'}`}
    >
      <div className="ch-card__top">
        <span className={`cb-avatar ch-card__avatar ch-card__avatar--${cfg.tone}`} aria-hidden="true">{initials(row.customer_name)}</span>

        <div className="ch-card__who">
          <strong className="ch-card__address">{fullAddress(row.customer_address, row.customer_district) || 'Sin dirección'}</strong>
          <span className="ch-card__name">{row.customer_name || 'Cliente'}</span>
        </div>

        <div className="ch-card__aside">
          <span className={`ch-badge ch-badge--${cfg.tone}`}>
            <CbIcon name={cfg.icon} size={13} strokeWidth={2.4} />{cfg.label}
          </span>
          <span className={`ch-amount ch-amount--${cfg.tone}`}>{money(hasMoney ? row.amount : 0)}</span>
        </div>
      </div>

      {/* Nº de cobro, fecha y hora (rango si se registró en varios pasos) */}
      <div className="ch-card__meta">
        <span className={`ch-number ${isLegacy ? 'ch-number--legacy' : ''}`}>
          <CbIcon name={isLegacy ? 'note' : 'checkCircle'} size={14} strokeWidth={2.2} />
          {isLegacy
            ? (row.origin_label || 'Registro anterior')
            : <>Cobro N° <b>{numbers.main}</b>{numbers.extra > 0 && <em className="ch-number__more">+{numbers.extra}</em>}</>}
        </span>
        {when && (
          <>
            <span><CbIcon name="calendar" size={14} />{when.date}</span>
            <span><CbIcon name="clock" size={14} />{when.time}</span>
          </>
        )}
      </div>

      {/* Pago de deuda y vacíos recogidos, juntos */}
      {(hasMoney || received) && (
        <div className="ch-lines">
          {hasMoney && (
            <div className="ch-line ch-line--money">
              <CbIcon name="cash" size={18} />
              <span className="ch-line__label">Pago de deuda: <b>{paymentText(row)}</b></span>
              <strong className="ch-line__value">{money(row.amount)}</strong>
            </div>
          )}
          {received && (
            <div className="ch-line ch-line--containers">
              <CbIcon name={row.balloons_returned > 0 ? 'balloon' : 'bidon'} size={18} />
              <span className="ch-line__label">Vacíos recogidos <span className="ch-line__hint">(devolución)</span></span>
              <span className="ch-line__pill">{received}</span>
            </div>
          )}
        </div>
      )}

      {/* Envases que quedan por devolver, cobro sin dinero y saldo */}
      <div className="ch-card__chips">
        <PendingContainers row={row} />
        {!hasMoney && <span className="ch-chip ch-chip--other"><CbIcon name="cash" size={14} />Sin cobro de dinero</span>}
        {status === 'PARTIAL' && (
          <span className="ch-chip ch-chip--pending">
            <CbIcon name="clock" size={14} />Saldo pendiente: <b>{money(row.debt_after)}</b>
          </span>
        )}
      </div>

      {/* Quién cobró y pedido relacionado */}
      <footer className="ch-card__foot">
        <div className={`ch-by ${row.is_mine ? 'ch-by--mine' : ''}`}>
          <CbIcon name="moto" size={17} />
          <span>{hasMoney ? 'Cobrado por' : 'Recibido por'}: <CollectorName row={row} /></span>
          <CbIcon name="chevronRight" size={18} className="ch-card__chevron" />
        </div>
        <div className="ch-order">
          <CbIcon name="note" size={15} />
          <span>
            Pedido: {mainOrder ? <b>{mainOrder.order_number}</b> : <i>—</i>}
            {orders.length > 1 && <em className="ch-order__more">+{orders.length - 1}</em>}
          </span>
        </div>
      </footer>
    </article>
  );
};

export default CollectionHistoryCard;
