import { ProductImage } from './ProductImage';
import { QuantityStepper } from './QuantityStepper';
import { OrderIcon } from './OrderIcons';
import {
  formatMoney,
  hasSpecialPrice,
  presentationLabel,
  priceUnitLabel,
  capacityLabel,
  balloonTypeLabel,
  simpleBalloonTitle,
  isUsualBalloon,
  usualKitchensText,
  quantityStep,
  minQuantity
} from '../../../utils/orderFlow';

/** "10 KG · Normal", "20 L"; para el resto, la presentación de siempre ("Por metro"). */
const cardPresentation = (product) => {
  const capacity = capacityLabel(product);
  if (!capacity) return presentationLabel(product);
  return [capacity.toUpperCase(), balloonTypeLabel(product)].filter(Boolean).join(' · ');
};

/**
 * Tarjeta de producto de la lista única de cada categoría (todas las marcas juntas): etiqueta
 * «BALÓN QUE USAS» (solo si Gerencia lo configuró para alguna cocina del cliente), imagen,
 * nombre, presentación, marca, precio y "Ver detalles" / "Agregar" (o el selector si ya está en
 * el carrito). Con precio especial del cliente, el precio general (azul) se achica y
 * "Tu precio" (verde) es lo que más destaca; sin precio especial el precio azul queda grande.
 *
 * @param {boolean} showKitchens - el cliente tiene varias cocinas: la etiqueta dice cuál usa este balón
 */
export const ProductCard = ({ product, cartItem, onAdd, onChangeQty, onRemove, onDetails, index = 0, showKitchens = false }) => {
  const special = hasSpecialPrice(product);
  const unit = priceUnitLabel(product);
  const usual = isUsualBalloon(product);
  const kitchens = usual && showKitchens ? usualKitchensText(product) : '';
  const title = simpleBalloonTitle(product) || product.name;
  const presentation = cardPresentation(product);
  const tagText = kitchens ? `Balón que usas: ${kitchens}` : 'Balón que usas';

  return (
    <article
      className={`of-card ${special ? 'of-card--special' : ''} ${usual ? 'of-card--usual' : ''}`}
      style={{ '--of-i': index }}
    >
      {usual && (
        <span className="of-card__usual" title={tagText}>
          <OrderIcon name="cylinder" size={18} className="of-card__usual-icon" />
          <span className="of-card__usual-text">
            Balón que usas{kitchens && <small>: {kitchens}</small>}
          </span>
        </span>
      )}

      <button type="button" className="of-card__media" onClick={() => onDetails(product)} aria-label={`Ver detalles de ${product.name}`}>
        <ProductImage product={product} />
      </button>

      <div className="of-card__info">
        <button type="button" className="of-card__name" onClick={() => onDetails(product)}>
          {title}
        </button>
        {presentation && <span className="of-card__presentation">{presentation}</span>}
        {product.brand && <span className="of-card__brand">Marca: <strong>{product.brand}</strong></span>}
        {/* Sin "Tu precio" se muestra lo que realmente se cobra (product.price, igual que el carrito) */}
        <span className={`of-card__price ${special ? 'of-card__price--regular' : ''}`}>
          {formatMoney(special ? product.regular_price : product.price)}
          {unit && <small> {unit}</small>}
        </span>
        {special && (
          <span className="of-card__special">
            Tu precio: <strong>{formatMoney(product.price)}</strong>
            {unit && <small> {unit}</small>}
          </span>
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
