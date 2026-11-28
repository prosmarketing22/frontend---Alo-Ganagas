import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Banner informativo con ícono "i" y un espacio opcional a la derecha (p. ej. el eslogan).
 */
export const InfoBanner = ({ children, aside, icon = 'info', className = '' }) => (
  <div className={`ui-info-banner ${className}`}>
    <div className="ui-info-banner__box">
      <span className="ui-info-banner__icon"><UiIcon name={icon} size={26} /></span>
      <p className="ui-info-banner__text">{children}</p>
    </div>
    {aside && <div className="ui-info-banner__aside">{aside}</div>}
  </div>
);

/** Eslogan de marca "Siempre en tu hogar" con trazo inferior. */
export const BrandSlogan = ({ text = 'Siempre en tu hogar' }) => (
  <span className="ui-brand-slogan">
    <span className="ui-brand-slogan__text">{text}</span>
    <svg className="ui-brand-slogan__swoosh" viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true">
      <path d="M4 14 C 60 2, 140 2, 196 8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  </span>
);

export default InfoBanner;
