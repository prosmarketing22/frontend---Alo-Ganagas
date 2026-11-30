import { CbIcon } from './CollectionIcons';
import { fullAddress, formatPhone, initials, money } from './collectionUtils';
import '../../../styles/components/collection.css';

/** Tres indicadores diferenciados: deuda en soles, balones vacíos y bidones vacíos. */
export const CollectionStats = ({ debt, balloons, bidons, size = 'md' }) => (
  <div className={`cb-stats cb-stats--${size}`}>
    <div className={`cb-stat cb-stat--debt ${debt > 0 ? '' : 'cb-stat--zero'}`}>
      <strong>{money(debt)}</strong>
      <span>Deuda total</span>
    </div>
    <div className={`cb-stat cb-stat--balloon ${balloons > 0 ? '' : 'cb-stat--zero'}`}>
      <CbIcon name="balloon" size={size === 'sm' ? 22 : 26} strokeWidth={1.7} className="cb-stat__icon" />
      <span className="cb-stat__text">
        <strong>{balloons}</strong>
        <span>{balloons === 1 ? 'Balón vacío' : 'Balones vacíos'}</span>
      </span>
    </div>
    <div className={`cb-stat cb-stat--bidon ${bidons > 0 ? '' : 'cb-stat--zero'}`}>
      <CbIcon name="bidon" size={size === 'sm' ? 22 : 26} strokeWidth={1.7} className="cb-stat__icon" />
      <span className="cb-stat__text">
        <strong>{bidons}</strong>
        <span>{bidons === 1 ? 'Bidón vacío' : 'Bidones vacíos'}</span>
      </span>
    </div>
  </div>
);

/** Identidad del cliente: dirección (destacada, primero), nombre y celular. */
export const CollectionIdentity = ({ customer, phoneLink = false }) => (
  <div className="cb-identity">
    <span className="cb-avatar" aria-hidden="true">{initials(customer.full_name)}</span>
    <div className="cb-identity__text">
      <strong className="cb-identity__address">{fullAddress(customer.address, customer.district) || 'Sin dirección'}</strong>
      <span className="cb-identity__line"><CbIcon name="user" size={14} />{customer.full_name || 'Cliente'}</span>
      {customer.phone && (
        phoneLink
          ? <a className="cb-identity__line cb-identity__phone" href={`tel:${customer.phone}`}><CbIcon name="phone" size={14} />{formatPhone(customer.phone)}</a>
          : <span className="cb-identity__line"><CbIcon name="phone" size={14} />{formatPhone(customer.phone)}</span>
      )}
    </div>
  </div>
);

export const CollectionCustomerCard = ({ customer, currentUserId, onOpen }) => {
  const mine = customer.assigned_to && customer.assigned_to === currentUserId;
  const other = customer.assigned_to && customer.assigned_to !== currentUserId;
  return (
    <button type="button" className={`cb-card ${mine ? 'cb-card--mine' : ''}`} onClick={() => onOpen(customer)}>
      <span className="cb-card__top">
        <CollectionIdentity customer={customer} />
        <CbIcon name="chevronRight" size={22} className="cb-card__chevron" />
      </span>
      {(mine || other || customer.overdue_debt > 0) && (
        <span className="cb-card__tags">
          {mine && <span className="cb-tag cb-tag--blue">Asignado a ti</span>}
          {other && <span className="cb-tag cb-tag--gray">Cobro asignado a {customer.assigned_to_name}</span>}
          {customer.overdue_debt > 0 && <span className="cb-tag cb-tag--red">Vencido {money(customer.overdue_debt)}</span>}
        </span>
      )}
      <CollectionStats debt={customer.pending_debt} balloons={customer.balloons_pending} bidons={customer.bidons_pending} />
    </button>
  );
};

export default CollectionCustomerCard;
