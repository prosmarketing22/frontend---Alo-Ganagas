import { PAYMENT_BEHAVIOR_OPTIONS, PAYMENT_BEHAVIORS } from '../../utils/customerProfile';
import { BehaviorIcon } from './PaymentBehaviorBadge';
import '../../styles/components/customerProfile.css';

/**
 * Selector del comportamiento de pago (3 opciones con su descripción).
 * - Gerencia: puede elegir.
 * - Base / Repartidor (readOnly): ve la calificación vigente, sin poder cambiarla.
 * @param {Object} suggestion - { behavior, reason } calculada con el historial real (opcional)
 */
export const PaymentBehaviorPicker = ({ value, onChange, readOnly = false, suggestion = null, compact = false }) => {
  const suggested = suggestion?.behavior ? PAYMENT_BEHAVIORS[suggestion.behavior] : null;

  return (
    <div className={`cp-picker ${compact ? 'cp-picker--compact' : ''}`}>
      <div className="cp-picker-options" role="radiogroup" aria-label="Comportamiento de pago">
        {PAYMENT_BEHAVIOR_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={readOnly && !selected}
              className={`cp-picker-option cp-picker-option--${option.tone} ${selected ? 'cp-picker-option--selected' : ''} ${readOnly ? 'cp-picker-option--readonly' : ''}`}
              onClick={() => !readOnly && onChange?.(option.value)}
            >
              <span className="cp-picker-icon"><BehaviorIcon behavior={option.value} size={18} /></span>
              <span className="cp-picker-text">
                <span className="cp-picker-label">{option.label}</span>
                {!compact && <span className="cp-picker-desc">{option.description}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {readOnly && (
        <p className="cp-picker-note">
          🔒 Solo Gerencia puede modificar la calificación de comportamiento de pago.
        </p>
      )}

      {suggested && !readOnly && (
        <p className="cp-picker-suggestion">
          Según el historial de créditos: <strong>{suggested.label}</strong>
          {suggestion.reason ? ` — ${suggestion.reason}` : ''}
          {suggestion.behavior !== value && (
            <button type="button" className="cp-link-btn" onClick={() => onChange?.(suggestion.behavior)}>
              Usar sugerencia
            </button>
          )}
        </p>
      )}
    </div>
  );
};
