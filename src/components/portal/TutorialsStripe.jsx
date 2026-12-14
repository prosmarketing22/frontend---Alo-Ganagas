import './TutorialsStripe.css';

// Botón rojo de reproducir con borde blanco y destellos amarillos (diseño 4.png)
const PlayBadge = () => (
  <svg className="tuto-stripe__icon" viewBox="0 0 46 32" fill="none" aria-hidden="true">
    <g stroke="#f9c41a" strokeWidth="2.4" strokeLinecap="round">
      <path d="M3.4 6.2l5.4 3.4" />
      <path d="M2 16h6.4" />
      <path d="M3.4 25.8l5.4-3.4" />
    </g>
    <circle cx="29.5" cy="16" r="14.2" fill="#ffffff" />
    <circle cx="29.5" cy="16" r="12.4" fill="url(#tuto-stripe-red)" />
    <path d="M26 10.2v11.6a.8.8 0 0 0 1.2.68l9.3-5.8a.8.8 0 0 0 0-1.36l-9.3-5.8a.8.8 0 0 0-1.2.68z" fill="#ffffff" />
    <defs>
      <linearGradient id="tuto-stripe-red" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff4a55" />
        <stop offset="0.55" stopColor="#f2121f" />
        <stop offset="1" stopColor="#c90813" />
      </linearGradient>
    </defs>
  </svg>
);

const Chevron = () => (
  <svg className="tuto-stripe__chevron" viewBox="0 0 13 21" fill="none" aria-hidden="true">
    <path d="M2.6 2.4l8 8.1-8 8.1" stroke="currentColor" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Franja azul "Videotutoriales y Beneficios" del inicio del cliente (diseño 4.png).
 * Lleva a la pantalla con los tutoriales que publica Gerencia.
 * Misma geometría que "Compartir App por WhatsApp" (medidas en --u).
 */
export const TutorialsStripe = ({ onClick }) => (
  <div className="tuto-stripe">
    <button type="button" className="tuto-stripe__btn" onClick={onClick}>
      <PlayBadge />
      <span className="tuto-stripe__divider" aria-hidden="true" />
      <span className="tuto-stripe__label">Videotutoriales y Beneficios</span>
      <Chevron />
    </button>
  </div>
);

export default TutorialsStripe;
