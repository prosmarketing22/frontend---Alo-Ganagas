import { useId, useState } from 'react';
import { getProductImageUrl } from '../../../config/api.config';
import { ProductArt } from '../../portal/order/ProductImage';

/* Ilustraciones del catálogo de productos: íconos de las pestañas de categoría y
   respaldo cuando un producto aún no tiene foto (la foto real siempre tiene prioridad). */

const GasIcon = () => {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" x2="1">
          <stop offset="0" stopColor="#6b7280" />
          <stop offset="0.45" stopColor="#d1d5db" />
          <stop offset="1" stopColor="#6b7280" />
        </linearGradient>
      </defs>
      <rect x="20.5" y="2" width="7" height="4" rx="1.2" fill="#dc2626" />
      <rect x="17" y="5.5" width="14" height="7" rx="2" fill="#374151" />
      <path d="M11 20c0-4.4 3.6-8 8-8h10c4.4 0 8 3.6 8 8v19.5c0 2.8-2.2 5-5 5H16c-2.8 0-5-2.2-5-5z" fill={`url(#${id}b)`} />
      <path d="M11 23.5h26M11 37.5h26" stroke="#4b5563" strokeWidth="1.4" opacity="0.6" />
      <rect x="14" y="44" width="20" height="3" rx="1" fill="#374151" />
      <path d="M15.5 21c.8-3 3-4.6 6-4.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.7" />
    </svg>
  );
};

const WaterIcon = () => {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}w`} x1="0" x2="1">
          <stop offset="0" stopColor="#2b8fd8" />
          <stop offset="0.5" stopColor="#8fd5fb" />
          <stop offset="1" stopColor="#1f7fc7" />
        </linearGradient>
      </defs>
      <rect x="19" y="2" width="10" height="4.5" rx="1.4" fill="#1d4ed8" />
      <rect x="18" y="6" width="12" height="4.5" rx="1.4" fill="#3b82f6" />
      <path d="M19 10.5c-6.5 1.6-9.5 5.3-9.5 9.6v21c0 2.8 2.2 4.9 4.9 4.9h19.2c2.7 0 4.9-2.1 4.9-4.9v-21c0-4.3-3-8-9.5-9.6z" fill={`url(#${id}w)`} />
      <path d="M9.5 26.5h29M9.5 35.5h29" stroke="#1f7fc7" strokeWidth="1.4" opacity="0.55" />
      <path d="M14.5 21c.9-3.4 3.2-5.6 6.4-6.4" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.75" />
    </svg>
  );
};

const KitchenIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M15 17.5c-2.6-2.2-1.6-5.6.2-7.5.6 2 2.6 3.2 1.6 5.6-.3.7-1 1.4-1.8 1.9z" fill="#3b82f6" />
    <path d="M33 17.5c-2.6-2.2-1.6-5.6.2-7.5.6 2 2.6 3.2 1.6 5.6-.3.7-1 1.4-1.8 1.9z" fill="#3b82f6" />
    <rect x="3" y="20.5" width="42" height="15" rx="3" fill="#d1d5db" />
    <rect x="3" y="18.5" width="42" height="5" rx="2" fill="#4b5563" />
    <ellipse cx="15" cy="18.8" rx="7" ry="2.2" fill="#111827" />
    <ellipse cx="33" cy="18.8" rx="7" ry="2.2" fill="#111827" />
    <circle cx="12" cy="29.5" r="2.6" fill="#374151" />
    <circle cx="36" cy="29.5" r="2.6" fill="#374151" />
    <rect x="18.5" y="27" width="11" height="5" rx="1.2" fill="#9ca3af" />
    <rect x="7" y="35.5" width="3.2" height="4.5" rx="1" fill="#4b5563" />
    <rect x="37.8" y="35.5" width="3.2" height="4.5" rx="1" fill="#4b5563" />
  </svg>
);

const CleaningIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {/* Atomizador */}
    <path d="M5 6.5h11.5l4.5 3.2-4.5 1.3v3.6H9.8V11H5z" fill="#e11d48" />
    <rect x="10.2" y="14.4" width="6.4" height="4" fill="#f43f5e" />
    <path d="M8.4 18.4h10.2c1.6 0 2.8 1.2 2.8 2.8v21.3c0 1.6-1.2 2.9-2.8 2.9H8.4c-1.6 0-2.9-1.3-2.9-2.9V21.2c0-1.6 1.3-2.8 2.9-2.8z" fill="#2dd4bf" />
    <rect x="7.8" y="26.5" width="11.4" height="10" rx="1.6" fill="#fff" opacity="0.92" />
    <path d="M10.5 30h6M10.5 33h4" stroke="#14b8a6" strokeWidth="1.4" strokeLinecap="round" />
    {/* Botella */}
    <rect x="30.4" y="8" width="7.2" height="5" rx="1.2" fill="#facc15" />
    <path d="M29.6 13h8.8l3.6 5.2v24.2c0 1.9-1.6 3.4-3.5 3.4h-8.6c-1.9 0-3.4-1.5-3.4-3.4V18.2z" fill="#ef4444" />
    <rect x="28.4" y="25" width="11.6" height="11.4" rx="1.6" fill="#fff" opacity="0.92" />
    <path d="M34.2 27.8c-1.8 2-2.6 3.3-2.6 4.4a2.6 2.6 0 0 0 5.2 0c0-1.1-.8-2.4-2.6-4.4z" fill="#3b82f6" />
  </svg>
);

const AllIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
    <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
  </svg>
);

const CATEGORY_ICONS = {
  ALL: AllIcon,
  BALON_GAS: GasIcon,
  BIDON_AGUA: WaterIcon,
  ACCESORIO: KitchenIcon,
  LIMPIEZA_HOGAR: CleaningIcon
};

/** Ícono de la pestaña de categoría ('ALL' = Todos) */
export const CategoryIcon = ({ category }) => {
  const Icon = CATEGORY_ICONS[category] || KitchenIcon;
  return <Icon />;
};

/** Ilustración de respaldo: la misma de la tienda del cliente (portal), para que coincidan */
export const ProductFallbackArt = ({ type }) => <ProductArt type={type} />;

/** Foto del producto (products.image_path) o su ilustración si no tiene o no carga */
export const ProductPhoto = ({ product, className = '' }) => {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = getProductImageUrl(product?.image_path);
  const showPhoto = url && failedUrl !== url;

  return (
    <span className={`pcat-photo ${showPhoto ? 'pcat-photo--img' : 'pcat-photo--art'} ${className}`}>
      {showPhoto ? (
        <img src={url} alt={product?.name || ''} loading="lazy" onError={() => setFailedUrl(url)} />
      ) : (
        <ProductFallbackArt type={product?.product_type} />
      )}
    </span>
  );
};

/** Estrella de favorito */
export const StarIcon = ({ filled }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 3.2l2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.6l6-.9z"
      fill={filled ? '#f5b301' : 'none'}
      stroke={filled ? '#f5b301' : 'currentColor'}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);
