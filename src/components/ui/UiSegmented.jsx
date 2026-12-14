import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Selector de una opción entre pocas (botones unidos).
 * @param {Array<{value:string,label:node,icon?:string,disabled?:boolean}>} options
 * @param {'md'|'sm'} size
 * @param {boolean} block  Ocupa todo el ancho (opciones del mismo tamaño)
 */
export const UiSegmented = ({ value, onChange, options = [], size = 'md', block = false, ariaLabel, className = '' }) => (
  <div className={`ui-seg ui-seg--${size} ${block ? 'ui-seg--block' : ''} ${className}`} role="radiogroup" aria-label={ariaLabel}>
    {options.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={active}
          disabled={option.disabled}
          className={`ui-seg__option ${active ? 'is-active' : ''}`}
          onClick={() => !active && onChange(option.value)}
        >
          {option.icon && <UiIcon name={option.icon} size={size === 'sm' ? 14 : 16} strokeWidth={2.2} />}
          {option.label}
        </button>
      );
    })}
  </div>
);

export default UiSegmented;
