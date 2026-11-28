import { ProductImage } from './ProductImage';
import { QuantityStepper } from './QuantityStepper';
import { OrderIcon } from './OrderIcons';
import {
  formatMoney,
  lineTotal,
  presentationLabel,
  canChooseContainer,
  quantityStep,
  minQuantity
} from '../../../utils/orderFlow';

/**
 * Totales del carrito (subtotal, envases, ahorro por precio especial, saldo GANAGAS, total).
 */
export const CartTotals = ({ totals, showGanagas = false, compact = false }) => (
  <div className={`of-totals ${compact ? 'of-totals--compact' : ''}`}>
    {totals.containers > 0 && (
      <>
        <div className="of-totals__row"><span>Productos:</span><span>{formatMoney(totals.products)}</span></div>
        <div className="of-totals__row"><span>Envases nuevos:</span><span>{formatMoney(totals.containers)}</span></div>
      </>
    )}
    <div className="of-totals__row"><span>Subtotal:</span><span>{formatMoney(totals.subtotal)}</span></div>
    {showGanagas && totals.ganagas > 0 && (
      <div className="of-totals__row of-totals__row--discount">
        <span>Saldo GANAGAS utilizado:</span><span>- {formatMoney(totals.ganagas)}</span>
      </div>
    )}
    <div className="of-totals__row of-totals__row--total">
      <span>{showGanagas ? 'Total a pagar:' : 'Total:'}</span>
      <strong>{formatMoney(showGanagas ? totals.total : totals.subtotal)}</strong>
    </div>
  </div>
);

export const SavingsBanner = ({ amount }) => (
  amount > 0 ? (
    <div className="of-savings">
      <span>Ahorro por precio especial:</span>
      <strong>- {formatMoney(amount)}</strong>
    </div>
  ) : null
);

/**
 * Línea del carrito: imagen, nombre, presentación, precio c/u, cantidad, total y envase.
 */
export const CartLine = ({ item, onChangeQty, onRemove, onToggleContainer, onDetails, compact = false }) => {
  const presentation = presentationLabel(item);
  const containerOption = canChooseContainer(item);

  return (
    <article className={`of-line ${compact ? 'of-line--compact' : ''}`}>
      <button type="button" className="of-line__media" onClick={() => onDetails?.(item)} aria-label={`Ver ${item.name}`}>
        <ProductImage product={item} />
      </button>
      <div className="of-line__body">
        <div className="of-line__head">
          <div className="of-line__titles">
            <strong className="of-line__name">{item.name}</strong>
            {presentation && <span className="of-line__presentation">{presentation}</span>}
            <span className="of-line__unit">{formatMoney(item.price)} c/u</span>
          </div>
          <button type="button" className="of-line__remove" onClick={() => onRemove(item.id)} aria-label={`Quitar ${item.name}`}>
            <OrderIcon name="trash" size={compact ? 18 : 22} />
          </button>
        </div>

        {containerOption && compact && item.includes_container && (
          <span className="of-line__badge">Con envase nuevo</span>
        )}

        <div className="of-line__foot">
          <QuantityStepper
            value={item.quantity}
            onChange={(q) => onChangeQty(item.id, q)}
            min={minQuantity(item)}
            step={quantityStep(item)}
            allowsDecimals={item.unit_allows_decimals}
            size={compact ? 'sm' : 'md'}
            label={`Cantidad de ${item.name}`}
          />
          <strong className="of-line__total">{formatMoney(lineTotal(item))}</strong>
        </div>
      </div>

      {containerOption && !compact && (
        <div className="of-line__container" role="radiogroup" aria-label={`Envase de ${item.name}`}>
          <button
            type="button"
            role="radio"
            aria-checked={!item.includes_container}
            className={!item.includes_container ? 'is-active' : ''}
            onClick={() => onToggleContainer(item.id, false)}
          >
            <strong>Solo recarga</strong>
            <span>Entrego mi envase vacío</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={item.includes_container}
            className={item.includes_container ? 'is-active' : ''}
            onClick={() => onToggleContainer(item.id, true)}
          >
            <strong>Con envase nuevo</strong>
            <span>+ {formatMoney(item.container_price)} c/u</span>
          </button>
        </div>
      )}
    </article>
  );
};

/**
 * Paso "Carrito".
 */
export const CartView = ({ items, totals, handlers, onContinueShopping }) => (
  <div className="of-cart">
    <div className="of-cart__lines">
      {items.map(item => <CartLine key={item.id} item={item} {...handlers} />)}
    </div>

    <SavingsBanner amount={totals.savings} />

    <div className="of-panel">
      <CartTotals totals={totals} />
    </div>

    <button type="button" className="of-link-btn" onClick={onContinueShopping}>
      <OrderIcon name="plus" size={18} strokeWidth={2.4} /> Seguir comprando
    </button>
  </div>
);

export default CartView;
