import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { customerService } from '../../../services/customerService';
import { PaymentBehaviorBadge } from '../PaymentBehaviorBadge';
import { KpiCard } from '../../reports/ReportCharts';
import {
  PAYMENT_METHOD_LABELS,
  formatCurrency,
  formatDate,
  formatDay,
  formatTime
} from '../../../utils/customerProfile';

const ORIGIN_LABELS = {
  VENTA_CREDITO: 'Venta a crédito',
  PAGO_MIXTO: 'Parte a crédito (pago mixto)',
  AJUSTE_MANUAL: 'Ajuste manual',
  PAGO_PARCIAL: 'Pago parcial',
  PAGO_TOTAL: 'Pago total'
};

const STATUS_FILTERS = [
  { value: 'ALL', label: 'Todos' },
  { value: 'OPEN', label: 'Pendientes' },
  { value: 'OVERDUE', label: 'Vencidos' },
  { value: 'PAID', label: 'Pagados' }
];

const Punctuality = ({ charge }) => {
  if (charge.punctuality === 'PUNTUAL') return <span className="cd-tag cd-tag--good">✅ Puntual</span>;
  if (charge.punctuality === 'CON_RETRASO') return <span className="cd-tag cd-tag--serious">🕒 {charge.days_late} día(s) de retraso</span>;
  if (charge.punctuality === 'VENCIDO') return <span className="cd-tag cd-tag--critical">⚠️ Vencido hace {charge.days_overdue} día(s)</span>;
  return <span className="cd-tag cd-tag--info">📅 Vence en {charge.days_to_due} día(s)</span>;
};

const ChargeStatus = ({ status }) => {
  const map = { PAGADO: ['good', 'Pagado'], PARCIAL: ['warning', 'Parcial'], PENDIENTE: ['critical', 'Pendiente'] };
  const [tone, label] = map[status] || ['info', status];
  return <span className={`cd-tag cd-tag--${tone}`}>{label}</span>;
};

/**
 * Pestaña "Créditos": cada crédito por pedido con su vencimiento y estado,
 * y los pagos registrados con a qué créditos se aplicaron.
 */
export const CustomerCreditsTab = ({ customerId, refreshKey }) => {
  const [ledger, setLedger] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState('charges');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    setLedger(null);
    customerService.getCreditLedger(customerId)
      .then((response) => setLedger(response.data))
      .catch((err) => setError(err.message || 'No se pudo cargar los créditos'));
  }, [customerId, refreshKey]);

  const charges = useMemo(() => {
    if (!ledger) return [];
    return ledger.charges.filter((c) => {
      if (statusFilter === 'OPEN') return c.status !== 'PAGADO';
      if (statusFilter === 'OVERDUE') return c.punctuality === 'VENCIDO';
      if (statusFilter === 'PAID') return c.status === 'PAGADO';
      return true;
    });
  }, [ledger, statusFilter]);

  if (error) return <div className="cp-alert cp-alert--danger">⚠️ {error}</div>;
  if (!ledger) return <div className="cp-loading"><span className="cp-spinner" /> Cargando créditos...</div>;

  const { summary } = ledger;

  return (
    <div className="cd-stack">
      <div className="cd-kpis">
        <KpiCard icon="🧾" tone="info" label="Créditos otorgados" value={formatCurrency(summary.total_charged)} hint={`${summary.credits_count} crédito(s)`} />
        <KpiCard icon="💵" tone="good" label="Pagado" value={formatCurrency(summary.total_paid)} hint={`${summary.paid_count} crédito(s) cancelados`} />
        <KpiCard icon="⏳" tone="warning" label="Pendiente" value={formatCurrency(summary.pending_amount)} hint={`${summary.open_count} crédito(s) abiertos`} />
        <KpiCard icon="⚠️" tone="critical" label="Vencido" value={formatCurrency(summary.overdue_amount)} hint={`${summary.overdue_count} crédito(s) vencidos`} />
      </div>

      <div className="cd-toolbar">
        <div className="cd-segmented">
          <button type="button" className={view === 'charges' ? 'is-active' : ''} onClick={() => setView('charges')}>
            Créditos por pedido ({ledger.charges.length})
          </button>
          <button type="button" className={view === 'payments' ? 'is-active' : ''} onClick={() => setView('payments')}>
            Pagos registrados ({ledger.payments.length})
          </button>
        </div>
        {view === 'charges' && (
          <div className="cd-chips">
            {STATUS_FILTERS.map((f) => (
              <button key={f.value} type="button" className={`cd-chip-btn ${statusFilter === f.value ? 'is-active' : ''}`} onClick={() => setStatusFilter(f.value)}>
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === 'charges' ? (
        <div className="cd-table-wrap">
          <table className="cd-table">
            <thead>
              <tr>
                <th>Pedido / Origen</th>
                <th>Fecha del crédito</th>
                <th>Días</th>
                <th>Vence</th>
                <th className="cp-num">Monto</th>
                <th className="cp-num">Pagado</th>
                <th className="cp-num">Pendiente</th>
                <th>Estado</th>
                <th>Puntualidad</th>
              </tr>
            </thead>
            <tbody>
              {charges.length === 0 && (
                <tr><td colSpan={9} className="cd-table-empty">No hay créditos con este filtro.</td></tr>
              )}
              {charges.map((charge) => (
                <tr key={charge.id}>
                  <td>
                    {charge.order_id
                      ? <Link to={`/orders/${charge.order_id}`} className="cd-link">🧾 {charge.order_number}</Link>
                      : <span>{ORIGIN_LABELS[charge.origin] || charge.origin}</span>}
                    <span className="cp-cell-sub">{ORIGIN_LABELS[charge.origin] || charge.origin}</span>
                  </td>
                  <td>{formatDate(charge.date)}<span className="cp-cell-sub">{formatTime(charge.date)}</span></td>
                  <td>{charge.credit_days ?? '—'}</td>
                  <td><strong>{formatDay(charge.due_date)}</strong></td>
                  <td className="cp-num">{formatCurrency(charge.amount)}</td>
                  <td className="cp-num">{formatCurrency(charge.paid_amount)}</td>
                  <td className="cp-num"><strong>{formatCurrency(charge.pending_amount)}</strong></td>
                  <td><ChargeStatus status={charge.status} /></td>
                  <td>
                    <Punctuality charge={charge} />
                    {charge.paid_at && <span className="cp-cell-sub">Cancelado el {formatDate(charge.paid_at)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cd-table-wrap">
          <table className="cd-table">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Tipo</th>
                <th className="cp-num">Monto</th>
                <th>Método</th>
                <th>Aplicado a</th>
                <th>Cobrado por</th>
                <th>Calificación registrada</th>
                <th className="cp-num">Deuda después</th>
              </tr>
            </thead>
            <tbody>
              {ledger.payments.length === 0 && (
                <tr><td colSpan={8} className="cd-table-empty">Este cliente no tiene pagos de crédito registrados.</td></tr>
              )}
              {ledger.payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{formatDate(payment.date_time_registration)}<span className="cp-cell-sub">{formatTime(payment.date_time_registration)}</span></td>
                  <td>{ORIGIN_LABELS[payment.origin] || payment.origin}</td>
                  <td className="cp-num"><strong className="cd-amount--in">- {formatCurrency(payment.amount)}</strong></td>
                  <td>{PAYMENT_METHOD_LABELS[payment.payment_method] || payment.payment_method || '—'}</td>
                  <td>
                    {payment.applied_to.length === 0 && <span className="cp-muted">—</span>}
                    {payment.applied_to.map((applied) => (
                      <span key={applied.charge_id} className="cp-cell-sub">
                        {applied.order_number || 'Crédito'} · {formatCurrency(applied.amount)}
                      </span>
                    ))}
                  </td>
                  <td>{payment.collected_by_name || payment.registered_by_name || '—'}</td>
                  <td>{payment.payment_behavior ? <PaymentBehaviorBadge behavior={payment.payment_behavior} size="sm" short /> : <span className="cp-muted">—</span>}</td>
                  <td className="cp-num">{formatCurrency(payment.new_debt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
