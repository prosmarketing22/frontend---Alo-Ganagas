import { BottomSheet } from './BottomSheet';
import { AttentionStatus, WeeklyHours } from './AttentionStatus';
import './ScheduleInfoSheet.css';

/**
 * Hoja "Horario de atención" que abre el banner del inicio.
 * Muestra el estado actual, el horario semanal y permite programar el pedido.
 */
export const ScheduleInfoSheet = ({ open, onClose, settings, status, nowMs, loading, onSchedule, onOrderNow }) => (
  <BottomSheet
    open={open}
    onClose={onClose}
    title="Horario de atención"
    subtitle="Programa tu pedido para la fecha y hora que más te convenga, incluso si estamos cerrados."
    labelledBy="schedule-info-title"
    footer={(
      <>
        {status?.isOpen && (
          <button type="button" className="schedule-info__btn schedule-info__btn--ghost" onClick={onOrderNow}>
            Pedir ahora
          </button>
        )}
        <button type="button" className="schedule-info__btn schedule-info__btn--primary" onClick={onSchedule}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4.5" width="18" height="17" rx="3" />
            <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
          </svg>
          Programar pedido
        </button>
      </>
    )}
  >
    {loading && !settings ? (
      <p className="schedule-info__loading">Cargando horario…</p>
    ) : settings ? (
      <div className="schedule-info">
        <AttentionStatus status={status} compact />
        <h3 className="schedule-info__subtitle">Horario de la semana</h3>
        <WeeklyHours schedule={settings.schedule} nowMs={nowMs} />
        <p className="schedule-info__note">Horario de Lima (Perú).</p>
      </div>
    ) : (
      <p className="schedule-info__loading">No pudimos cargar el horario. Igual puedes programar tu pedido.</p>
    )}
  </BottomSheet>
);

export default ScheduleInfoSheet;
