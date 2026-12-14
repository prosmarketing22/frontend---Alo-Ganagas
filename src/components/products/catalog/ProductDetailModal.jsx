import { useEffect, useState } from 'react';
import { UiModal, UiButton, UiIcon, StatusBadge } from '../../ui';
import { FilePreviewModal } from '../../common/FilePreviewModal';
import { productWarehouseStockService } from '../../../services/productWarehouseStockService';
import { getProductImageUrl } from '../../../config/api.config';
import { ProductPhoto } from './ProductCatalogArt';
import {
  getCatalogCategory,
  getStockLevel,
  getStockUnit,
  isContainerType,
  formatQty,
  formatStock,
  formatPrice,
  formatModified,
  toNumber,
  BALLOON_TYPE_LABELS,
  STOCK_LEVEL_LABELS
} from '../../../utils/productCatalog';

const STOCK_TONES = { ok: 'green', low: 'amber', out: 'red' };

const Field = ({ label, children, wide = false }) => (
  <div className={`pcat-detail__field ${wide ? 'pcat-detail__field--wide' : ''}`}>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);

/**
 * Detalle de un producto del catálogo.
 * Gerencia: Editar, Activar/Desactivar y Eliminar. Base / Recepción: solo lectura.
 * El costo de compra solo lo ve Gerencia.
 */
export const ProductDetailModal = ({ product, canManage, onClose, onEdit, onToggleStatus, onDelete, busy = false }) => {
  const [warehouseStock, setWarehouseStock] = useState([]);
  const [stockLoading, setStockLoading] = useState(true);
  const [stockError, setStockError] = useState(null);
  const [zoom, setZoom] = useState(false);

  const productId = product?.id;
  const stockVersion = `${product?.available_stock}|${product?.date_time_modification}`;

  // Stock por almacén: se vuelve a consultar cuando el catálogo trae un stock distinto
  useEffect(() => {
    if (!productId) return undefined;
    let cancelled = false;
    setStockLoading(true);
    productWarehouseStockService.getByProduct(productId)
      .then((response) => {
        if (cancelled) return;
        setWarehouseStock(response.data || []);
        setStockError(null);
      })
      .catch(() => {
        if (!cancelled) setStockError('No se pudo cargar el stock por almacén');
      })
      .finally(() => {
        if (!cancelled) setStockLoading(false);
      });
    return () => { cancelled = true; };
  }, [productId, stockVersion]);

  if (!product) return null;

  const category = getCatalogCategory(product.product_type);
  const level = getStockLevel(product);
  const active = product.status === 'active';
  const container = isContainerType(product.product_type);
  const capacityText = toNumber(product.capacity)
    ? `${formatQty(product.capacity)} ${product.product_type === 'BALON_GAS' ? 'kg' : 'litros'}`
    : '—';
  const unit = getStockUnit(product);
  const photoUrl = getProductImageUrl(product.image_path);
  const warehouseTotal = warehouseStock.reduce((sum, ws) => sum + toNumber(ws.available_stock), 0);

  const footer = canManage ? (
    <div className="pcat-detail__foot">
      <UiButton variant="ghost" icon="trash" className="pcat-detail__danger" onClick={() => onDelete(product)} disabled={busy}>
        Eliminar
      </UiButton>
      <div className="pcat-detail__foot-main">
        <UiButton variant="outline" icon={active ? 'ban' : 'checkCircle'} onClick={() => onToggleStatus(product)} loading={busy}>
          {active ? 'Desactivar' : 'Activar'}
        </UiButton>
        <UiButton icon="edit" onClick={() => onEdit(product)} disabled={busy}>
          Editar producto
        </UiButton>
      </div>
    </div>
  ) : (
    <div className="pcat-detail__foot">
      <span className="pcat-detail__readonly">
        <UiIcon name="lock" size={15} />
        Solo lectura: los cambios del catálogo los realiza Gerencia.
      </span>
      <UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>
    </div>
  );

  return (
    <>
      <UiModal
        open
        onClose={onClose}
        busy={busy}
        title={product.name}
        subtitle={`Código ${product.code}`}
        icon="box"
        size="lg"
        footer={footer}
        className="pcat-detail-modal"
      >
        <div className="pcat-detail">
          <div className="pcat-detail__media">
            <button
              type="button"
              className="pcat-detail__photo"
              onClick={() => photoUrl && setZoom(true)}
              disabled={!photoUrl}
              aria-label={photoUrl ? 'Ver la foto en pantalla completa' : 'Producto sin foto'}
            >
              <ProductPhoto product={product} />
              {photoUrl ? (
                <span className="pcat-detail__zoom"><UiIcon name="search" size={14} /> Ampliar foto</span>
              ) : (
                <span className="pcat-detail__nophoto">Sin foto cargada</span>
              )}
            </button>
            <div className="pcat-detail__badges">
              <span className={`pcat-badge pcat-badge--${category.tone}`}>{category.label}</span>
              <StatusBadge tone={active ? 'green' : 'gray'} size="sm">{active ? 'Activo' : 'Inactivo'}</StatusBadge>
            </div>
          </div>

          <div className="pcat-detail__info">
            <div className="pcat-detail__highlights">
              <div className="pcat-detail__highlight">
                <span>Precio de venta</span>
                <strong className="pcat-detail__price">{formatPrice(product.sale_price)}</strong>
              </div>
              <div className="pcat-detail__highlight">
                <span>Stock disponible{container ? ' (llenos)' : ''}</span>
                <strong className={`pcat-detail__stock pcat-detail__stock--${level}`}>{formatStock(product)}</strong>
                <StatusBadge tone={STOCK_TONES[level]} size="sm">{STOCK_LEVEL_LABELS[level]}</StatusBadge>
              </div>
            </div>

            <dl className="pcat-detail__grid">
              <Field label="Categoría">{category.label}</Field>
              <Field label="Marca">{product.brand_name || '—'}</Field>
              {product.product_type === 'BALON_GAS' && (
                <Field label="Tipo de balón">{BALLOON_TYPE_LABELS[product.balloon_type] || '—'}</Field>
              )}
              {container ? (
                <Field label="Capacidad">{capacityText}</Field>
              ) : (
                <Field label="Unidad de medida">
                  {product.unit_name ? `${product.unit_name}${unit ? ` (${unit})` : ''}` : '—'}
                </Field>
              )}
              {container && <Field label="Precio del envase">{formatPrice(product.container_price)}</Field>}
              {canManage && <Field label="Costo (solo Gerencia)">{formatPrice(product.cost)}</Field>}
              <Field label="Stock mínimo">{formatQty(product.minimum_stock)}{unit ? ` ${unit}` : ''}</Field>
              <Field label="Almacén principal">{product.warehouse_name || '—'}</Field>
              <Field label="Puntos para el cliente">{formatQty(product.puntos_cliente)}</Field>
              <Field label="Canjeable con puntos">{product.is_exchangeable ? 'Sí' : 'No'}</Field>
              <Field label="Última actualización" wide>{formatModified(product)}</Field>
            </dl>

            {product.description && (
              <div className="pcat-detail__desc">
                <h4>Descripción</h4>
                <p>{product.description}</p>
              </div>
            )}
          </div>
        </div>

        <section className="pcat-detail__section">
          <h4 className="pcat-detail__section-title">
            <UiIcon name="warehouse" size={17} />
            Stock por almacén
          </h4>
          {stockLoading && warehouseStock.length === 0 ? (
            <p className="pcat-detail__muted">Cargando stock por almacén...</p>
          ) : stockError ? (
            <p className="pcat-detail__muted pcat-detail__muted--error">{stockError}</p>
          ) : warehouseStock.length === 0 ? (
            <p className="pcat-detail__muted">Este producto aún no tiene stock registrado en ningún almacén.</p>
          ) : (
            <div className="pcat-detail__table-wrap">
              <table className="pcat-detail__table">
                <thead>
                  <tr>
                    <th>Almacén</th>
                    <th className="is-num">{container ? 'Llenos' : 'Stock'}</th>
                    <th className="is-num">Mínimo</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {warehouseStock.map((ws) => {
                    const low = toNumber(ws.available_stock) <= toNumber(ws.minimum_stock);
                    return (
                      <tr key={ws.warehouse_id}>
                        <td>
                          {ws.warehouse_name}
                          {ws.is_main && <span className="pcat-detail__main">Principal</span>}
                        </td>
                        <td className="is-num"><strong>{formatQty(ws.available_stock)}</strong></td>
                        <td className="is-num">{formatQty(ws.minimum_stock)}</td>
                        <td>
                          <StatusBadge tone={low ? 'amber' : 'green'} size="sm">{low ? 'Stock bajo' : 'Normal'}</StatusBadge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td className="is-num">{formatQty(warehouseTotal)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </UiModal>

      {zoom && photoUrl && (
        <FilePreviewModal
          isOpen
          onClose={() => setZoom(false)}
          fileUrl={photoUrl}
          fileName={product.image_path.split('/').pop()}
          title={product.name}
          description={`${category.label} · Código ${product.code}`}
        />
      )}
    </>
  );
};

export default ProductDetailModal;
