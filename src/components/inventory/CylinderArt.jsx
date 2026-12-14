import { useId } from 'react';

/**
 * Ilustraciones del Cuadre de Inventario (balón y llama de marca), compartidas por
 * el módulo de Gerencia y la App del Repartidor. Estilo base: .cc-cylinder.
 */

const CYLINDER_TONES = {
  normal: ['#f8fafc', '#cbd5e1', '#64748b'],
  premium: ['#93c5fd', '#2563eb', '#1e3a8a'],
  empty: ['#e5e7eb', '#9ca3af', '#4b5563'],
  green: ['#bbf7d0', '#22c55e', '#15803d'],
  blue: ['#bfdbfe', '#3b82f6', '#1d4ed8']
};

export const Cylinder = ({ tone = 'normal', className = '' }) => {
  const gradientId = `cc-cyl-${useId().replace(/:/g, '')}`;
  const [light, mid, dark] = CYLINDER_TONES[tone] || CYLINDER_TONES.normal;

  return (
    <svg className={`cc-cylinder ${className}`} viewBox="0 0 64 100" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={dark} />
          <stop offset="0.3" stopColor={light} />
          <stop offset="0.58" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <path d="M20 27V12a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v15" fill="none" stroke={mid} strokeWidth="5" />
      <rect x="27" y="13" width="10" height="10" rx="2" fill={dark} />
      <path d="M8 40c0-12 10-18 24-18s24 6 24 18v44a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill={`url(#${gradientId})`} />
      <rect x="8" y="44" width="48" height="3" fill={dark} opacity="0.35" />
      <rect x="8" y="78" width="48" height="3" fill={dark} opacity="0.35" />
      <path d="M12 88h40v6a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z" fill={dark} />
      <rect x="15" y="33" width="5" height="44" rx="2.5" fill="#fff" opacity="0.35" />
      <path
        d="M32 53c3 3.5 5 6 5 9.2a5 5 0 0 1-10 0c0-2 1-3.6 2.5-5.1.3 1.6 1.2 2.4 2.2 2.6-.6-2.4-.3-4.7.3-6.7z"
        fill="#fff"
        opacity="0.85"
      />
    </svg>
  );
};

export const BrandFlame = ({ main, accent, width = 30, height = 34 }) => {
  const gradientId = `cc-flame-${useId().replace(/:/g, '')}`;
  return (
    <svg width={width} height={height} viewBox="0 0 24 26" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor={main} />
          <stop offset="1" stopColor={accent} />
        </linearGradient>
      </defs>
      <path
        d="M12 1c1.8 3.7 6.4 6.9 6.4 12.8a6.4 6.4 0 0 1-12.8 0c0-3.1 1.5-5.2 3.3-7 .2 2.2 1.1 3.5 2.5 4C10.4 7.2 10.9 3.5 12 1z"
        fill={`url(#${gradientId})`}
      />
      <path d="M12 13c1.3 1.6 2.4 2.8 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.3.8-2.4 2.4-4.4z" fill="#fff" opacity="0.9" />
    </svg>
  );
};
