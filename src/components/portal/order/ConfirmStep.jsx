import { ProductImage } from './ProductImage';
import { OrderIcon } from './OrderIcons';
import { CartTotals } from './CartView';
import { formatScheduleLabel } from '../../../utils/businessHours';
import {
  formatMoney,
  formatQty,
  lineTotal,
  presentationLabel,
  paymentMethodLabel
} from '../../../utils/orderFlow';

const InfoRow = ({ icon, tone, title, children, onEdit }) => (
  <div className="of-info">
    <span className={`of-info__icon of-info__icon--${tone}`}><OrderIcon name={icon} size={26} /></span>
    <div className="of-info__body">
      <strong>{title}</strong>
      {children}
    </div>
    {onEdit && (
      <button type="button" className="of-info__edit" onClick={onEdit} aria-label={`Cambiar ${title.toLowerCase()}`}>
        Cambiar
      </button>
    )}
  </div>
);

/**
 * Paso "Confirmar Pedido": productos, resumen de pago, dirección, tipo de entrega,
 * método de pago y uso del saldo GANAGAS.
 */
export const ConfirmStep = ({ items, totals, form, settings, onEditCart, onEditDelivery, error, payNow = null, payLater = false }) => {
  const eta = settings?.delivery_eta;
  const scheduled = form.mode === 'scheduled' && form.schedule?.time;

  return (
    <div className="of-confirm">
      <section className="of-confirm__block">
        <header className="of-confirm__head">
          <strong>Productos ({items.length})</strong>
          <button type="button" className="of-text-link" onClick={onEditCart}>Editar</button>
        </header>
        <div className="of-confirm__items">
          {items.map(item => {
            const presentation = presentationLabel(item);
            return (
              <div key={item.id} className="of-confirm__item">
                <ProductImage product={item} />
                <div className="of-confirm__item-text">
                  <span className="of-confirm__item-name">{item.name}</span>
                  {presentation && <span className="of-confirm__item-presentation">{presentation}</span>}
                  <span className="of-confirm__item-qty">{formatQty(item.quantity)} × {formatMoney(item.price)}</span>
                  {item.includes_container && (
                    <span className="of-confirm__item-extra">+ envase nuevo {formatMoney(item.container_price)} c/u</span>
                  )}
                </div>
                <strong className="of-confirm__item-total">{formatMoney(lineTotal(item))}</strong>
              </div>
            );
          })}
        </div>
      </section>

      <section className="of-confirm__block">
        <header className="of-confirm__head"><strong>Resumen de pago</strong></header>
        <div className="of-confirm__pay">
          {totals.containers === 0 && (
            <div className="of-totals__row"><span>Productos:</span><span>{formatMoney(totals.products)}</span></div>
          )}
          <CartTotals totals={totals} showGanagas />
          {totals.savings > 0 && (
            <p className="of-confirm__saving">
              <OrderIcon name="tag" size={16} /> Con tu precio especial ahorras {formatMoney(totals.savings)}
            </p>
          )}
        </div>
      </section>

      <div className="of-confirm__infos">
        <InfoRow icon="pin" tone="blue" title="Dirección de entrega" onEdit={onEditDelivery}>
          <span>{form.address}</span>
          {form.district && <span>{form.district}</span>}
          {form.reference && <span>Ref: {form.reference}</span>}
        </InfoRow>
        <InfoRow icon="truck" tone="navy" title="Tipo de entrega" onEdit={onEditDelivery}>
          <span>
            {scheduled
              ? `Programado: ${formatScheduleLabel(form.schedule.dateStr, form.schedule.time)}`
              : `Entrega lo antes posible${eta ? ` (${eta.min} - ${eta.max} min)` : ''}`}
          </span>
        </InfoRow>
        <InfoRow icon="wallet" tone="blue" title="Método de pago" onEdit={onEditDelivery}>
          <span>{paymentMethodLabel(form.paymentMethod)}{totals.total <= 0 ? ' (no hay saldo por pagar)' : ''}</span>
          {payNow && (
            <>
              <span><b>Pagas ahora {formatMoney(payNow.amount)}</b></span>
              <span>{payNow.proof.voucher ? 'Captura adjunta' : `N° de operación ${payNow.proof.operation.trim()}`} · lo verificaremos</span>
            </>
          )}
          {payLater && <span>Pagarás al recibir tu pedido</span>}
        </InfoRow>
        <InfoRow icon="gift" tone="orange" title="Usará saldo GANAGAS" onEdit={onEditDelivery}>
          <span>{totals.ganagas > 0 ? `Sí, ${formatMoney(totals.ganagas)}` : 'No'}</span>
        </InfoRow>
        {form.notes?.trim() && (
          <InfoRow icon="edit" tone="navy" title="Notas" onEdit={onEditDelivery}>
            <span>{form.notes.trim()}</span>
          </InfoRow>
        )}
      </div>

      {error && (
        <div className="of-alert" role="alert">
          <OrderIcon name="alert" size={20} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default ConfirmStep;
