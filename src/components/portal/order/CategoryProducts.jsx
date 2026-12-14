import { useEffect, useMemo, useState } from 'react';
import { OrderIcon } from './OrderIcons';
import { ProductCard } from './ProductCard';
import { sortProducts, uniqueBrands, usualFirst, isUsualBalloon, countUsualKitchens } from '../../../utils/orderFlow';

const brandKeyOf = (product) => String(product.brand_id ?? product.brand ?? 'sin-marca');

/**
 * Productos de una categoría con pestañas por marca (PROGAS | SOLGAS…).
 * Las marcas salen de los productos reales; si hay una sola no se muestran pestañas.
 * Abre en la marca del balón que usa el cliente y lo muestra primero (sin ocultar los demás).
 */
export const CategoryProducts = ({ category, nextCategory, onOpenCategory, cartById, cardHandlers, categories }) => {
  const brands = useMemo(() => uniqueBrands(category.products), [category.products]);
  const usualBrandKey = useMemo(() => {
    const usual = sortProducts(category.products.filter(isUsualBalloon))[0];
    return usual ? brandKeyOf(usual) : null;
  }, [category.products]);
  const [brandKey, setBrandKey] = useState(usualBrandKey || brands[0]?.key || null);

  useEffect(() => {
    if (!brands.some(b => b.key === brandKey)) setBrandKey(usualBrandKey || brands[0]?.key || null);
  }, [brands, brandKey, usualBrandKey]);

  const showKitchens = useMemo(() => countUsualKitchens(category.products) > 1, [category.products]);

  const visible = useMemo(() => {
    const list = brands.length > 1
      ? category.products.filter(p => brandKeyOf(p) === brandKey)
      : category.products;
    return usualFirst(sortProducts(list));
  }, [category.products, brands, brandKey]);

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

      {brands.length > 1 && (
        <div className="of-brands" role="tablist" aria-label="Marcas">
          {brands.map(brand => (
            <button
              key={brand.key}
              type="button"
              role="tab"
              aria-selected={brand.key === brandKey}
              className={`of-brands__tab ${brand.key === brandKey ? 'is-active' : ''}`}
              onClick={() => setBrandKey(brand.key)}
            >
              {brand.name}
            </button>
          ))}
        </div>
      )}

      <div className="of-cards" key={brandKey}>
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
