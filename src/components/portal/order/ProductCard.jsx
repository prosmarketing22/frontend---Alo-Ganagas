import { ProductImage } from './ProductImage';
import { QuantityStepper } from './QuantityStepper';
import { OrderIcon } from './OrderIcons';
import {
  formatMoney,
  hasSpecialPrice,
  presentationLabel,
  priceUnitLabel,
  capacityLabel,
  simpleBalloonTitle,
  isUsualBalloon,
  usualKitchensText,
  quantityStep,
  minQuantity
} from '../../../utils/orderFlow';

/**
 * Tarjeta de producto: etiqueta «BALÓN QUE USAS» (si Gerencia lo configuró para alguna cocina
 * del cliente), imagen, nombre, presentación, precio regular en azul y "Tu precio" en una franja
 * verde si el cliente tiene precio especial, "Ver detalles" y "Agregar" (o el selector si ya está
 * en el carrito). Los balones muestran la descripción simplificada: "PROGAS NORMAL" / "10 KG".
 *
 * @param {boolean} showKitchens - el cliente tiene varias cocinas: la etiqueta dice cuál usa este balón
 */
export const ProductCard = ({ product, cartItem, onAdd, onChangeQty, onRemove, onDetails, index = 0, showKitchens = false }) => {
  const special = hasSpecialPrice(product);
  const unit = priceUnitLabel(product);
  const usual = isUsualBalloon(product);
  const kitchens = usual && showKitchens ? usualKitchensText(product) : '';
  const simpleTitle = simpleBalloonTitle(product);
  const title = simpleTitle || product.name;
  const presentation = simpleTitle ? capacityLabel(product) : presentationLabel(product);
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
        {!simpleTitle && product.brand && <span className="of-card__brand">Marca: <strong>{product.brand}</strong></span>}
        <span className={`of-card__price ${special ? 'of-card__price--regular' : ''}`}>
          {formatMoney(product.regular_price ?? product.price)}
          {unit && <small> {unit}</small>}
        </span>
        {special && (
          <span className="of-card__special">
            <OrderIcon name="checkCircle" size={20} className="of-card__special-icon" />
            <span>Tu precio: <strong>{formatMoney(product.price)}</strong></span>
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
