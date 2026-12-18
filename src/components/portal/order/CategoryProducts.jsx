import { useMemo, useState } from 'react';
import { OrderIcon } from './OrderIcons';
import { ProductCard } from './ProductCard';
import { sortProducts, usualFirst, countUsualKitchens, matchesSearch, searchExamples } from '../../../utils/orderFlow';

/**
 * Productos de una categoría en UNA sola lista con todas las marcas juntas (sin pestañas por
 * marca), para buscar y comparar sin cambiar de opción. Arriba, un buscador por nombre, marca
 * o tipo dentro de la categoría. El balón que usa el cliente va primero (sin ocultar los demás).
 * Sirve igual para cualquier categoría: gas, agua, accesorios, limpieza y las que se agreguen.
 */
export const CategoryProducts = ({ category, nextCategory, onOpenCategory, cartById, cardHandlers, categories }) => {
  const [search, setSearch] = useState('');
  const term = search.trim();

  const showKitchens = useMemo(() => countUsualKitchens(category.products) > 1, [category.products]);
  const sorted = useMemo(() => usualFirst(sortProducts(category.products)), [category.products]);
  const visible = useMemo(() => (term ? sorted.filter(p => matchesSearch(p, term)) : sorted), [sorted, term]);

  // Ejemplos tomados de los primeros productos de la lista (el balón que usa el cliente primero)
  const placeholder = useMemo(() => {
    const examples = searchExamples(sorted);
    return examples.length ? `Buscar producto (ej. ${examples.join(', ')}…)` : 'Buscar por nombre, marca o tipo';
  }, [sorted]);

  return (
    <div className="of-category">
      {/* Escritorio: cambiar de categoría sin volver al inicio */}
      {categories.length > 1 && (
        <nav className="of-cat-chips" aria-label="Categorías">
          {categories.map(c => (
            <button
              key={c.type}
              type="button"
              className={`of-cat-chip ${c.type === category.type ? 'is-active' : ''}`}
              onClick={() => onOpenCategory(c.type, { replace: true })}
            >
              {c.title}
            </button>
          ))}
        </nav>
      )}

      <label className="of-search of-search--compact">
        <OrderIcon name="search" size={20} />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={`Buscar en ${category.title}`}
          enterKeyHint="search"
        />
        {search && (
          <button type="button" className="of-search__clear" onClick={() => setSearch('')} aria-label="Limpiar búsqueda">
            <OrderIcon name="close" size={16} strokeWidth={2.4} />
          </button>
        )}
      </label>

      {term && (
        <p className="of-results__count of-results__count--inline" aria-live="polite">
          {visible.length === 0
            ? `No encontramos productos para "${term}" en ${category.title}.`
            : `${visible.length} producto${visible.length === 1 ? '' : 's'} para "${term}"`}
        </p>
      )}

      {visible.length > 0 ? (
        <div className="of-cards">
          {visible.map((product, index) => (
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
      ) : term && (
        <div className="of-empty of-empty--search">
          <OrderIcon name="search" size={34} strokeWidth={1.8} />
          <p>Prueba con otra palabra: la marca, el tipo o la capacidad.</p>
          <button type="button" className="of-btn of-btn--outline" onClick={() => setSearch('')}>Ver todos los productos</button>
        </div>
      )}

      {nextCategory && (
        <button type="button" className="of-next-cat" onClick={() => onOpenCategory(nextCategory.type, { replace: true })}>
          <span>
            <small>Sigue comprando</small>
            <strong>{nextCategory.title}</strong>
          </span>
          <OrderIcon name="chevronRight" size={22} strokeWidth={2.6} />
        </button>
      )}
    </div>
  );
};

export default CategoryProducts;
