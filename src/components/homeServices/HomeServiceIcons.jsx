// Íconos propios de Servicios a Domicilio (trazos estilo Lucide, diseño 9.png)

/** Cocina con hornillas y horno (Lavado de Cocina) */
export const StoveIcon = ({ size = 24, strokeWidth = 2, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3.5" width="18" height="17" rx="2.5" />
    <path d="M3 9h18" />
    <circle cx="7.5" cy="6.25" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="12" cy="6.25" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="16.5" cy="6.25" r="0.9" fill="currentColor" stroke="none" />
    <rect x="6.5" y="12" width="11" height="5.5" rx="1.2" />
    <path d="M9 14.6h6" />
  </svg>
);

/** Llave y destornillador cruzados (Mantenimiento) */
export const ToolsIcon = ({ size = 24, strokeWidth = 2, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    <path d="M4.5 4.5 9 9" />
    <path d="M3 6l3-3 2 2-3 3z" />
  </svg>
);

/** Atomizador / limpieza (Tipo de limpieza) */
export const SprayIcon = ({ size = 24, strokeWidth = 2, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 9h5l1 3v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-8z" />
    <path d="M9 9V6h3l3-2" />
    <path d="M12 6h2" />
    <path d="M18 5h.01M20 7.5h.01M18 10h.01M20.5 4h.01" strokeWidth={strokeWidth + 0.6} />
  </svg>
);

/** Escoba (limpieza básica) */
export const BroomIcon = ({ size = 24, strokeWidth = 2, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m19 3-7.5 7.5" />
    <path d="M8.5 9.5 14 15l-1.5 6c-3-.5-6.5-2.5-9-5.5L9 14z" />
    <path d="m7 17 2-2M10 19.5l1.5-2" />
  </svg>
);

export const CheckCircleIcon = ({ size = 24, strokeWidth = 2.2, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" />
    <path d="m7.8 12.3 2.8 2.8 5.6-5.8" />
  </svg>
);

export const SparkleIcon = ({ size = 24, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.5c.4 3.6 2.4 5.9 6.5 6.5-4.1.6-6.1 2.9-6.5 6.5-.4-3.6-2.4-5.9-6.5-6.5 4.1-.6 6.1-2.9 6.5-6.5z" />
    <path d="M19 14.5c.2 1.6 1 2.6 2.7 2.9-1.7.3-2.5 1.3-2.7 2.9-.2-1.6-1-2.6-2.7-2.9 1.7-.3 2.5-1.3 2.7-2.9z" />
  </svg>
);
