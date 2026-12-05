import scheduleArt from '../../assets/portal/schedule-illustration.webp';
import './ScheduleBanner.css';

export const CalendarClockIcon = ({ className = '' }) => (
  <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="8.5" y="11" width="26" height="25" rx="5" stroke="#fff" strokeWidth="2.8" />
    <path d="M8.5 18.6h26" stroke="#fff" strokeWidth="2.8" />
    <path d="M15.5 7.5v6.5M27.5 7.5v6.5" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
    <rect x="13.2" y="22.6" width="4" height="3.6" rx="1.1" fill="#fff" />
    <rect x="19.6" y="22.6" width="4" height="3.6" rx="1.1" fill="#fff" />
    <rect x="26" y="22.6" width="4" height="3.6" rx="1.1" fill="#fff" />
    <rect x="13.2" y="28.6" width="4" height="3.6" rx="1.1" fill="#fff" />
    <rect x="19.6" y="28.6" width="4" height="3.6" rx="1.1" fill="#fff" />
    <circle cx="33.5" cy="33" r="9" fill="#0a66fd" stroke="#fff" strokeWidth="2.8" />
    <path d="M33.5 28.6v4.8h3.6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Banner "Programar Pedido y Ver Horario de Atención" (diseño 2.png; en el
 * celular, versión compacta del diseño 1.png sin subtítulo ni ilustración).
 */
export const ScheduleBanner = ({ onClick }) => (
  <button type="button" className="schedule-banner" onClick={onClick}>
    <span className="schedule-banner__icon">
      <CalendarClockIcon className="schedule-banner__icon-svg" />
    </span>
    <span className="schedule-banner__text">
      <span className="schedule-banner__title">
        Programar Pedido<br />y Ver Horario de Atención
      </span>
      <span className="schedule-banner__subtitle">Elige la fecha y hora que más te convenga</span>
    </span>
    <span className="schedule-banner__chevron" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="9.5 6 15.5 12 9.5 18" />
      </svg>
    </span>
    <img src={scheduleArt} alt="" className="schedule-banner__art" draggable="false" />
  </button>
);

export default ScheduleBanner;
