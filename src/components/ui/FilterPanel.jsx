import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Tarjeta de filtros: título + acciones (Limpiar / Buscar) y una fila compacta de campos.
 * @param {number} columns   Columnas de la grilla en escritorio (se adapta en pantallas menores)
 * @param {string} template  grid-template-columns personalizado para escritorio (opcional)
 */
export const FilterPanel = ({ title = 'Filtros de Búsqueda', actions, columns = 7, template, children, footer, className = '' }) => (
  <section className={`ui-filter-panel ${className}`}>
    <div className="ui-filter-panel__head">
      <h2 className="ui-filter-panel__title">{title}</h2>
      {actions && <div className="ui-filter-panel__actions">{actions}</div>}
    </div>
    <div
      className="ui-filter-panel__grid"
      style={{ '--ui-filter-template': template || `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
    {footer}
  </section>
);

/**
 * Campo de filtro: etiqueta pequeña con ícono sobre el control.
 * @param {string} icon      Nombre de ícono de <UiIcon />
 * @param {string} optional  Texto atenuado junto a la etiqueta, p. ej. "(opcional)"
 * @param {node}   hint      Contenido extra junto a la etiqueta (p. ej. un tooltip de ayuda)
 * @param {number} span      Columnas que ocupa el campo
 */
export const FilterField = ({ label, icon, optional, hint, strong = false, span = 1, htmlFor, children, className = '' }) => (
  <div className={`ui-filter-field ${className}`} style={span > 1 ? { gridColumn: `span ${span}` } : undefined}>
    <label className={`ui-filter-field__label ${strong ? 'ui-filter-field__label--strong' : ''}`} htmlFor={htmlFor}>
      {icon && <UiIcon name={icon} size={13} />}
      <span>{label}</span>
      {optional && <span className="ui-filter-field__optional">{optional}</span>}
      {hint}
    </label>
    {children}
  </div>
);

export default FilterPanel;
