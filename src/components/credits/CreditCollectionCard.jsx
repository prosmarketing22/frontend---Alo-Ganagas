import { CbIcon } from '../repartidor/collection/CollectionIcons';
import { CollectionIdentity, CollectionStats } from '../repartidor/collection/CollectionCustomerCard';
import { DEBT_STATUS, debtStatusText } from '../repartidor/collection/collectionUtils';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';

/** Estado de la deuda como pastilla de color: "Vencido S/ 50.00", "Al día · vence el 15/12"… */
export const DebtStatusPill = ({ customer, size = 'md' }) => {
  const status = DEBT_STATUS[customer.debt_status] || DEBT_STATUS.SIN_DEUDA;
  return (
    <span className={`cc-status cc-status--${status.tone} cc-status--${size}`} title={status.label}>
      <CbIcon name={status.icon} size={size === 'sm' ? 12 : 13} strokeWidth={2.4} />
      {debtStatusText(customer)}
    </span>
  );
};

/** Etiquetas del cliente: estado de la deuda, comportamiento (si no es puntual), límite y asignación. */
export const CreditCustomerTags = ({ customer }) => {
  const atLimit = customer.credit_limit > 0 && customer.pending_debt >= customer.credit_limit;
  return (
    <div className="cb-card__tags cc-tags">
      <DebtStatusPill customer={customer} />
      {customer.payment_behavior && customer.payment_behavior !== 'PUNTUAL' && (
        <PaymentBehaviorBadge behavior={customer.payment_behavior} size="sm" short />
      )}
      {atLimit && <span className="cb-tag cb-tag--red">Límite alcanzado</span>}
      {customer.assigned_to_name && <span className="cb-tag cb-tag--blue">Cobro asignado a {customer.assigned_to_name}</span>}
    </div>
  );
};

/**
 * Acciones del cliente: Cobrar · Recojo de balón · Recojo de bidón · Ver detalle.
 * onAction(action, customer) con action = 'money' | 'balloons' | 'bidons' | 'detail'
 */
export const CreditCustomerActions = ({ customer, onAction, showDetail = true }) => {
  const hasDebt = customer.pending_debt > 0;
  const hasBalloons = customer.balloons_pending > 0;
  const hasBidons = customer.bidons_pending > 0;
  return (
    <div className={`cc-actions ${showDetail ? '' : 'cc-actions--no-detail'}`}>
      <button
        type="button"
        className="cc-act cc-act--pay"
        disabled={!hasDebt}
        title={hasDebt ? 'Registrar el pago total o parcial de la deuda' : 'El cliente no tiene deuda pendiente'}
        onClick={() => onAction('money', customer)}
      >
        <CbIcon name="cash" size={18} strokeWidth={2.1} /> Cobrar
      </button>
      <button
        type="button"
        className="cc-act cc-act--balloon"
        disabled={!hasBalloons}
        title={hasBalloons ? 'Registrar la devolución de balones vacíos' : 'El cliente no debe balones'}
        onClick={() => onAction('balloons', customer)}
      >
        <CbIcon name="balloon" size={18} strokeWidth={2} /> Recojo de balón
      </button>
      <button
        type="button"
        className="cc-act cc-act--bidon"
        disabled={!hasBidons}
        title={hasBidons ? 'Registrar la devolución de bidones vacíos' : 'El cliente no debe bidones'}
        onClick={() => onAction('bidons', customer)}
      >
        <CbIcon name="bidon" size={18} strokeWidth={2} /> Recojo de bidón
      </button>
      {showDetail && (
        <button
          type="button"
          className="cc-act cc-act--detail"
          title="Historial de deudas, cobros y devoluciones"
          onClick={() => onAction('detail', customer)}
        >
          <CbIcon name="note" size={18} strokeWidth={2} /> Ver detalle
        </button>
      )}
    </div>
  );
};

/** Tarjeta de cliente en "Créditos y Cobros" (Gerencia/Base), réplica de 2.png. */
export const CreditCollectionCard = ({ customer, onAction }) => (
  <article className="cb-card cc-card">
    <button
      type="button"
      className="cc-card__head"
      onClick={() => onAction('detail', customer)}
      aria-label={`Ver detalle de ${customer.full_name}`}
    >
      <CollectionIdentity customer={customer} />
      <CbIcon name="chevronRight" size={22} className="cb-card__chevron" />
    </button>
    <CreditCustomerTags customer={customer} />
    <CollectionStats debt={customer.pending_debt} balloons={customer.balloons_pending} bidons={customer.bidons_pending} />
    <CreditCustomerActions customer={customer} onAction={onAction} />
  </article>
);

export default CreditCollectionCard;
