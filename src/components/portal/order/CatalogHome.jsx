import { useMemo } from 'react';
import { OrderIcon } from './OrderIcons';
import { ProductImage } from './ProductImage';
import { ProductCard } from './ProductCard';
import { matchesSearch, countUsualKitchens } from '../../../utils/orderFlow';

/**
 * Inicio de "Hacer Pedido": buscador + categorías (en el orden configurado por el GERENTE).
 * Al escribir, muestra los productos que coinciden en todas las categorías.
 */
export const CatalogHome = ({
  categories,
  products,
  search,
  onSearch,
  onOpenCategory,
  cartById,
  cardHandlers,
  notice = null
}) => {
  const results = useMemo(
    () => (search.trim() ? products.filter(p => matchesSearch(p, search)) : []),
    [products, search]
  );
  const showKitchens = useMemo(() => countUsualKitchens(products) > 1, [products]);

  return (
    <div className="of-catalog">
      <label className="of-search">
        <OrderIcon name="search" size={21} />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="¿Qué deseas pedir?"
          aria-label="Buscar productos"
          enterKeyHint="search"
        />
        {search && (
          <button type="button" className="of-search__clear" onClick={() => onSearch('')} aria-label="Limpiar búsqueda">
            <OrderIcon name="close" size={16} strokeWidth={2.4} />
          </button>
        )}
      </label>

      {notice}

      {search.trim() ? (
        <section className="of-results" aria-live="polite">
          <p className="of-results__count">
            {results.length === 0
              ? `No encontramos productos para "${search.trim()}".`
              : `${results.length} producto${results.length === 1 ? '' : 's'} para "${search.trim()}"`}
          </p>
          <div className="of-cards">
            {results.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                cartItem={cartById.get(product.id)}
                index={index}
                showKitchens={showKitchens}
                {...cardHandlers}
              />
            ))}
          </div>
        </section>
      ) : (
        <>
          <div className="of-cats">
            {categories.map((category, index) => (
              <button
                key={category.type}
                type="button"
                className={`of-cat of-cat--${category.type.toLowerCase()}`}
                style={{ '--of-i': index }}
                onClick={() => onOpenCategory(category.type)}
              >
                <ProductImage imagePath={category.image} type={category.type} alt={category.title} className="of-cat__art" />
                <span className="of-cat__text">
                  <strong className="of-cat__title">{category.title}</strong>
                  <span className="of-cat__subtitle">{category.subtitle}</span>
                  <small className="of-cat__count">
                    {category.products.length} producto{category.products.length === 1 ? '' : 's'}
                  </small>
                </span>
                <OrderIcon name="chevronRight" size={26} strokeWidth={2.6} className="of-cat__chevron" />
              </button>
            ))}
            {categories.length === 0 && (
              <div className="of-empty">
                <OrderIcon name="box" size={40} strokeWidth={1.6} />
                <p>No hay productos disponibles en este momento.</p>
              </div>
            )}
          </div>

          <div className="of-promo" aria-hidden="true">
            <span>Todo lo que necesitas<br />en un solo pedido</span>
            <OrderIcon name="truckOutline" size={52} strokeWidth={1.7} />
          </div>
        </>
      )}
    </div>
  );
};

export default CatalogHome;
