import { UiIcon } from '../../ui/UiIcon';
import { APP_STATUS, APP_STATUS_OPTIONS, SEND_STATUS, formatDateTime, formatDay } from '../../../utils/appAccess';
import '../../../styles/components/appAccess.css';

/**
 * Insignia del estado de App (Sin enviar · Acceso enviado · Cuenta activada · Error de envío).
 */
export const AppAccessChip = ({ status, size = 'md' }) => {
  const meta = APP_STATUS[status] || APP_STATUS.SIN_ENVIAR;
  return (
    <span className={`aa-chip aa-chip--${meta.tone} aa-chip--${size}`} title={meta.description}>
      <span className="aa-chip__dot" aria-hidden="true">
        <UiIcon name={meta.icon} size={size === 'sm' ? 10 : 12} strokeWidth={2.8} />
      </span>
      {meta.label}
    </span>
  );
};

/** Insignia del estado de un mensaje (Preparado · Enviado ✓ · Entregado ✓✓ · Error) */
export const SendStatusBadge = ({ status }) => {
  const meta = SEND_STATUS[status] || SEND_STATUS.PREPARADO;
  return (
    <span className={`aa-send aa-send--${meta.tone}`} title={meta.description}>
      {meta.ticks && <span className="aa-send__ticks" aria-hidden="true">{meta.ticks}</span>}
      {meta.label}
    </span>
  );
};

/**
 * Celda "Estado de App": insignia + fechas reales (envío confirmado, entrega, activación).
 * Un mensaje solo preparado (se abrió WhatsApp sin confirmar) se muestra aparte:
 * no cuenta como enviado.
 * @param {Object} row  fila con los campos app_* del listado de clientes
 */
export const AppAccessStatus = ({ row }) => {
  const status = row?.app_status || 'SIN_ENVIAR';
  const attempts = Number(row?.app_attempts) || 0;
  const lines = [];

  if (status === 'CUENTA_ACTIVADA') {
    lines.push({ key: 'act', text: `Activado: ${formatDay(row.app_activated_at)}`, tone: 'green' });
    if (row.app_sent_at) lines.push({ key: 'sent', text: `Enviado: ${formatDateTime(row.app_sent_at)}` });
  } else if (status === 'ACCESO_ENVIADO') {
    lines.push({ key: 'sent', text: `Enviado: ${formatDateTime(row.app_sent_at)}` });
    lines.push(row.app_delivered_at
      ? { key: 'del', text: `✓✓ Entregado ${formatDateTime(row.app_delivered_at)}`, tone: 'green' }
      : { key: 'del', text: '✓ Entrega sin confirmar', tone: 'muted' });
  } else if (status === 'ERROR_ENVIO') {
    lines.push({ key: 'fail', text: `Falló: ${formatDateTime(row.app_failed_at)}`, tone: 'red' });
    if (row.app_error_reason) lines.push({ key: 'why', text: row.app_error_reason, tone: 'muted', clamp: true });
  } else {
    lines.push({ key: 'none', text: 'Aún no se envía', tone: 'muted' });
  }

  if (row?.app_pending_prepared_at && status !== 'CUENTA_ACTIVADA') {
    lines.push({
      key: 'pending',
      text: `Mensaje preparado ${formatDateTime(row.app_pending_prepared_at)} · sin confirmar`,
      tone: 'sky'
    });
  }

  return (
    <div className="aa-status">
      <AppAccessChip status={status} />
      {lines.map((line) => (
        <span
          key={line.key}
          className={`aa-status__line ${line.tone ? `aa-status__line--${line.tone}` : ''} ${line.clamp ? 'aa-status__line--clamp' : ''}`}
          title={line.clamp ? line.text : undefined}
        >
          {line.text}
        </span>
      ))}
      {attempts > 1 && <span className="aa-status__line aa-status__line--muted">{attempts} intentos</span>}
    </div>
  );
};

/** Leyenda de los estados (debajo de la tabla de clientes) */
export const AppAccessLegend = ({ className = '' }) => (
  <div className={`aa-legend ${className}`}>
    <span className="aa-legend__title">
      <UiIcon name="info" size={16} />
      Estados de acceso a la App:
    </span>
    {APP_STATUS_OPTIONS.map((option) => (
      <span key={option.value} className="aa-legend__item" title={option.description}>
        <AppAccessChip status={option.value} size="sm" />
      </span>
    ))}
  </div>
);

export default AppAccessStatus;
