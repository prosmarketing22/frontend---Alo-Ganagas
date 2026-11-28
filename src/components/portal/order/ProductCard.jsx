import { ProductImage } from './ProductImage';
import { QuantityStepper } from './QuantityStepper';
import {
  formatMoney,
  hasSpecialPrice,
  presentationLabel,
  priceUnitLabel,
  quantityStep,
  minQuantity
} from '../../../utils/orderFlow';

/**
 * Tarjeta de producto: imagen, nombre, marca, presentación, precio (y "Tu precio" si el
 * cliente tiene precio especial), "Ver detalles" y "Agregar" (o el selector si ya está en el carrito).
 */
export const ProductCard = ({ product, cartItem, onAdd, onChangeQty, onRemove, onDetails, index = 0 }) => {
  const special = hasSpecialPrice(product);
  const presentation = presentationLabel(product);
  const unit = priceUnitLabel(product);

  return (
    <article className={`of-card ${special ? 'of-card--special' : ''}`} style={{ '--of-i': index }}>
      <button type="button" className="of-card__media" onClick={() => onDetails(product)} aria-label={`Ver detalles de ${product.name}`}>
        <ProductImage product={product} />
      </button>

      <div className="of-card__info">
        <button type="button" className="of-card__name" onClick={() => onDetails(product)}>
          {product.name}
        </button>
        {presentation && <span className="of-card__presentation">{presentation}</span>}
        {product.brand && <span className="of-card__brand">Marca: <strong>{product.brand}</strong></span>}
        <span className={`of-card__price ${special ? 'of-card__price--regular' : ''}`}>
          {formatMoney(product.regular_price ?? product.price)}
          {unit && <small> {unit}</small>}
        </span>
        {special && (
          <span className="of-card__special">Tu precio: {formatMoney(product.price)}</span>
        )}
      </div>

      <div className="of-card__actions">
        <button type="button" className="of-btn of-btn--outline" onClick={() => onDetails(product)}>
          Ver detalles
        </button>
        {cartItem ? (
          <QuantityStepper
            value={cartItem.quantity}
            onChange={(q) => onChangeQty(product.id, q)}
            onRemove={() => onRemove(product.id)}
            min={minQuantity(product)}
            step={quantityStep(product)}
            allowsDecimals={product.unit_allows_decimals}
            label={`Cantidad de ${product.name}`}
          />
        ) : (
          <button type="button" className="of-btn of-btn--grad" onClick={() => onAdd(product)}>
            Agregar
          </button>
        )}
      </div>
    </article>
  );
};

export default ProductCard;
