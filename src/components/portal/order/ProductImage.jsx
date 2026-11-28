import { useState } from 'react';
import { getProductImageUrl } from '../../../config/api.config';

/**
 * Ilustraciones de respaldo cuando el producto no tiene foto cargada.
 * La foto real (products.image_path) siempre tiene prioridad.
 */
const GasArt = () => (
  <svg viewBox="0 0 120 150" aria-hidden="true">
    <defs>
      <linearGradient id="of-gas-body" x1="0" x2="1">
        <stop offset="0" stopColor="#0d3f9e" />
        <stop offset="0.45" stopColor="#2a6fe0" />
        <stop offset="1" stopColor="#0b347f" />
      </linearGradient>
      <linearGradient id="of-gas-valve" x1="0" x2="1">
        <stop offset="0" stopColor="#8c97a8" />
        <stop offset="0.5" stopColor="#e6ebf2" />
        <stop offset="1" stopColor="#7d8899" />
      </linearGradient>
    </defs>
    <rect x="42" y="6" width="36" height="22" rx="5" fill="url(#of-gas-body)" />
    <rect x="50" y="12" width="20" height="10" rx="3" fill="#0a2a66" />
    <rect x="54" y="2" width="12" height="10" rx="2" fill="url(#of-gas-valve)" />
    <path d="M24 46c0-12 10-20 22-20h28c12 0 22 8 22 20v78c0 9-7 16-16 16H40c-9 0-16-7-16-16z" fill="url(#of-gas-body)" />
    <path d="M24 64h72M24 122h72" stroke="#0a2a66" strokeWidth="3" opacity="0.45" />
    <rect x="30" y="138" width="60" height="9" rx="3" fill="#0a2a66" />
    <path d="M60 82c-9-9-21-1-15 10 3 5 15 14 15 14s12-9 15-14c6-11-6-19-15-10z" fill="#fff" opacity="0.95" />
    <path d="M60 88c3 4 2 9-2 11 5 0 8-4 6-9" fill="none" stroke="#2a6fe0" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M34 50c2-8 8-12 16-12" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.35" fill="none" />
  </svg>
);

const WaterArt = () => (
  <svg viewBox="0 0 120 150" aria-hidden="true">
    <defs>
      <linearGradient id="of-water-body" x1="0" x2="1">
        <stop offset="0" stopColor="#2b8fd8" />
        <stop offset="0.45" stopColor="#7fd0fb" />
        <stop offset="1" stopColor="#1f7fc7" />
      </linearGradient>
    </defs>
    <rect x="48" y="4" width="24" height="12" rx="3" fill="#1d5fb8" />
    <rect x="44" y="14" width="32" height="10" rx="3" fill="#2f78cf" />
    <path d="M44 24c-16 4-24 14-24 26v80c0 8 6 14 14 14h52c8 0 14-6 14-14V50c0-12-8-22-24-26z" fill="url(#of-water-body)" opacity="0.95" />
    <path d="M20 66h80M20 92h80M20 118h80" stroke="#1f7fc7" strokeWidth="3" opacity="0.4" />
    <path d="M32 54c2-10 9-16 18-18" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.55" fill="none" />
    <path d="M30 76v38" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
  </svg>
);

const AccessoryArt = () => (
  <svg viewBox="0 0 140 130" aria-hidden="true">
    <defs>
      <linearGradient id="of-brass" x1="0" x2="1">
        <stop offset="0" stopColor="#a8741f" />
        <stop offset="0.5" stopColor="#f2c867" />
        <stop offset="1" stopColor="#9b6a1b" />
      </linearGradient>
    </defs>
    <ellipse cx="62" cy="100" rx="46" ry="18" fill="none" stroke="#f47a1f" strokeWidth="9" />
    <ellipse cx="62" cy="98" rx="30" ry="10" fill="none" stroke="#e0640f" strokeWidth="7" />
    <rect x="22" y="44" width="78" height="20" rx="6" fill="url(#of-brass)" />
    <rect x="50" y="26" width="22" height="22" rx="4" fill="url(#of-brass)" />
    <rect x="44" y="10" width="34" height="16" rx="6" fill="#d8262e" />
    <circle cx="112" cy="54" r="16" fill="#b9c1cc" />
    <circle cx="112" cy="54" r="8" fill="#8a94a3" />
    <rect x="12" y="48" width="14" height="12" rx="3" fill="#c48b2c" />
  </svg>
);

const ART = { BALON_GAS: GasArt, BIDON_AGUA: WaterArt };

export const ProductArt = ({ type }) => {
  const Art = ART[type] || AccessoryArt;
  return <Art />;
};

export const ProductImage = ({ product, imagePath, type, className = '', alt }) => {
  const [failed, setFailed] = useState(false);
  const path = imagePath !== undefined ? imagePath : product?.image_path;
  const url = !failed ? getProductImageUrl(path) : null;
  const productType = type || product?.product_type;

  return (
    <div className={`of-product-image ${url ? 'of-product-image--photo' : 'of-product-image--art'} ${className}`}>
      {url ? (
        <img src={url} alt={alt || product?.name || ''} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <ProductArt type={productType} />
      )}
    </div>
  );
};

export default ProductImage;
