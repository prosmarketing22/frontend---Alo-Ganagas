import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Fila "Filtros aplicados:" con chips removibles y acciones a la derecha.
 * @param {Array<{key:string,label:node,onRemove:Function}>} chips
 */
export const AppliedFilters = ({ chips = [], actions, emptyText = 'Ninguno', label = 'Filtros aplicados:', className = '' }) => (
  <div className={`ui-applied-filters ${className}`}>
    <div className="ui-applied-filters__list">
      <span className="ui-applied-filters__label">{label}</span>
      {chips.length === 0 ? (
        <span className="ui-applied-filters__empty">{emptyText}</span>
      ) : (
        chips.map(chip => (
          <span key={chip.key} className="ui-chip">
            <span className="ui-chip__text">{chip.label}</span>
            {chip.onRemove && (
              <button
                type="button"
                className="ui-chip__remove"
                onClick={chip.onRemove}
                aria-label={`Quitar filtro ${typeof chip.label === 'string' ? chip.label : ''}`}
              >
                <UiIcon name="close" size={12} strokeWidth={2.6} />
              </button>
            )}
          </span>
        ))
      )}
    </div>
    {actions && <div className="ui-applied-filters__actions">{actions}</div>}
  </div>
);

export default AppliedFilters;
