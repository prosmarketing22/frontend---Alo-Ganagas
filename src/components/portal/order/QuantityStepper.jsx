import { useEffect, useState } from 'react';
import { OrderIcon } from './OrderIcons';
import { formatQty, round2 } from '../../../utils/orderFlow';

/**
 * Selector de cantidad − n +. Para productos por metro/kg permite escribir decimales.
 */
export const QuantityStepper = ({
  value,
  onChange,
  min = 1,
  step = 1,
  allowsDecimals = false,
  size = 'md',
  label = 'Cantidad',
  onRemove = null
}) => {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = (raw) => {
    const parsed = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraft(String(value));
      return;
    }
    const next = allowsDecimals ? round2(parsed) : Math.max(Math.round(parsed), 1);
    onChange(Math.max(next, min));
  };

  const decrease = () => {
    const next = round2(Number(value) - step);
    if (next < min) {
      if (onRemove) onRemove();
      return;
    }
    onChange(next);
  };

  return (
    <div className={`of-stepper of-stepper--${size}`} role="group" aria-label={label}>
      <button
        type="button"
        className="of-stepper__btn"
        onClick={decrease}
        aria-label={Number(value) - step < min && onRemove ? 'Quitar del carrito' : 'Disminuir cantidad'}
      >
        <OrderIcon name={Number(value) - step < min && onRemove ? 'trash' : 'minus'} size={size === 'sm' ? 15 : 17} strokeWidth={2.4} />
      </button>
      {allowsDecimals ? (
        <input
          className="of-stepper__value of-stepper__value--input"
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          aria-label={label}
        />
      ) : (
        <span className="of-stepper__value" aria-live="polite">{formatQty(value)}</span>
      )}
      <button type="button" className="of-stepper__btn" onClick={() => onChange(round2(Number(value) + step))} aria-label="Aumentar cantidad">
        <OrderIcon name="plus" size={size === 'sm' ? 15 : 17} strokeWidth={2.4} />
      </button>
    </div>
  );
};

export default QuantityStepper;
