/**
 * Utilidades compartidas del Cuadre de Inventario (control de balones):
 * módulo de Gerencia (components/inventory/CylinderControlDashboard) y
 * App del Repartidor (pages/repartidor/RepartidorInventarioPage).
 */

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export const fmt = (value) => numberFormat.format(Number(value) || 0);

export const unitLabel = (value) => (Number(value) === 1 ? 'balón' : 'balones');

/** Fecha y hora (Lima, 12 h) de generación de los datos. */
export const formatUpdated = (iso) => {
  if (!iso) return { date: '—', time: '' };
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString('es-PE', {
      timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
    }),
    time: d.toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: true
    })
  };
};

const BRAND_PALETTE = [
  { main: '#1d4ed8', accent: '#38bdf8' },
  { main: '#ea580c', accent: '#facc15' },
  { main: '#059669', accent: '#34d399' },
  { main: '#7c3aed', accent: '#c4b5fd' },
  { main: '#dc2626', accent: '#fb923c' },
  { main: '#0e7490', accent: '#67e8f9' }
];

/** Colores por marca: Progas azul, Solgas naranja; el resto según su id. */
export const getBrandColors = (brand) => {
  const key = (brand.brand_name || '').toLowerCase().replace(/\s+/g, '');
  if (key.includes('solgas')) return BRAND_PALETTE[1];
  if (key.includes('progas')) return BRAND_PALETTE[0];
  return BRAND_PALETTE[Math.abs(Number(brand.brand_id) || 0) % BRAND_PALETTE.length];
};
