import { useMemo, useState } from 'react';
import { BottomSheet } from '../../portal/BottomSheet';
import { ProductImage } from '../../portal/order/ProductImage';
import { MtIcon } from './MtIcon';
import { formatMoney } from '../../../utils/maintenanceLabels';

const normalize = (text) => (text || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Selector de repuestos: accesorios activos del catálogo de productos con su PRECIO DE VENTA
 * (lo que se cobra al cliente, nunca el costo de compra) y el stock del almacén de repuestos
 * configurado por Gerencia.
 */
export const PartsPickerSheet = ({ open, onClose, catalog = [], selectedIds = [], warehouseName, onPick }) => {
  const [search, setSearch] = useState('');

  const items = useMemo(() => {
    const term = normalize(search.trim());
    if (!term) return catalog;
    return catalog.filter((p) => normalize(`${p.name} ${p.code} ${p.brand || ''} ${p.description || ''}`).includes(term));
  }, [catalog, search]);

  const close = () => {
    setSearch('');
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="Agregar repuesto"
      subtitle={warehouseName ? `Accesorios del catálogo · Stock en ${warehouseName}` : 'Accesorios del catálogo'}
      labelledBy="mt-parts-sheet-title"
    >
      <div className="mt-picker">
        <label className="mt-picker__search">
          <MtIcon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar manguera, regulador, válvula…"
            aria-label="Buscar repuesto"
          />
        </label>

        {catalog.length === 0 ? (
          <p className="mt-picker__empty">No hay accesorios activos en el catálogo de productos.</p>
        ) : items.length === 0 ? (
          <p className="mt-picker__empty">Ningún accesorio coincide con “{search}”.</p>
        ) : (
          <ul className="mt-picker__list">
            {items.map((product) => {
              const selected = selectedIds.includes(product.id);
              const outOfStock = product.stock <= 0;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    className={`mt-picker__item ${selected ? 'mt-picker__item--selected' : ''}`}
                    onClick={() => { onPick(product); close(); }}
                    disabled={outOfStock && !selected}
                  >
                    <span className="mt-thumb mt-thumb--sm">
                      <ProductImage product={product} type="ACCESORIO" />
                    </span>
                    <span className="mt-picker__info">
                      <span className="mt-picker__name">{product.name}</span>
                      <span className="mt-picker__meta">
                        {[product.brand, product.unit_name].filter(Boolean).join(' · ')}
                      </span>
                      <span className={`mt-picker__stock ${outOfStock ? 'mt-picker__stock--out' : ''}`}>
                        {outOfStock ? 'Sin stock' : `Stock: ${Number(product.stock)} ${product.unit_abbreviation || ''}`}
                      </span>
                    </span>
                    <span className="mt-picker__price">
                      {formatMoney(product.unit_price)}
                      {selected && <span className="mt-picker__added"><MtIcon name="check" size={12} /> Agregado</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </BottomSheet>
  );
};

export default PartsPickerSheet;
