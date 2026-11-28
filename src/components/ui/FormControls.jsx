import '../../styles/components/ui.css';

/**
 * Select compacto con flecha propia.
 * @param {Array<{value:string,label:string}>} options
 * @param {string} placeholder  Opción vacía ("Todos los ...")
 */
export const SelectField = ({ id, value, onChange, options = [], placeholder, disabled = false, className = '', ...rest }) => (
  <div className={`ui-control ui-control--select ${value ? 'ui-control--filled' : ''} ${className}`}>
    <select
      id={id}
      className="ui-control__input"
      value={value || ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map(option => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
    <span className="ui-control__chevron" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </span>
  </div>
);
