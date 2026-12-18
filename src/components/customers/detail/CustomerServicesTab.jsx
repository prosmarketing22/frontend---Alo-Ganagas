import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeServiceService } from '../../../services/homeServiceService';
import { KpiCard } from '../../reports/ReportCharts';
import { StatusBadge } from '../../ui';
import { PhotoStrip } from '../../homeServices/PhotoStrip';
import {
  PAYMENT_STATUS,
  formatDateTime,
  formatSoles,
  kindLabel,
  kitchenText,
  workText,
  serviceWhen,
  statusLabel,
  statusTone
} from '../../../utils/homeServiceLabels';

/**
 * Pestaña "Historial de Servicios" de la ficha 360: lavados de cocina del cliente con fecha,
 * tipo, precio cobrado, trabajador, estado y fotos del antes y después.
 */
export const CustomerServicesTab = ({ customerId }) => {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    let active = true;
    homeServiceService.getCustomerHistory(customerId)
      .then((response) => { if (active) setResult(response.data); })
      .catch((err) => { if (active) setError(err.message || 'No se pudo cargar el historial de servicios'); });
    return () => { active = false; };
  }, [customerId]);

  if (error) return <div className="cp-alert cp-alert--danger">⚠️ {error}</div>;

  const totals = result?.totals;

  return (
    <div className="cd-stack">
      <div className="cd-kpis">
        <KpiCard icon="🧽" tone="info" label="Servicios solicitados" value={totals ? totals.total : '—'} hint={totals?.open ? `${totals.open} en curso` : undefined} />
        <KpiCard icon="✅" tone="good" label="Finalizados" value={totals ? totals.finished : '—'} />
        <KpiCard icon="💰" tone="violet" label="Monto de servicios" value={totals ? formatSoles(totals.billed) : '—'} hint={totals ? `Pagado ${formatSoles(totals.paid)}` : undefined} />
      </div>

      <div className="cd-table-wrap">
        <table className="cd-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Fecha del servicio</th>
              <th>Tipo de servicio</th>
              <th className="cp-num">Precio</th>
              <th>Trabajador</th>
              <th>Estado</th>
              <th>Fotos</th>
            </tr>
          </thead>
          <tbody>
            {!result && <tr><td colSpan={7}><div className="cp-loading"><span className="cp-spinner" /> Cargando servicios...</div></td></tr>}
            {result && result.data.length === 0 && (
              <tr><td colSpan={7} className="cd-table-empty">El cliente aún no ha solicitado servicios a domicilio.</td></tr>
            )}
            {result?.data.map((r) => {
              const payment = r.status === 'FINALIZADO' ? PAYMENT_STATUS[r.payment_status] : null;
              const photoCount = (r.before_photos?.length || 0) + (r.after_photos?.length || 0);
              const isOpen = expanded === r.id;
              return [
                <tr key={r.id}>
                  <td>
                    <Link to={`/home-services?id=${r.id}`} className="cd-link">{r.service_kind === 'MANTENIMIENTO_REPARACION' ? '🔧' : '🧽'} {r.code}</Link>
                    <span className="cp-cell-sub">Registrado {formatDateTime(r.date_time_registration)}</span>
                  </td>
                  <td>
                    {r.status === 'FINALIZADO' ? formatDateTime(r.finished_at) : serviceWhen(r)}
                    {r.status !== 'FINALIZADO' && <span className="cp-cell-sub">{r.scheduled_date ? 'Programado' : 'Fecha deseada'}</span>}
                  </td>
                  <td>
                    {workText(r)}
                    <span className="cp-cell-sub">{kindLabel(r.service_kind)}{r.kitchen_type_label ? ` · ${kitchenText(r)}` : ''}</span>
                  </td>
                  <td className="cp-num">
                    <strong>{r.final_price !== null ? formatSoles(r.final_price) : 'Por cotizar'}</strong>
                    {payment && <span className="cp-cell-sub">{payment.label}{r.amount_paid > 0 ? ` · ${formatSoles(r.amount_paid)}` : ''}</span>}
                  </td>
                  <td>{r.worker_name || <span className="cp-muted">—</span>}</td>
                  <td>
                    <StatusBadge tone={statusTone(r.status)} size="sm">{statusLabel(r.status)}</StatusBadge>
                    {r.status === 'CANCELADO' && r.cancel_reason && <span className="cp-cell-sub">{r.cancel_reason}</span>}
                  </td>
                  <td>
                    {photoCount > 0 ? (
                      <button type="button" className="customers-pagination-btn" onClick={() => setExpanded(isOpen ? null : r.id)}>
                        {isOpen ? 'Ocultar' : `Ver ${photoCount} foto${photoCount === 1 ? '' : 's'}`}
                      </button>
                    ) : <span className="cp-muted">—</span>}
                  </td>
                </tr>,
                isOpen && (
                  <tr key={`${r.id}-photos`} className="ui-no-row-hover">
                    <td colSpan={7}>
                      <div className="cd-service-photos">
                        {r.before_photos?.length > 0 && <PhotoStrip label="Antes" photos={r.before_photos} title={`Antes ${r.code}`} />}
                        {r.after_photos?.length > 0 && <PhotoStrip label="Después" tone="green" photos={r.after_photos} title={`Después ${r.code}`} />}
                      </div>
                    </td>
                  </tr>
                )
              ];
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CustomerServicesTab;
