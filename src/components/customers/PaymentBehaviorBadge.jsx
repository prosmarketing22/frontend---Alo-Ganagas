import { PAYMENT_BEHAVIORS } from '../../utils/customerProfile';
import '../../styles/components/customerProfile.css';

export const BehaviorIcon = ({ behavior, size = 14 }) => {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  if (behavior === 'DEMORA') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
    );
  }
  if (behavior === 'RIESGO') {
    return (
      <svg {...common}>
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="8 12.5 11 15.5 16 9.5" />
    </svg>
  );
};

/**
 * Insignia de comportamiento de pago: 🟢 Puntual · 🟡 Con demora · 🔴 Riesgo
 */
export const PaymentBehaviorBadge = ({ behavior, size = 'md', short = false }) => {
  const config = PAYMENT_BEHAVIORS[behavior];
  if (!config) return <span className="cp-muted">—</span>;
  return (
    <span className={`cp-behavior cp-behavior--${config.tone} cp-behavior--${size}`} title={config.description}>
      <BehaviorIcon behavior={behavior} size={size === 'sm' ? 12 : 14} />
      {short ? config.shortLabel : config.label}
    </span>
  );
};
