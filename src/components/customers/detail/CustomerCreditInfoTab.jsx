import { PaymentBehaviorBadge } from '../PaymentBehaviorBadge';
import { CollectionRiskCard } from '../CollectionRiskStatus';
import { DonutChart, STATUS_COLORS, SERIES_COLORS } from '../../reports/ReportCharts';
import {
  PAYMENT_BEHAVIORS,
  formatCurrency,
  formatDay,
  formatNumber
} from '../../../utils/customerProfile';

const SheetRow = ({ label, children, strong }) => (
  <div className={`cd-sheet-row ${strong ? 'cd-sheet-row--strong' : ''}`}>
    <span>{label}</span>
    <span>{children}</span>
  </div>
);

/**
 * Pestaña "Información de Crédito": ficha de crédito, uso del límite,
 * puntualidad real (por vencimiento de cada crédito) y calificación.
 */
export const CustomerCreditInfoTab = ({ profile, canEdit, onEdit, onRiskCleared }) => {
  const { credit } = profile;
  const { summary, suggestion } = credit;
  const isCredit = credit.payment_condition === 'CREDITO';
  const usage = credit.usage_percent ?? 0;
  const usageTone = usage >= 90 ? 'critical' : usage >= 70 ? 'warning' : 'good';
  const notOverdueOpen = summary.open_count - summary.overdue_count;

  const donutData = [
    { key: 'on_time', label: 'Pagados a tiempo', icon: '✅', value: summary.paid_on_time_count, color: STATUS_COLORS.good },
    { key: 'late', label: 'Pagados con retraso', icon: '🕒', value: summary.paid_late_count, color: STATUS_COLORS.serious },
    { key: 'not_due', label: 'Pendientes por vencer', icon: '📅', value: notOverdueOpen, color: SERIES_COLORS[0] },
    { key: 'overdue', label: 'Vencidos sin pagar', icon: '⚠️', value: summary.overdue_count, color: STATUS_COLORS.critical }
  ];

  return (
    <div className="cd-grid cd-grid--credit">
      {/* Ficha de crédito */}
      <section className="cd-card cd-sheet">
        <h3 className="cd-card-title">🧾 Ficha de Crédito</h3>
        <SheetRow label="Condición">
          <span className={`cp-condition cp-condition--${isCredit ? 'credit' : 'cash'}`}>{isCredit ? 'Crédito' : 'Contado'}</span>
        </SheetRow>
        <SheetRow label="Límite">{isCredit ? formatCurrency(credit.credit_limit) : 'No aplica'}</SheetRow>
        <SheetRow label="Crédito autorizado">{isCredit ? `${credit.credit_days} días` : 'No aplica'}</SheetRow>
        <SheetRow label="Deuda actual" strong>
          <span className={credit.pending_debt > 0 ? 'cp-debt' : 'cp-debt cp-debt--zero'}>{formatCurrency(credit.pending_debt)}</span>
        </SheetRow>
        <SheetRow label="Deuda vencida">
          <span className={credit.overdue_debt > 0 ? 'cp-debt' : 'cp-muted'}>{formatCurrency(credit.overdue_debt)}</span>
        </SheetRow>
        {isCredit && (
          <SheetRow label="Crédito disponible">
            {credit.credit_blocked ? <span className="cp-debt">S/ 0.00 · bloqueado por riesgo</span> : formatCurrency(credit.available_credit)}
          </SheetRow>
        )}
        {summary.next_due_date && <SheetRow label="Próximo vencimiento">📅 {formatDay(summary.next_due_date)}</SheetRow>}

        {isCredit && (
          <div className="cd-meter">
            <div className="cd-meter-head">
              <span>Uso del límite</span>
              <strong>{formatNumber(usage, 1)}%</strong>
            </div>
            <div className="cd-meter-track">
              <div className={`cd-meter-fill cd-meter-fill--${usageTone}`} style={{ width: `${Math.min(usage, 100)}%` }} />
            </div>
          </div>
        )}
      </section>

      {/* Calificación */}
      <section className="cd-card">
        <h3 className="cd-card-title">⭐ Comportamiento de Pago</h3>
        <div className="cd-behavior-current">
          <span className="cd-field-label">Calificación vigente</span>
          <PaymentBehaviorBadge behavior={credit.payment_behavior} />
          <p className="cd-behavior-desc">{PAYMENT_BEHAVIORS[credit.payment_behavior]?.description}</p>
        </div>
        <div className="cd-behavior-suggestion">
          <span className="cd-field-label">Según su historial de créditos</span>
          <PaymentBehaviorBadge behavior={suggestion.behavior} size="sm" />
          <p className="cd-behavior-desc">{suggestion.reason}</p>
        </div>
        {canEdit && suggestion.behavior !== credit.payment_behavior && (
          <button type="button" className="cp-btn cp-btn--outline cp-btn--block" onClick={onEdit}>
            ✏️ Revisar calificación
          </button>
        )}
        {!canEdit && <p className="cp-picker-note">🔒 Solo Gerencia puede modificar la calificación.</p>}
      </section>

      {/* Riesgo de cobranza: motivo y cómo salir */}
      <CollectionRiskCard
        customerId={profile.customer.id}
        risk={credit.risk}
        canClear={canEdit}
        onCleared={onRiskCleared}
      />

      {/* Indicadores de puntualidad */}
      <section className="cd-card cd-card--span">
        <h3 className="cd-card-title">⏱️ Puntualidad de Pago</h3>
        <p className="cd-card-subtitle">
          Cada crédito vence a los días autorizados desde la fecha del pedido; los pagos se aplican a los créditos más antiguos primero.
        </p>
        <div className="cd-mini-kpis">
          <div className="cd-mini-kpi cd-mini-kpi--good"><span>✅ Veces que pagó puntual</span><strong>{summary.paid_on_time_count}</strong></div>
          <div className="cd-mini-kpi cd-mini-kpi--serious"><span>🕒 Veces que pagó con retraso</span><strong>{summary.paid_late_count}</strong></div>
          <div className="cd-mini-kpi"><span>⏳ Días promedio de retraso</span><strong>{formatNumber(summary.avg_days_late, 1)}</strong></div>
          <div className="cd-mini-kpi"><span>📆 Días promedio para pagar</span><strong>{formatNumber(summary.avg_days_to_pay, 1)}</strong></div>
          <div className="cd-mini-kpi"><span>🎯 Puntualidad</span><strong>{summary.on_time_rate === null ? '—' : `${formatNumber(summary.on_time_rate, 1)}%`}</strong></div>
          <div className="cd-mini-kpi cd-mini-kpi--critical"><span>⚠️ Mayor atraso vigente</span><strong>{summary.max_days_overdue} días</strong></div>
        </div>
        {summary.credits_count > 0 ? (
          <DonutChart data={donutData} centerValue={summary.credits_count} centerLabel="créditos" />
        ) : (
          <div className="rc-empty">Este cliente aún no tiene créditos registrados.</div>
        )}
      </section>
    </div>
  );
};
