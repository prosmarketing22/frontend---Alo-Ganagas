import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Insignia tipo píldora.
 * @param {'blue'|'green'|'sky'|'violet'|'purple'|'amber'|'red'|'gray'} tone
 * @param {'soft'|'outline'} variant
 * @param {string} icon  Nombre de ícono de <UiIcon />
 */
export const StatusBadge = ({ tone = 'gray', variant = 'soft', icon, size = 'md', children, title, className = '' }) => (
  <span className={`ui-badge ui-badge--${tone} ui-badge--${variant} ui-badge--${size} ${className}`} title={title}>
    {icon && <UiIcon name={icon} size={size === 'sm' ? 11 : 13} strokeWidth={2.4} />}
    {children}
  </span>
);

export default StatusBadge;
