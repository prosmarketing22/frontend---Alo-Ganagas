import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Encabezado de módulo: ícono + título + subtítulo y acciones a la derecha.
 * @param {string} icon  Nombre de ícono de <UiIcon /> o un nodo React
 */
export const PageHeader = ({ icon = 'barChart', title, subtitle, actions, className = '' }) => (
  <header className={`ui-page-header ${className}`}>
    <div className="ui-page-header__main">
      {icon && (
        <span className="ui-page-header__icon">
          {typeof icon === 'string' ? <UiIcon name={icon} size={30} /> : icon}
        </span>
      )}
      <div className="ui-page-header__text">
        <h1 className="ui-page-header__title">{title}</h1>
        {subtitle && <p className="ui-page-header__subtitle">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="ui-page-header__actions">{actions}</div>}
  </header>
);

export default PageHeader;
