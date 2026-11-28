import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Tarjeta blanca para tablas/listados: ícono + título + contador y acciones.
 */
export const DataCard = ({ icon = 'table', title, count, actions, children, footer, className = '' }) => (
  <section className={`ui-data-card ${className}`}>
    <div className="ui-data-card__head">
      <h2 className="ui-data-card__title">
        {icon && <span className="ui-data-card__icon"><UiIcon name={icon} size={20} /></span>}
        <span>{title}</span>
        {count !== undefined && count !== null && <span className="ui-data-card__count">{count}</span>}
      </h2>
      {actions && <div className="ui-data-card__actions">{actions}</div>}
    </div>
    <div className="ui-data-card__body">{children}</div>
    {footer}
  </section>
);

export default DataCard;
