import { useEffect, useState } from 'react';
import { BottomSheet } from '../BottomSheet';
import { ProductImage } from './ProductImage';
import { QuantityStepper } from './QuantityStepper';
import { OrderIcon } from './OrderIcons';
import { PRODUCT_TYPE_LABELS } from '../../../utils/constants';
import {
  formatMoney,
  round2,
  hasSpecialPrice,
  balloonTypeLabel,
  capacityLabel,
  priceUnitLabel,
  canChooseContainer,
  quantityStep,
  minQuantity
} from '../../../utils/orderFlow';

/**
 * Detalle del producto antes de agregarlo: imagen, marca, tipo, capacidad, precio regular,
 * precio especial del cliente (si corresponde), información breve, envase y cantidad.
 */
export const ProductDetailSheet = ({ product, cartItem, onClose, onConfirm }) => {
  const [quantity, setQuantity] = useState(1);
  const [withContainer, setWithContainer] = useState(false);

  useEffect(() => {
    if (!product) return;
    setQuantity(cartItem?.quantity || minQuantity(product));
    setWithContainer(Boolean(cartItem?.includes_container));
  }, [product, cartItem]);

  if (!product) return null;

  const special = hasSpecialPrice(product);
  const unit = priceUnitLabel(product);
  const containerOption = canChooseContainer(product);
  const unitTotal = Number(product.price) + (withContainer ? Number(product.container_price) : 0);
  const total = round2(unitTotal * quantity);
  const typeText = balloonTypeLabel(product) || PRODUCT_TYPE_LABELS[product.product_type] || null;

  const specs = [
    { label: 'Marca', value: product.brand },
    { label: 'Tipo', value: typeText },
    { label: 'Capacidad', value: capacityLabel(product) },
    { label: 'Se vende', value: unit },
    { label: 'Código', value: product.code }
  ].filter(s => s.value);

  return (
    <BottomSheet
      open={Boolean(product)}
      onClose={onClose}
      title={product.name}
      subtitle={product.brand ? `Marca: ${product.brand}` : undefined}
      labelledBy="of-detail-title"
      footer={(
        <button
          type="button"
          className="of-btn of-btn--grad of-btn--block of-btn--lg"
          onClick={() => onConfirm(product, { quantity, includes_container: withContainer })}
        >
          <OrderIcon name="cart" size={20} />
          {cartItem ? 'Actualizar carrito' : 'Agregar al carrito'}
          <span className="of-btn__amount">{formatMoney(total)}</span>
        </button>
      )}
    >
      <div className="of-detail">
        <div className={`of-detail__hero of-detail__hero--${product.product_type?.toLowerCase()}`}>
          <ProductImage product={product} />
          {product.is_usual_balloon && (
            <span className="of-card__usual of-detail__usual">
              <OrderIcon name="cylinder" size={16} className="of-card__usual-icon" />
              <span className="of-card__usual-text">Balón que usas</span>
            </span>
          )}
          {special && <span className="of-detail__ribbon">Precio especial</span>}
        </div>

        <div className="of-detail__prices">
          <div className={`of-detail__price ${special ? 'is-regular' : ''}`}>
            <span>{special || Number(product.price) === Number(product.regular_price) ? 'Precio regular' : 'Precio'}</span>
            <strong>{formatMoney(special ? product.regular_price : product.price)}{unit && <small> {unit}</small>}</strong>
          </div>
          {special && (
            <div className="of-detail__price is-special">
              <span>Tu precio especial</span>
              <strong>{formatMoney(product.price)}{unit && <small> {unit}</small>}</strong>
              <em>Ahorras {formatMoney(Number(product.regular_price) - Number(product.price))}</em>
            </div>
          )}
        </div>

        {specs.length > 0 && (
          <dl className="of-detail__specs">
            {specs.map(spec => (
              <div key={spec.label} className="of-detail__spec">
                <dt>{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {product.description && (
          <div className="of-detail__about">
            <h3>Información del producto</h3>
            <p>{product.description}</p>
          </div>
        )}

        {containerOption && (
          <div className="of-detail__block">
            <h3>¿Tienes envase para intercambiar?</h3>
            <div className="of-choice" role="radiogroup" aria-label="Envase">
              <button
                type="button"
                role="radio"
                aria-checked={!withContainer}
                className={`of-choice__opt ${!withContainer ? 'is-active' : ''}`}
                onClick={() => setWithContainer(false)}
              >
                <strong>Sí, solo recarga</strong>
                <span>Entrego mi envase vacío</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={withContainer}
                className={`of-choice__opt ${withContainer ? 'is-active' : ''}`}
                onClick={() => setWithContainer(true)}
              >
                <strong>No, con envase nuevo</strong>
                <span>+ {formatMoney(product.container_price)} por envase</span>
              </button>
            </div>
          </div>
        )}

        <div className="of-detail__qty">
          <span>Cantidad</span>
          <QuantityStepper
            value={quantity}
            onChange={setQuantity}
            min={minQuantity(product)}
            step={quantityStep(product)}
            allowsDecimals={product.unit_allows_decimals}
            size="lg"
          />
        </div>
      </div>
    </BottomSheet>
  );
};

export default ProductDetailSheet;
