import { useEffect, useMemo } from 'react';
import { buildDateOptions, formatScheduleLabel, formatTimeLabel } from '../../utils/businessHours';
import './SchedulePicker.css';

/**
 * Selector de fecha y hora EN LÍNEA (sin ventanas) para programar el pedido
 * en el mismo formulario donde se eligen los productos.
 *
 * @param {object}   settings  Configuración de /customer-service
 * @param {number}   nowMs     Hora actual corregida con el servidor
 * @param {object}   value     { dateStr, time|null } o null
 * @param {Function} onChange  ({ dateStr, time|null }) => void
 * @param {string}   error     Mensaje de validación (p. ej. falta la hora)
 */
export const SchedulePicker = ({ settings, nowMs, value, onChange, error }) => {
  // Recalcular como máximo una vez por minuto
  const minuteKey = Math.floor(nowMs / 60000);

  const options = useMemo(() => {
    if (!settings?.schedule) return [];
    const rules = settings.scheduling || {};
    return buildDateOptions(settings.schedule, minuteKey * 60000, {
      maxDaysAhead: rules.max_days_ahead ?? settings.max_days_ahead ?? 7,
      slotMinutes: rules.slot_minutes ?? 30,
      leadMinutes: rules.min_lead_minutes ?? 30
    });
  }, [settings, minuteKey]);

  const firstAvailable = options.find((o) => o.slots.length > 0) || null;
  const selectedOption = options.find((o) => o.dateStr === value?.dateStr && o.slots.length > 0) || null;

  // Siempre una fecha válida elegida; si la hora elegida dejó de existir, se limpia
  useEffect(() => {
    if (!firstAvailable) return;
    if (!selectedOption) {
      onChange({ dateStr: firstAvailable.dateStr, time: null });
    } else if (value?.time && !selectedOption.slots.includes(value.time)) {
      onChange({ dateStr: selectedOption.dateStr, time: null });
    }
  }, [firstAvailable?.dateStr, selectedOption, value?.time]);

  if (!settings?.schedule) return null;

  if (!firstAvailable) {
    return (
      <p className="schedule-picker__empty">
        No hay horarios disponibles en los próximos días. Escríbenos por WhatsApp o llámanos.
      </p>
    );
  }

  return (
    <div className="schedule-picker">
      <div className="schedule-picker__row">
        <span className="schedule-picker__label">Fecha</span>
        <div className="schedule-picker__dates" role="listbox" aria-label="Fecha de entrega">
          {options.map((option) => {
            const disabled = option.slots.length === 0;
            const selected = option.dateStr === selectedOption?.dateStr;
            return (
              <button
                key={option.dateStr}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={disabled}
                className={`schedule-picker__date${selected ? ' schedule-picker__date--selected' : ''}`}
                onClick={() => onChange({
                  dateStr: option.dateStr,
                  time: option.slots.includes(value?.time) ? value.time : null
                })}
              >
                <span className="schedule-picker__date-label">{option.label}</span>
                <span className="schedule-picker__date-number">{option.dayNumber}</span>
                <span className="schedule-picker__date-month">
                  {disabled ? (option.isOpenDay ? 'Sin horas' : 'Cerrado') : option.monthShort}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="schedule-picker__row">
        <span className="schedule-picker__label">Hora</span>
        {selectedOption && (
          <div
            key={selectedOption.dateStr}
            className={`schedule-picker__times${error ? ' schedule-picker__times--error' : ''}`}
            role="listbox"
            aria-label="Hora de entrega"
          >
            {selectedOption.slots.map((slot) => (
              <button
                key={slot}
                type="button"
                role="option"
                aria-selected={slot === value?.time}
                className={`schedule-picker__time${slot === value?.time ? ' schedule-picker__time--selected' : ''}`}
                onClick={() => onChange({ dateStr: selectedOption.dateStr, time: slot })}
              >
                {formatTimeLabel(slot)}
              </button>
            ))}
          </div>
        )}
      </div>

      {error ? (
        <p className="schedule-picker__error" role="alert">⚠️ {error}</p>
      ) : value?.dateStr && value?.time ? (
        <p className="schedule-picker__summary" aria-live="polite">
          📅 Recibirás tu pedido el <strong>{formatScheduleLabel(value.dateStr, value.time)}</strong>
        </p>
      ) : (
        <p className="schedule-picker__hint">Elige la hora en que quieres recibir tu pedido.</p>
      )}
    </div>
  );
};

export default SchedulePicker;
