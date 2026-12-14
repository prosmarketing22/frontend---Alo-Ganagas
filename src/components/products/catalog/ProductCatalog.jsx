import { useEffect, useMemo, useRef, useState } from 'react';
import { UiIcon, UiSegmented, UiSwitch, SelectField } from '../../ui';
import { ProductTable } from '../ProductTable';
import { ProductCatalogCard } from './ProductCatalogCard';
import { CategoryIcon } from './ProductCatalogArt';
import { formatTime12 } from '../../../utils/formatters';
import {
  CATALOG_CATEGORIES,
  SORT_OPTIONS,
  STATUS_FILTER_OPTIONS,
  STOCK_FILTER_OPTIONS,
  applyCatalogFilters,
  sortProducts,
  uniqueOptions
} from '../../../utils/productCatalog';
import '../../../styles/components/productCatalog.css';

const PAGE_SIZE = 24;
const LAYOUT_STORAGE_KEY = 'product-catalog-layout';

const readLayout = () => {
  try {
    return localStorage.getItem(LAYOUT_STORAGE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
};

/**
 * Catálogo visual de productos: pestañas por categoría con contadores, búsqueda por
 * código o nombre, filtros, orden y vista en tarjetas (fotos) o en lista.
 * La misma información para Gerencia y Base / Recepción; solo Gerencia ve acciones de edición.
 */
export const ProductCatalog = ({
  products,
  loading,
  error,
  lastUpdated,
  onRefresh,
  canManage,
  defaultStatus = 'active',
  favorites,
  onToggleFavorite,
  onViewDetails,
  onEdit,
  onDelete,
  onViewStock
}) => {
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(defaultStatus);
  const [stock, setStock] = useState('');
  const [brandId, setBrandId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sort, setSort] = useState('name_asc');
  const [layout, setLayout] = useState(readLayout);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersRef = useRef(null);

  const brandOptions = useMemo(() => uniqueOptions(products, 'brand_id', 'brand_name'), [products]);
  const warehouseOptions = useMemo(() => uniqueOptions(products, 'warehouse_id', 'warehouse_name'), [products]);

  // Todo menos la categoría: así cada pestaña muestra cuántos productos tiene con los filtros actuales
  const filtered = useMemo(
    () => applyCatalogFilters(products, { search, status, stock, brandId, warehouseId, onlyFavorites }, favorites),
    [products, search, status, stock, brandId, warehouseId, onlyFavorites, favorites]
  );

  const counts = useMemo(() => {
    const map = { '': filtered.length };
    CATALOG_CATEGORIES.forEach((c) => { map[c.value] = 0; });
    filtered.forEach((p) => { map[p.product_type] = (map[p.product_type] || 0) + 1; });
    return map;
  }, [filtered]);

  const results = useMemo(
    () => sortProducts(category ? filtered.filter((p) => p.product_type === category) : filtered, sort),
    [filtered, category, sort]
  );

  const visible = results.slice(0, visibleCount);

  // Al cambiar la búsqueda o los filtros se vuelve al inicio de la lista
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [category, search, status, stock, brandId, warehouseId, onlyFavorites, sort]);

  // El panel Filtrar se cierra al hacer clic fuera o con Escape
  useEffect(() => {
    if (!filtersOpen) return undefined;
    const onPointer = (event) => {
      if (!filtersRef.current?.contains(event.target)) setFiltersOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [filtersOpen]);

  const activeFilterCount =
    (status !== defaultStatus ? 1 : 0) + (stock ? 1 : 0) + (brandId ? 1 : 0) + (warehouseId ? 1 : 0) + (onlyFavorites ? 1 : 0);

  const clearFilters = () => {
    setStatus(defaultStatus);
    setStock('');
    setBrandId('');
    setWarehouseId('');
    setOnlyFavorites(false);
  };

  const changeLayout = (value) => {
    setLayout(value);
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, value);
    } catch {
      /* sin almacenamiento: la vista elegida dura mientras la página esté abierta */
    }
  };

  const tabs = [{ value: '', label: 'Todos' }, ...CATALOG_CATEGORIES];
  const hasActiveCriteria = Boolean(search) || activeFilterCount > 0 || Boolean(category);

  return (
    <section className="pcat" aria-label="Catálogo de productos">
      <div className="pcat-tabs" role="tablist" aria-label="Categorías de productos">
        {tabs.map((tab) => {
          const active = category === tab.value;
          return (
            <button
              key={tab.value || 'ALL'}
              type="button"
              role="tab"
              aria-selected={active}
              className={`pcat-tab ${tab.value ? `pcat-tab--${tab.tone}` : 'pcat-tab--all'} ${active ? 'is-active' : ''}`}
              onClick={() => setCategory(tab.value)}
            >
              <span className="pcat-tab__icon"><CategoryIcon category={tab.value || 'ALL'} /></span>
              <span className="pcat-tab__text">
                <span className="pcat-tab__label">{tab.label}</span>
                <span className="pcat-tab__count">({counts[tab.value] || 0})</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="pcat-toolbar">
        <label className="pcat-search">
          <UiIcon name="search" size={19} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto por código o nombre..."
            aria-label="Buscar producto por código o nombre"
          />
          {search && (
            <button type="button" className="pcat-search__clear" onClick={() => setSearch('')} aria-label="Limpiar búsqueda">
              <UiIcon name="close" size={15} strokeWidth={2.4} />
            </button>
          )}
        </label>

        <div className="pcat-filters" ref={filtersRef}>
          <button
            type="button"
            className={`pcat-filters__toggle ${filtersOpen ? 'is-open' : ''}`}
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-haspopup="dialog"
          >
            <UiIcon name="filter" size={18} />
            Filtrar
            {activeFilterCount > 0 && <span className="pcat-filters__count">{activeFilterCount}</span>}
            <UiIcon name="chevronDown" size={16} strokeWidth={2.4} />
          </button>

          {filtersOpen && (
            <div className="pcat-filters__panel" role="dialog" aria-label="Filtros del catálogo">
              <div className="pcat-filters__field">
                <span className="pcat-filters__label">Estado</span>
                <UiSegmented value={status} onChange={setStatus} options={STATUS_FILTER_OPTIONS} size="sm" block ariaLabel="Estado" />
              </div>
              <div className="pcat-filters__field">
                <span className="pcat-filters__label">Stock</span>
                <UiSegmented value={stock} onChange={setStock} options={STOCK_FILTER_OPTIONS} size="sm" block ariaLabel="Stock" />
              </div>
              <div className="pcat-filters__field">
                <label className="pcat-filters__label" htmlFor="pcat-brand">Marca</label>
                <SelectField id="pcat-brand" value={brandId} onChange={setBrandId} options={brandOptions} placeholder="Todas las marcas" />
              </div>
              <div className="pcat-filters__field">
                <label className="pcat-filters__label" htmlFor="pcat-warehouse">Almacén principal</label>
                <SelectField id="pcat-warehouse" value={warehouseId} onChange={setWarehouseId} options={warehouseOptions} placeholder="Todos los almacenes" />
              </div>
              <UiSwitch checked={onlyFavorites} onChange={setOnlyFavorites} label="Solo mis favoritos" size="sm" />
              <div className="pcat-filters__foot">
                <button type="button" className="pcat-link" onClick={clearFilters} disabled={activeFilterCount === 0}>
                  Limpiar filtros
                </button>
                <button type="button" className="pcat-filters__done" onClick={() => setFiltersOpen(false)}>
                  Listo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="pcat-resultbar">
        <div className="pcat-resultbar__info">
          <p className="pcat-resultbar__count">
            <strong>{results.length}</strong> {results.length === 1 ? 'producto encontrado' : 'productos encontrados'}
          </p>
          {lastUpdated && (
            <button type="button" className="pcat-updated" onClick={() => onRefresh()} title="Actualizar ahora">
              <UiIcon name="refresh" size={13} strokeWidth={2.4} />
              Actualizado {formatTime12(lastUpdated)}
            </button>
          )}
        </div>
        <div className="pcat-resultbar__actions">
          <label className="pcat-sort">
            <UiIcon name="arrowUpDown" size={17} />
            <span className="pcat-sort__prefix">Ordenar:</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar productos">
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <UiIcon name="chevronDown" size={15} strokeWidth={2.4} />
          </label>
          <UiSegmented
            value={layout}
            onChange={changeLayout}
            size="sm"
            ariaLabel="Vista del catálogo"
            className="pcat-layout"
            options={[
              { value: 'grid', label: 'Tarjetas', icon: 'layers' },
              { value: 'list', label: 'Lista', icon: 'list' }
            ]}
          />
        </div>
      </div>

      {error && (
        <div className="pcat-message pcat-message--error" role="alert">
          <UiIcon name="alert" size={18} />
          <span>{error}</span>
          <button type="button" className="pcat-link" onClick={() => onRefresh()}>Reintentar</button>
        </div>
      )}

      {loading && products.length === 0 ? (
        <div className="pcat-grid" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="pcat-card pcat-card--skeleton" aria-hidden="true">
              <div className="pcat-skel pcat-skel--media" />
              <div className="pcat-skel pcat-skel--line" />
              <div className="pcat-skel pcat-skel--line pcat-skel--short" />
              <div className="pcat-skel pcat-skel--btn" />
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="pcat-empty">
          <UiIcon name="box" size={40} />
          <p className="pcat-empty__title">No se encontraron productos</p>
          {hasActiveCriteria && (
            <p className="pcat-empty__text">
              Prueba con otra búsqueda o{' '}
              <button
                type="button"
                className="pcat-link"
                onClick={() => { setSearch(''); setCategory(''); clearFilters(); }}
              >
                quita los filtros
              </button>
              .
            </p>
          )}
        </div>
      ) : layout === 'grid' ? (
        <div className="pcat-grid">
          {visible.map((product) => (
            <ProductCatalogCard
              key={product.id}
              product={product}
              canManage={canManage}
              isFavorite={favorites.has(product.id)}
              onToggleFavorite={onToggleFavorite}
              onViewDetails={onViewDetails}
              onEdit={onEdit}
            />
          ))}
        </div>
      ) : (
        <ProductTable
          data={visible}
          loading={false}
          readOnly={!canManage}
          onEdit={onEdit}
          onDelete={onDelete}
          onViewStock={onViewStock}
        />
      )}

      {results.length > visibleCount && (
        <div className="pcat-more">
          <button type="button" className="pcat-more__btn" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
            Mostrar más productos
            <span className="pcat-more__left">({results.length - visibleCount} restantes)</span>
          </button>
        </div>
      )}
    </section>
  );
};

export default ProductCatalog;
