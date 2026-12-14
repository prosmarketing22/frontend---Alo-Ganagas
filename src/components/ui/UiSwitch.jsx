import '../../styles/components/ui.css';

/**
 * Interruptor (activar / desactivar) del UI kit.
 * @param {boolean} checked
 * @param {(checked: boolean) => void} onChange
 * @param {node} label  Texto junto al interruptor (opcional)
 * @param {'md'|'sm'} size
 */
export const UiSwitch = ({
  checked,
  onChange,
  label,
  disabled = false,
  size = 'md',
  title,
  ariaLabel,
  className = ''
}) => (
  <label className={`ui-switch ui-switch--${size} ${disabled ? 'is-disabled' : ''} ${className}`} title={title}>
    <input
      type="checkbox"
      role="switch"
      checked={Boolean(checked)}
      disabled={disabled}
      aria-label={ariaLabel || (typeof label === 'string' ? label : undefined)}
      onChange={(e) => onChange?.(e.target.checked)}
    />
    <span className="ui-switch__track" aria-hidden="true"><span className="ui-switch__thumb" /></span>
    {label && <span className="ui-switch__label">{label}</span>}
  </label>
);

export default UiSwitch;
