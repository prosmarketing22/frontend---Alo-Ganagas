import { useMemo } from 'react';
import { UiModal, UiButton, StatusBadge } from '../../ui';
import { ProductPhoto } from './ProductCatalogArt';
import {
  getCatalogCategory,
  getStockLevel,
  getStockUnit,
  formatQty,
  isLowStock,
  toNumber,
  STOCK_LEVEL_LABELS
} from '../../../utils/productCatalog';

/**
 * "Ver lista" de la alerta de stock bajo: productos activos con stock disponible ≤ mínimo,
 * del más urgente al menos urgente. Al tocar uno se abre su detalle.
 */
export const LowStockModal = ({ open, products, onClose, onViewDetails }) => {
  const rows = useMemo(
    () => products
      .filter(isLowStock)
      .map((p) => ({ product: p, deficit: toNumber(p.minimum_stock) - toNumber(p.available_stock) }))
      .sort((a, b) => b.deficit - a.deficit || String(a.product.name).localeCompare(String(b.product.name), 'es')),
    [products]
  );

  return (
    <UiModal
      open={open}
      onClose={onClose}
      title="Productos con stock bajo el mínimo"
      subtitle={`${rows.length} producto(s) activos por reponer`}
      icon="alert"
      size="md"
      footer={<UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>}
    >
      {rows.length === 0 ? (
        <p className="pcat-detail__muted">No hay productos con stock bajo el mínimo.</p>
      ) : (
        <ul className="pcat-low">
          {rows.map(({ product, deficit }) => {
            const level = getStockLevel(product);
            const unit = getStockUnit(product);
            const category = getCatalogCategory(product.product_type);
            return (
              <li key={product.id}>
                <button type="button" className="pcat-low__row" onClick={() => onViewDetails(product)}>
                  <ProductPhoto product={product} className="pcat-low__thumb" />
                  <span className="pcat-low__main">
                    <span className="pcat-low__name">{product.name}</span>
                    <span className="pcat-low__meta">
                      <span className={`pcat-badge pcat-badge--${category.tone} pcat-badge--sm`}>{category.badge}</span>
                      Cód. {product.code}
                    </span>
                  </span>
                  <span className="pcat-low__nums">
                    <span className={`pcat-low__stock pcat-low__stock--${level}`}>
                      {formatQty(product.available_stock)}{unit ? ` ${unit}` : ''}
                    </span>
                    <span className="pcat-low__min">Mín. {formatQty(product.minimum_stock)}</span>
                    {deficit > 0 && <span className="pcat-low__deficit">Faltan {formatQty(deficit)}</span>}
                    <StatusBadge tone={level === 'out' ? 'red' : 'amber'} size="sm">{STOCK_LEVEL_LABELS[level]}</StatusBadge>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </UiModal>
  );
};

export default LowStockModal;
