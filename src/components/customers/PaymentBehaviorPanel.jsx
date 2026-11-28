import { Link } from 'react-router-dom';
import { BehaviorIcon } from './PaymentBehaviorBadge';
import { PAYMENT_BEHAVIORS, formatCurrency } from '../../utils/customerProfile';
import '../../styles/components/purchaseHabits.css';

// ============================================================
// COMPORTAMIENTO DE PAGO Y RIESGO DE COBRANZA (piezas compartidas)
// Nuevo pedido (Base/Gerencia), entrega (repartidor) y vista 360.
// Es información de referencia: nunca impide registrar un pedido;
// lo único que se bloquea es el CRÉDITO cuando hay riesgo de cobranza.
// ============================================================

const BANNER_COPY = {
  PUNTUAL: { subtitle: 'Excelente historial de pagos', tone: 'green' },
  DEMORA: { subtitle: 'Este cliente suele pagar con retrasos.', tone: 'amber', warn: true },
  RIESGO: { subtitle: 'Antecedentes de morosidad. Solo se permite atender con pago.', tone: 'red', warn: true }
};

export const isCollectionRisk = (behavior) => behavior === 'RIESGO';

/**
 * Banner del comportamiento de pago con enlace "Ver detalle" (abre la ficha
 * del cliente en otra pestaña para no perder el pedido en curso).
 */
export const BehaviorBanner = ({ behavior, reason, detailTo, compact = false }) => {
  const config = PAYMENT_BEHAVIORS[behavior] || PAYMENT_BEHAVIORS.PUNTUAL;
  const copy = BANNER_COPY[config.value];
  return (
    <div className={`pb-banner pb-banner--${copy.tone} ${compact ? 'pb-banner--compact' : ''}`} role={behavior === 'RIESGO' ? 'alert' : undefined}>
      <span className="pb-banner__icon"><BehaviorIcon behavior={config.value} size={compact ? 18 : 22} /></span>
      <div className="pb-banner__body">
        <span className="pb-banner__eyebrow">Comportamiento de pago</span>
        <strong className="pb-banner__title">{config.label}</strong>
        <span className={`pb-banner__subtitle ${copy.warn ? 'pb-banner__subtitle--warn' : ''}`}>
          {copy.warn && '⚠ '}{copy.subtitle}
        </span>
        {reason && <span className="pb-banner__reason" title={reason}>{reason}</span>}
      </div>
      {detailTo && (
        <Link className="pb-banner__link" to={detailTo} target="_blank" rel="noreferrer">
          Ver detalle ›
        </Link>
      )}
    </div>
  );
};

/**
 * Deuda actual / Límite de crédito / Disponible. Con riesgo de cobranza el
 * crédito autorizado es S/ 0.00 aunque tenga un límite configurado.
 */
export const CreditStats = ({ pendingDebt = 0, creditLimit = 0, blocked = false, compact = false }) => {
  const available = blocked ? 0 : Math.max((Number(creditLimit) || 0) - (Number(pendingDebt) || 0), 0);
  const isCash = !blocked && (Number(creditLimit) || 0) <= 0;
  const debtCell = (
    <div className="pb-stats__item">
      <span>Deuda actual</span>
      <strong className={Number(pendingDebt) > 0 ? 'pb-text--red' : 'pb-text--green'}>{formatCurrency(pendingDebt)}</strong>
    </div>
  );

  // Cliente al contado (sin límite de crédito): no hay crédito que mostrar
  if (isCash) {
    return (
      <div className={`pb-stats ${compact ? 'pb-stats--compact' : ''}`}>
        {debtCell}
        <div className="pb-stats__item">
          <span>Condición</span>
          <strong className="pb-text--blue">Contado</strong>
        </div>
        <div className="pb-stats__item">
          <span>Crédito</span>
          <strong className="pb-text--muted">No aplica</strong>
        </div>
      </div>
    );
  }

  return (
    <div className={`pb-stats ${compact ? 'pb-stats--compact' : ''}`}>
      {debtCell}
      <div className="pb-stats__item">
        <span>{blocked ? 'Crédito autorizado' : 'Límite de crédito'}</span>
        <strong className={blocked ? 'pb-text--red' : 'pb-text--blue'}>{formatCurrency(blocked ? 0 : creditLimit)}</strong>
        {blocked && Number(creditLimit) > 0 && (
          <small className="pb-stats__note">Límite {formatCurrency(creditLimit)} bloqueado</small>
        )}
      </div>
      <div className="pb-stats__item">
        <span>Disponible</span>
        <strong className={available > 0 ? 'pb-text--green' : 'pb-text--red'}>{formatCurrency(available)}</strong>
      </div>
    </div>
  );
};

/**
 * Aviso de riesgo de cobranza.
 * @param {'order'|'delivery'} context
 */
export const CollectionRiskNotice = ({ context = 'order', pendingDebt = 0, total }) => {
  if (context === 'delivery') {
    return (
      <div className="pb-risk pb-risk--delivery" role="alert">
        <span className="pb-risk__siren" aria-hidden="true">🚨</span>
        <div>
          <strong>RIESGO DE COBRANZA</strong>
          <span>
            Este cliente debe realizar el pago de este pedido
            {total !== undefined ? ` (${formatCurrency(total)})` : ''}. No se permite crédito.
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="pb-risk" role="alert">
      <span className="pb-risk__dot" aria-hidden="true" />
      <div>
        <strong>Riesgo de Cobranza</strong>
        <span>El pedido sí puede generarse, pero <b>no como crédito</b>: el cliente debe pagar el pedido.</span>
        {Number(pendingDebt) <= 0 && (
          <span className="pb-risk__muted">
            No tiene deuda actualmente, pero no se le debe otorgar crédito debido a su historial registrado.
          </span>
        )}
      </div>
    </div>
  );
};
