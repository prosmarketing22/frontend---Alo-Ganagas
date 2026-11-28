import '../../styles/components/ui.css';

/**
 * Pestañas subrayadas (texto + línea azul en la activa), con acciones a la derecha.
 * @param {Array<{value:string,label:node,short?:node}>} tabs
 * @param {node} actions  Contenido alineado a la derecha (contadores, botones)
 */
export const LineTabs = ({ tabs = [], value, onChange, actions, ariaLabel = 'Secciones', className = '' }) => (
  <div className={`ui-line-tabs ${className}`}>
    <div className="ui-line-tabs__list" role="tablist" aria-label={ariaLabel}>
      {tabs.map(tab => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`ui-line-tabs__tab ${active ? 'is-active' : ''}`}
            onClick={() => onChange(tab.value)}
          >
            <span className="ui-line-tabs__label">{tab.label}</span>
            {tab.short && <span className="ui-line-tabs__short">{tab.short}</span>}
          </button>
        );
      })}
    </div>
    {actions && <div className="ui-line-tabs__actions">{actions}</div>}
  </div>
);

export default LineTabs;
