import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Botón del UI kit.
 * @param {'primary'|'outline'|'ghost'} variant
 * @param {'md'|'sm'} size
 * @param {string} icon  Nombre de ícono de <UiIcon /> mostrado a la izquierda
 */
export const UiButton = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...rest
}) => (
  <button
    type={type}
    className={`ui-btn ui-btn--${variant} ui-btn--${size} ${className}`}
    disabled={disabled || loading}
    {...rest}
  >
    {loading
      ? <span className="ui-btn__spinner" aria-hidden="true" />
      : icon && <UiIcon name={icon} size={size === 'sm' ? 14 : 16} strokeWidth={2.2} />}
    {children}
  </button>
);

export default UiButton;
