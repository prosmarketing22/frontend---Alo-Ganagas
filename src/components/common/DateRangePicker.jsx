import { useState, useRef, useEffect } from 'react';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay,
  isWithinInterval, addMonths, subMonths, startOfWeek, endOfWeek, subDays,
  startOfYear, isAfter
} from 'date-fns';
import { es } from 'date-fns/locale';
import '../../styles/components/dateRangePicker.css';

const toDateStr = (date) => format(date, 'yyyy-MM-dd');
const parseDateStr = (value) => (value ? new Date(`${value}T00:00:00`) : null);

/** Atajos de rango más usados */
const buildPresets = () => {
  const today = new Date();
  const lastMonth = subMonths(today, 1);
  return [
    { label: 'Hoy', start: today, end: today },
    { label: 'Últimos 7 días', start: subDays(today, 6), end: today },
    { label: 'Últimos 30 días', start: subDays(today, 29), end: today },
    { label: 'Este mes', start: startOfMonth(today), end: today },
    { label: 'Mes anterior', start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) },
    { label: 'Este año', start: startOfYear(today), end: today }
  ];
};

const CalendarIcon = ({ className }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

/**
 * Selector de rango de fechas con UN solo calendario:
 * primer clic = fecha de inicio, segundo clic = fecha de fin.
 * onChange recibe { startDate, endDate } en formato "YYYY-MM-DD" ('' al limpiar).
 *
 * variant="split" muestra dos campos ("Desde" / "Hasta") con sus etiquetas, pero
 * ambos abren el MISMO calendario de rango (se mantiene un único selector).
 * @param {string} startLabel / endLabel  Etiquetas de los campos en modo split
 * @param {string} labelClassName         Clase extra para las etiquetas (estilo del panel de filtros)
 */
export const DateRangePicker = ({
  startDate,
  endDate,
  onChange,
  placeholder = 'Seleccionar fechas',
  disabled = false,
  showPresets = true,
  align = 'left',
  variant = 'single',
  startLabel = 'Desde',
  endLabel = 'Hasta',
  labelClassName = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(() => parseDateStr(startDate) || new Date());
  const [selecting, setSelecting] = useState('start'); // 'start' | 'end'
  const [tempStartDate, setTempStartDate] = useState(null);
  const [tempEndDate, setTempEndDate] = useState(null);
  const [hoverDate, setHoverDate] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    setTempStartDate(parseDateStr(startDate));
    setTempEndDate(parseDateStr(endDate));
  }, [startDate, endDate]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const open = () => {
    if (disabled) return;
    if (!isOpen) {
      // Al abrir, mostrar el mes de la fecha de inicio seleccionada
      setCurrentMonth(parseDateStr(startDate) || new Date());
      setSelecting('start');
      setHoverDate(null);
    }
    setIsOpen(!isOpen);
  };

  // Modo split: el campo "Hasta" abre el calendario listo para elegir la fecha de fin
  const openAt = (step) => {
    if (disabled) return;
    const start = parseDateStr(startDate);
    if (isOpen && selecting === step) {
      setIsOpen(false);
      return;
    }
    if (step === 'end' && start) {
      setTempStartDate(start);
      setTempEndDate(parseDateStr(endDate));
      setCurrentMonth(parseDateStr(endDate) || start);
      setSelecting('end');
    } else {
      setCurrentMonth(start || new Date());
      setSelecting('start');
    }
    setHoverDate(null);
    setIsOpen(true);
  };

  const apply = (start, end) => {
    onChange({ startDate: toDateStr(start), endDate: toDateStr(end) });
    setSelecting('start');
    setHoverDate(null);
    setIsOpen(false);
  };

  const handleDayClick = (day) => {
    if (selecting === 'start' || !tempStartDate || day < tempStartDate) {
      setTempStartDate(day);
      setTempEndDate(null);
      setSelecting('end');
      return;
    }
    setTempEndDate(day);
    apply(tempStartDate, day);
  };

  const handleClear = () => {
    setTempStartDate(null);
    setTempEndDate(null);
    setSelecting('start');
    setHoverDate(null);
    onChange({ startDate: '', endDate: '' });
    setIsOpen(false);
  };

  // Mientras se elige la fecha fin, el rango se previsualiza con el cursor
  const rangeEnd = selecting === 'end' && hoverDate && tempStartDate && isAfter(hoverDate, tempStartDate)
    ? hoverDate
    : tempEndDate;

  const renderCalendar = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const days = eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 1 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 1 })
    });
    const weekDays = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

    return (
      <div className="drp-calendar">
        <div className="drp-calendar-header">
          <button type="button" className="drp-nav-btn" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} aria-label="Mes anterior">
            ‹
          </button>
          <span className="drp-month-label">{format(currentMonth, 'MMMM yyyy', { locale: es })}</span>
          <button type="button" className="drp-nav-btn" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} aria-label="Mes siguiente">
            ›
          </button>
        </div>

        <div className="drp-weekdays">
          {weekDays.map((day) => (
            <div key={day} className="drp-weekday">{day}</div>
          ))}
        </div>

        <div className="drp-days" onMouseLeave={() => setHoverDate(null)}>
          {days.map((day) => {
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isStart = tempStartDate && isSameDay(day, tempStartDate);
            const isEnd = rangeEnd && isSameDay(day, rangeEnd);
            const isInRange = tempStartDate && rangeEnd &&
              isWithinInterval(day, { start: tempStartDate, end: rangeEnd });

            let dayClass = 'drp-day';
            if (!isCurrentMonth) dayClass += ' drp-day--other-month';
            if (isSameDay(day, new Date())) dayClass += ' drp-day--today';
            if (isStart) dayClass += ' drp-day--start';
            if (isEnd) dayClass += ' drp-day--end';
            if (isInRange && !isStart && !isEnd) dayClass += ' drp-day--in-range';
            if (isStart && (isEnd || !rangeEnd)) dayClass += ' drp-day--single';

            return (
              <button
                key={day.toISOString()}
                type="button"
                className={dayClass}
                onClick={() => handleDayClick(day)}
                onMouseEnter={() => setHoverDate(day)}
                disabled={!isCurrentMonth}
              >
                {format(day, 'd')}
              </button>
            );
          })}
        </div>

        <div className="drp-footer">
          <div className="drp-hint">
            <span className={`drp-step ${selecting === 'start' ? 'drp-step--active' : ''}`}>1. Fecha de inicio</span>
            <span className={`drp-step ${selecting === 'end' ? 'drp-step--active' : ''}`}>2. Fecha de fin</span>
          </div>
          {(tempStartDate || tempEndDate) && (
            <button type="button" className="drp-clear-btn" onClick={handleClear}>
              Limpiar
            </button>
          )}
        </div>
      </div>
    );
  };

  const getDisplayValue = () => {
    if (!startDate || !endDate) return '';
    const start = parseDateStr(startDate);
    const end = parseDateStr(endDate);
    if (isSameDay(start, end)) return format(start, 'dd/MM/yyyy');
    return `${format(start, 'dd/MM/yyyy')} – ${format(end, 'dd/MM/yyyy')}`;
  };

  const displayValue = getDisplayValue();

  const dropdown = isOpen && !disabled && (
    <div className={`drp-dropdown drp-dropdown--${align}`}>
      {showPresets && (
        <div className="drp-presets">
          {buildPresets().map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={`drp-preset ${
                startDate === toDateStr(preset.start) && endDate === toDateStr(preset.end) ? 'drp-preset--active' : ''
              }`}
              onClick={() => apply(preset.start, preset.end)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {renderCalendar()}
    </div>
  );

  if (variant === 'split') {
    const fields = [
      { step: 'start', label: startLabel, value: startDate },
      { step: 'end', label: endLabel, value: endDate }
    ];
    return (
      <div className="drp-container drp-container--split" ref={containerRef}>
        <div className="drp-split">
          {fields.map(({ step, label, value }) => {
            const active = isOpen && selecting === step;
            return (
              <div key={step} className="drp-split__field">
                {label && <span className={`drp-split__label ${labelClassName}`}>{label}</span>}
                <div
                  className={`drp-input drp-input--split ${disabled ? 'drp-input--disabled' : ''} ${active ? 'drp-input--active' : ''}`}
                  onClick={() => openAt(step)}
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  aria-label={`${label}: ${value ? format(parseDateStr(value), 'dd/MM/yyyy') : 'sin fecha'}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAt(step); } }}
                >
                  <span className={`drp-input-text ${!value ? 'drp-input-placeholder' : ''}`}>
                    {value ? format(parseDateStr(value), 'dd/MM/yyyy') : 'dd/mm/aaaa'}
                  </span>
                  <CalendarIcon className="drp-input-icon drp-input-icon--end" />
                </div>
              </div>
            );
          })}
        </div>
        {dropdown}
      </div>
    );
  }

  return (
    <div className="drp-container" ref={containerRef}>
      <div
        className={`drp-input ${disabled ? 'drp-input--disabled' : ''} ${isOpen ? 'drp-input--active' : ''}`}
        onClick={open}
        role="button"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
      >
        <CalendarIcon className="drp-input-icon" />
        <span className={`drp-input-text ${!displayValue ? 'drp-input-placeholder' : ''}`}>
          {displayValue || placeholder}
        </span>
        {displayValue && !disabled && (
          <button
            type="button"
            className="drp-input-clear"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
            aria-label="Limpiar fechas"
          >
            ✕
          </button>
        )}
      </div>

      {dropdown}
    </div>
  );
};
