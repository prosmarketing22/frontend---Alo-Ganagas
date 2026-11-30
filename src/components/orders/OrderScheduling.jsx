import { useEffect, useMemo } from 'react';
import {
  addDays,
  buildDateOptions,
  formatScheduleLabel,
  formatTimeLabel,
  getLimaParts,
  summarizeSchedule
} from '../../utils/businessHours';
import './OrderScheduling.css';

/**
 * Piezas del módulo Pedidos (Gerencia/Base) para elegir CUÁNDO se entrega:
 * - OrderModeCards: "Pedido Inmediato" / "Programar Pedido" (8.png)
 * - BusinessHoursBanner: "Horario de atención: Lun – Sáb: 8:00 a. m. – 7:00 p. m."
 * - StaffSchedulePicker: fecha + hora de entrega dentro del horario de atención
 */

export const ORDER_MODES = {
  IMMEDIATE: 'immediate',
  SCHEDULED: 'scheduled'
};

// Gerencia/Base puede programar con más anticipación que el cliente (mismo tope que el backend)
export const STAFF_MAX_DAYS_AHEAD = 30;
const STAFF_SLOT_MINUTES = 30;
const STAFF_LEAD_MINUTES = 5;
const QUICK_DAYS = 7;

const RocketIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
    <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
  </svg>
);

export const CalendarDaysIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
  </svg>
);

export const ClockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const MODE_OPTIONS = [
  {
    key: ORDER_MODES.IMMEDIATE,
    title: 'Pedido Inmediato',
    description: 'Entrega hoy, dentro del horario de atención.',
    Icon: RocketIcon
  },
  {
    key: ORDER_MODES.SCHEDULED,
    title: 'Programar Pedido',
    description: 'Para más tarde el mismo día o para otra fecha.',
    Icon: CalendarDaysIcon
  }
];

/**
 * Dos tarjetas para elegir el tipo de pedido.
 * @param {string}   selected  Modo resaltado (con ✓)
 * @param {Function} onSelect  (mode) => void
 * @param {string}   ariaLabel Texto del grupo para lectores de pantalla
 */
export const OrderModeCards = ({ selected, onSelect, ariaLabel = 'Tipo de pedido', disabled = false }) => (
  <div className="order-mode-cards" role="group" aria-label={ariaLabel}>
    {MODE_OPTIONS.map(({ key, title, description, Icon }) => {
      const isSelected = selected === key;
      return (
        <button
          key={key}
          type="button"
          className={`order-mode-card order-mode-card--${key}${isSelected ? ' order-mode-card--selected' : ''}`}
          aria-pressed={isSelected}
          onClick={() => onSelect(key)}
          disabled={disabled}
        >
          <span className="order-mode-card__icon">
            <Icon />
          </span>
          <span className="order-mode-card__text">
            <span className="order-mode-card__title">{title}</span>
            <span className="order-mode-card__description">{description}</span>
          </span>
          {isSelected && (
            <span className="order-mode-card__check">
              <CheckIcon />
            </span>
          )}
        </button>
      );
    })}
  </div>
);

/**
 * "🕒 Horario de atención: Lun – Sáb: 8:00 a. m. – 7:00 p. m." (configurado por el GERENTE).
 */
export const BusinessHoursBanner = ({ settings, className = '' }) => {
  if (!settings?.schedule) return null;
  const summary = summarizeSchedule(settings.schedule);
  return (
    <div className={`business-hours-banner ${className}`.trim()}>
      <ClockIcon />
      <p>
        <strong>Horario de atención:</strong>{' '}
        {summary.length > 0 ? summary.join(' · ') : 'sin días de atención configurados'}
      </p>
    </div>
  );
};

/**
 * Fecha y hora de entrega para "Programar Pedido" (Gerencia/Base).
 * Accesos rápidos para la próxima semana + "Otra fecha" hasta 30 días.
 *
 * @param {object}   settings  Configuración de /customer-service
 * @param {number}   nowMs     Hora actual corregida con el servidor
 * @param {object}   value     { dateStr, time|null } o null
 * @param {Function} onChange  ({ dateStr, time|null }) => void
 * @param {string}   error     Mensaje de validación
 */
export const StaffSchedulePicker = ({ settings, nowMs, value, onChange, error }) => {
  const minuteKey = Math.floor(nowMs / 60000);

  const options = useMemo(() => {
    if (!settings?.schedule) return [];
    return buildDateOptions(settings.schedule, minuteKey * 60000, {
      maxDaysAhead: STAFF_MAX_DAYS_AHEAD,
      slotMinutes: STAFF_SLOT_MINUTES,
      leadMinutes: STAFF_LEAD_MINUTES
    });
  }, [settings, minuteKey]);

  const firstAvailable = options.find((o) => o.slots.length > 0) || null;
  const selectedOption = options.find((o) => o.dateStr === value?.dateStr) || null;

  // Siempre una fecha elegida; si la hora elegida dejó de existir (pasó el tiempo), se limpia
  useEffect(() => {
    if (!firstAvailable) return;
    if (!selectedOption) {
      onChange({ dateStr: firstAvailable.dateStr, time: null });
    } else if (value?.time && !selectedOption.slots.includes(value.time)) {
      onChange({ dateStr: selectedOption.dateStr, time: null });
    }
  }, [firstAvailable?.dateStr, selectedOption, value?.time]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!settings?.schedule) {
    return <p className="staff-schedule__empty">Cargando horario de atención…</p>;
  }

  if (!firstAvailable) {
    return (
      <p className="staff-schedule__empty">
        No hay horarios de atención disponibles en los próximos {STAFF_MAX_DAYS_AHEAD} días.
        Revisa la configuración en Configuración › Horario y Atención.
      </p>
    );
  }

  const quickOptions = options.slice(0, QUICK_DAYS);
  const selectedIsQuick = quickOptions.some((o) => o.dateStr === selectedOption?.dateStr);
  const today = getLimaParts(nowMs).dateStr;

  const selectDate = (option) => onChange({
    dateStr: option.dateStr,
    time: option.slots.includes(value?.time) ? value.time : null
  });

  const handleOtherDate = (event) => {
    const option = options.find((o) => o.dateStr === event.target.value);
    if (option) selectDate(option);
  };

  return (
    <div className="staff-schedule">
      <div className="staff-schedule__row">
        <span className="staff-schedule__label">Fecha de entrega</span>
        <div className="staff-schedule__dates" role="listbox" aria-label="Fecha de entrega">
          {quickOptions.map((option) => {
            const disabledDay = option.slots.length === 0;
            const selected = option.dateStr === selectedOption?.dateStr;
            return (
              <button
                key={option.dateStr}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={disabledDay}
                className={`staff-schedule__date${selected ? ' staff-schedule__date--selected' : ''}`}
                onClick={() => selectDate(option)}
              >
                <span className="staff-schedule__date-label">{option.label}</span>
                <span className="staff-schedule__date-number">{option.dayNumber}</span>
                <span className="staff-schedule__date-month">
                  {disabledDay ? (option.isOpenDay ? 'Sin horas' : 'Cerrado') : option.monthShort}
                </span>
              </button>
            );
          })}

          {/* Fecha fuera de la primera semana */}
          {selectedOption && !selectedIsQuick && (
            <span className="staff-schedule__date staff-schedule__date--selected staff-schedule__date--static">
              <span className="staff-schedule__date-label">{selectedOption.label}</span>
              <span className="staff-schedule__date-number">{selectedOption.dayNumber}</span>
              <span className="staff-schedule__date-month">{selectedOption.monthShort}</span>
            </span>
          )}

          <label className="staff-schedule__other">
            <CalendarDaysIcon />
            <span>Otra fecha</span>
            <input
              type="date"
              min={today}
              max={addDays(today, STAFF_MAX_DAYS_AHEAD)}
              value={selectedOption?.dateStr || ''}
              onChange={handleOtherDate}
              onClick={(event) => {
                // Abrir el calendario nativo al tocar cualquier parte del botón
                try { event.currentTarget.showPicker?.(); } catch { /* navegador sin showPicker */ }
              }}
              aria-label="Elegir otra fecha de entrega"
            />
          </label>
        </div>
      </div>

      <div className="staff-schedule__row">
        <span className="staff-schedule__label">Hora de entrega</span>
        {selectedOption && selectedOption.slots.length > 0 ? (
          <div
            key={selectedOption.dateStr}
            className={`staff-schedule__times${error ? ' staff-schedule__times--error' : ''}`}
            role="listbox"
            aria-label="Hora de entrega"
          >
            {selectedOption.slots.map((slot) => (
              <button
                key={slot}
                type="button"
                role="option"
                aria-selected={slot === value?.time}
                className={`staff-schedule__time${slot === value?.time ? ' staff-schedule__time--selected' : ''}`}
                onClick={() => onChange({ dateStr: selectedOption.dateStr, time: slot })}
              >
                {formatTimeLabel(slot)}
              </button>
            ))}
          </div>
        ) : (
          <p className="staff-schedule__empty">
            {selectedOption?.isOpenDay
              ? 'Ya no quedan horas disponibles ese día. Elige otra fecha.'
              : 'Ese día no hay atención. Elige otra fecha.'}
          </p>
        )}
      </div>

      {error ? (
        <p className="staff-schedule__error" role="alert">⚠️ {error}</p>
      ) : value?.dateStr && value?.time ? (
        <p className="staff-schedule__summary" aria-live="polite">
          <CalendarDaysIcon />
          <span>Se entregará el <strong>{formatScheduleLabel(value.dateStr, value.time)}</strong></span>
        </p>
      ) : (
        <p className="staff-schedule__hint">Elige la hora en que el cliente quiere recibir su pedido.</p>
      )}
    </div>
  );
};

/** "YYYY-MM-DDTHH:MM" (hora de Lima) para el backend */
export const toScheduledLocal = (selection) =>
  (selection?.dateStr && selection?.time ? `${selection.dateStr}T${selection.time}` : null);
