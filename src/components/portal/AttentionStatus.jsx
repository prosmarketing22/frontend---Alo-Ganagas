import {
  DAY_LABELS,
  WEEK_ORDER,
  describeNextOpen,
  formatTimeLabel,
  getLimaParts,
  joinSentences
} from '../../utils/businessHours';
import './AttentionStatus.css';

/**
 * Mensaje informativo del estado de atención:
 *  🟢 "Estamos atendiendo"  |  🔴 "Fuera de horario de atención"
 */
export const AttentionStatus = ({ status, compact = false, children }) => {
  if (!status) return null;
  const { isOpen, today, nextOpen } = status;

  const detail = isOpen
    ? `Hoy atendemos hasta las ${formatTimeLabel(today.close_time)}`
    : joinSentences(describeNextOpen(nextOpen), 'Puedes programar tu pedido.');

  return (
    <div
      className={`attention-status attention-status--${isOpen ? 'open' : 'closed'}${compact ? ' attention-status--compact' : ''}`}
      role="status"
    >
      <span className="attention-status__emoji" aria-hidden="true">{isOpen ? '🟢' : '🔴'}</span>
      <div className="attention-status__text">
        <strong className="attention-status__title">
          {isOpen ? 'Estamos atendiendo' : 'Fuera de horario de atención'}
        </strong>
        <span className="attention-status__detail">{detail}</span>
      </div>
      {children && <div className="attention-status__actions">{children}</div>}
    </div>
  );
};

/**
 * Horario semanal (lunes a domingo) con el día de hoy resaltado.
 */
export const WeeklyHours = ({ schedule, nowMs }) => {
  const todayDay = getLimaParts(nowMs).day;
  return (
    <ul className="weekly-hours">
      {WEEK_ORDER.map((dayNum) => {
        const conf = (schedule || []).find((d) => d.day === dayNum);
        const isToday = dayNum === todayDay;
        return (
          <li key={dayNum} className={`weekly-hours__row${isToday ? ' weekly-hours__row--today' : ''}`}>
            <span className="weekly-hours__day">
              {DAY_LABELS[dayNum]}
              {isToday && <span className="weekly-hours__today">Hoy</span>}
            </span>
            <span className={`weekly-hours__time${conf?.is_open ? '' : ' weekly-hours__time--closed'}`}>
              {conf?.is_open
                ? `${formatTimeLabel(conf.open_time)} – ${formatTimeLabel(conf.close_time)}`
                : 'Cerrado'}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export default AttentionStatus;
