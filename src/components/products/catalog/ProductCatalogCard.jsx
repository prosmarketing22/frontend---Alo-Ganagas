import { UiIcon } from '../../ui';
import { ProductPhoto, StarIcon } from './ProductCatalogArt';
import {
  getCatalogCategory,
  getPresentation,
  getStockLevel,
  formatStock,
  formatPrice,
  STOCK_LEVEL_LABELS
} from '../../../utils/productCatalog';

/**
 * Tarjeta del catálogo visual: foto, categoría, nombre, presentación, stock y precio.
 * Gerencia ve además el botón Editar; Base / Recepción solo consulta (Ver detalles).
 */
export const ProductCatalogCard = ({ product, isFavorite, onToggleFavorite, onViewDetails, onEdit, canManage }) => {
  const category = getCatalogCategory(product.product_type);
  const presentation = getPresentation(product);
  const level = getStockLevel(product);
  const inactive = product.status !== 'active';
  const meta = [presentation, product.brand_name].filter(Boolean).join(' · ');

  return (
    <article className={`pcat-card ${inactive ? 'pcat-card--inactive' : ''}`}>
      <div className="pcat-card__media">
        <span className={`pcat-badge pcat-badge--${category.tone}`}>{category.badge}</span>
        <button
          type="button"
          className={`pcat-card__fav ${isFavorite ? 'is-active' : ''}`}
          onClick={() => onToggleFavorite(product.id)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Quitar ${product.name} de favoritos` : `Marcar ${product.name} como favorito`}
          title={isFavorite ? 'Quitar de favoritos' : 'Marcar como favorito (solo en tu usuario)'}
        >
          <StarIcon filled={isFavorite} />
        </button>
        <button
          type="button"
          className="pcat-card__photo"
          onClick={() => onViewDetails(product)}
          aria-label={`Ver detalles de ${product.name}`}
        >
          <ProductPhoto product={product} />
        </button>
        {inactive && <span className="pcat-card__inactive">Inactivo</span>}
      </div>

      <div className="pcat-card__body">
        <h3 className="pcat-card__name" title={product.name}>{product.name}</h3>
        {meta && <p className="pcat-card__meta" title={meta}>{meta}</p>}
        <p className="pcat-card__code">Cód. {product.code}</p>
        <span className={`pcat-stock pcat-stock--${level}`} title={STOCK_LEVEL_LABELS[level]}>
          Stock: {formatStock(product)}
        </span>
        <p className="pcat-card__price">{formatPrice(product.sale_price)}</p>
      </div>

      <div className="pcat-card__actions">
        <button type="button" className="pcat-card__btn" onClick={() => onViewDetails(product)}>
          <UiIcon name="eye" size={16} />
          Ver detalles
        </button>
        {canManage && (
          <button
            type="button"
            className="pcat-card__btn pcat-card__btn--icon"
            onClick={() => onEdit(product)}
            aria-label={`Editar ${product.name}`}
            title="Editar producto"
          >
            <UiIcon name="edit" size={16} />
          </button>
        )}
      </div>
    </article>
  );
};

export default ProductCatalogCard;
