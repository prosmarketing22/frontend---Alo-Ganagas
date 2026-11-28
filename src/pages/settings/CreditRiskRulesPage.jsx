// ============================================================
// REGLAS DE RIESGO DE COBRANZA (solo GERENTE)
// - Cuándo un cliente pasa automáticamente a "Riesgo de cobranza"
// - Cuándo sale automáticamente
// - Periodo de gracia tras quitarlo manualmente
// El riesgo bloquea el crédito en todo el aplicativo (registro de pedido,
// app del cliente y entrega), aunque el cliente tenga límite configurado.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { creditRiskService } from '../../services/creditRiskService';
import { RiskProgress, ClearRiskButton, RISK_SOURCE_LABELS } from '../../components/customers/CollectionRiskStatus';
import { CustomerAddress } from '../../components/common/CustomerIdentity';
import { formatCurrency, formatDate, formatDateTime, PAYMENT_BEHAVIORS } from '../../utils/customerProfile';
import '../../styles/components/catalogs.css';
import '../../styles/components/purchaseHabits.css';
import './CreditRiskRulesPage.css';

const RULE_FIELDS = [
  'auto_flag_enabled', 'overdue_rule_enabled', 'overdue_days', 'overdue_min_amount',
  'late_rule_enabled', 'late_count', 'late_min_days', 'late_window_days',
  'auto_clear_enabled', 'clear_paid_orders', 'clear_min_days', 'manual_grace_days'
];

const pickRules = (settings) => RULE_FIELDS.reduce((acc, key) => ({ ...acc, [key]: settings?.[key] }), {});

const Toggle = ({ checked, onChange, label }) => (
  <label className="cr-toggle">
    <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} />
    <span className="cr-toggle__track" aria-hidden="true"><span className="cr-toggle__thumb" /></span>
    <span className="cr-toggle__label">{label}</span>
  </label>
);

const NumberInput = ({ value, onChange, min, max, step = 1, prefix, disabled }) => (
  <span className={`cr-num ${disabled ? 'cr-num--disabled' : ''}`}>
    {prefix && <span className="cr-num__prefix">{prefix}</span>}
    <input
      type="number"
      value={value ?? ''}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
    />
  </span>
);

export const CreditRiskRulesPage = () => {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [defaults, setDefaults] = useState(null);
  const [limits, setLimits] = useState({});
  const [lastRunAt, setLastRunAt] = useState(null);
  const [riskCustomers, setRiskCustomers] = useState([]);
  const [preview, setPreview] = useState({ loading: false, data: null, error: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState(null);
  const previewRequest = useRef(0);

  const loadRiskCustomers = useCallback(async () => {
    try {
      const response = await creditRiskService.getRiskCustomers();
      setRiskCustomers(response.data?.customers || []);
    } catch {
      setRiskCustomers([]);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await creditRiskService.getSettings();
      const rules = pickRules(response.data.settings);
      setForm(rules);
      setSaved(rules);
      setDefaults(pickRules(response.data.defaults));
      setLimits(response.data.limits || {});
      setLastRunAt(response.data.settings.last_run_at);
      await loadRiskCustomers();
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudieron cargar las reglas' });
    } finally {
      setLoading(false);
    }
  }, [loadRiskCustomers]);

  useEffect(() => { load(); }, [load]);

  const isDirty = useMemo(() => form && saved && JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);

  // Vista previa en vivo (con las reglas del formulario, sin guardar)
  useEffect(() => {
    if (!form) return undefined;
    const requestId = ++previewRequest.current;
    setPreview((prev) => ({ ...prev, loading: true, error: null }));
    const timer = setTimeout(async () => {
      try {
        const response = await creditRiskService.preview(form);
        if (requestId === previewRequest.current) setPreview({ loading: false, data: response.data, error: null });
      } catch (err) {
        if (requestId === previewRequest.current) setPreview({ loading: false, data: null, error: err.message });
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [form]);

  const update = (field, value) => {
    setMessage(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const response = await creditRiskService.updateSettings(form);
      const rules = pickRules(response.data.settings);
      setForm(rules);
      setSaved(rules);
      setLastRunAt(response.data.settings.last_run_at);
      const { flagged, cleared } = response.data.result;
      setMessage({
        type: 'success',
        text: `Reglas guardadas y aplicadas. ${flagged.length} cliente(s) pasaron a riesgo y ${cleared.length} salieron.`
      });
      await loadRiskCustomers();
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudieron guardar las reglas' });
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async () => {
    setRunning(true);
    setMessage(null);
    try {
      const response = await creditRiskService.run();
      const { flagged, cleared } = response.data;
      setLastRunAt(new Date().toISOString());
      setMessage({ type: 'success', text: `Evaluación completa: ${flagged.length} marcado(s), ${cleared.length} liberado(s).` });
      await loadRiskCustomers();
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo evaluar' });
    } finally {
      setRunning(false);
    }
  };

  const range = (field) => limits[field] || [];

  if (loading || !form) {
    return (
      <div className="catalog-page cr-page">
        <div className="cr-state">{message?.text || 'Cargando reglas…'}</div>
      </div>
    );
  }

  const flagDisabled = !form.auto_flag_enabled;
  const clearDisabled = !form.auto_clear_enabled;

  return (
    <div className="catalog-page cr-page">
      <div className="catalog-header">
        <div>
          <h1 className="catalog-title">Riesgo de Cobranza</h1>
          <p className="catalog-subtitle">
            Define cuándo un cliente pasa a <strong>Riesgo de Cobranza</strong> y cuándo sale. Un cliente en riesgo
            no puede comprar a crédito (aunque tenga límite): Base y el repartidor ven la alerta y el pedido se cobra en la entrega.
          </p>
        </div>
      </div>

      <div className="cr-status">
        <div>
          <strong>🔴 {riskCustomers.length} cliente(s) en riesgo de cobranza</strong>
          <span>
            Se evalúa automáticamente cada hora, después de cada pago y de cada entrega.
            {lastRunAt && ` Última evaluación: ${formatDateTime(lastRunAt)}.`}
          </span>
        </div>
        <button type="button" className="cr-btn cr-btn--outline" onClick={handleRunNow} disabled={running || isDirty}
          title={isDirty ? 'Guarda los cambios antes de evaluar' : 'Evaluar a todos los clientes ahora'}>
          {running ? 'Evaluando…' : '⟳ Evaluar ahora'}
        </button>
      </div>

      {message && <div className={`cr-message cr-message--${message.type}`}>{message.text}</div>}

      <div className="cr-grid">
        <div className="cr-col">
          {/* ===== MARCAR ===== */}
          <section className="cr-card">
            <header className="cr-card__header">
              <h2>🚩 Marcar automáticamente</h2>
              <Toggle checked={form.auto_flag_enabled} onChange={(v) => update('auto_flag_enabled', v)} label={form.auto_flag_enabled ? 'Activo' : 'Desactivado'} />
            </header>
            <p className="cr-card__hint">Se marca si cumple <strong>cualquiera</strong> de las reglas activas.</p>

            <div className={`cr-rule ${flagDisabled || !form.overdue_rule_enabled ? 'cr-rule--off' : ''}`}>
              <Toggle checked={form.overdue_rule_enabled} onChange={(v) => update('overdue_rule_enabled', v)} label="Deuda vencida" />
              <p className="cr-sentence">
                Tiene deuda vencida hace
                <NumberInput value={form.overdue_days} onChange={(v) => update('overdue_days', v)} min={range('overdue_days')[0]} max={range('overdue_days')[1]} disabled={flagDisabled || !form.overdue_rule_enabled} />
                días o más, por un monto vencido de al menos
                <NumberInput value={form.overdue_min_amount} prefix="S/" step={0.5} onChange={(v) => update('overdue_min_amount', v)} min={0} disabled={flagDisabled || !form.overdue_rule_enabled} />
              </p>
              <p className="cr-example">Ej.: con 30 días, un crédito que venció el 1 de mayo lo marca el 31 de mayo si sigue sin pagarse.</p>
            </div>

            <div className={`cr-rule ${flagDisabled || !form.late_rule_enabled ? 'cr-rule--off' : ''}`}>
              <Toggle checked={form.late_rule_enabled} onChange={(v) => update('late_rule_enabled', v)} label="Atrasos recurrentes" />
              <p className="cr-sentence">
                Tiene
                <NumberInput value={form.late_count} onChange={(v) => update('late_count', v)} min={range('late_count')[0]} max={range('late_count')[1]} disabled={flagDisabled || !form.late_rule_enabled} />
                o más créditos pagados (o pendientes) con
                <NumberInput value={form.late_min_days} onChange={(v) => update('late_min_days', v)} min={range('late_min_days')[0]} max={range('late_min_days')[1]} disabled={flagDisabled || !form.late_rule_enabled} />
                días de atraso o más en los últimos
                <NumberInput value={form.late_window_days} onChange={(v) => update('late_window_days', v)} min={0} max={range('late_window_days')[1]} disabled={flagDisabled || !form.late_rule_enabled} />
                días
              </p>
              <p className="cr-example">Detecta al cliente que siempre termina pagando, pero tarde. Usa 0 días para revisar todo su historial.</p>
            </div>
          </section>

          {/* ===== QUITAR ===== */}
          <section className="cr-card">
            <header className="cr-card__header">
              <h2>✅ Quitar automáticamente</h2>
              <Toggle checked={form.auto_clear_enabled} onChange={(v) => update('auto_clear_enabled', v)} label={form.auto_clear_enabled ? 'Activo' : 'Desactivado'} />
            </header>
            <p className="cr-card__hint">
              Solo para clientes marcados por estas reglas (los marcados a mano solo se quitan a mano).
              Deben cumplirse <strong>todas</strong> las condiciones:
            </p>
            <ul className={`cr-conditions ${clearDisabled ? 'cr-rule--off' : ''}`}>
              <li>
                <span className="cr-conditions__check">✓</span>
                <span>No tiene deuda vencida <em>(siempre obligatorio)</em></span>
              </li>
              <li>
                <span className="cr-conditions__check">✓</span>
                <span className="cr-sentence">
                  Recibió al menos
                  <NumberInput value={form.clear_paid_orders} onChange={(v) => update('clear_paid_orders', v)} min={0} max={range('clear_paid_orders')[1]} disabled={clearDisabled} />
                  pedidos pagados en la entrega (sin crédito) desde que fue marcado
                </span>
              </li>
              <li>
                <span className="cr-conditions__check">✓</span>
                <span className="cr-sentence">
                  Lleva al menos
                  <NumberInput value={form.clear_min_days} onChange={(v) => update('clear_min_days', v)} min={0} max={range('clear_min_days')[1]} disabled={clearDisabled} />
                  días en observación
                </span>
              </li>
            </ul>
            <p className="cr-example">
              Mientras está en riesgo no puede generar nuevos créditos, por eso su recuperación se mide con pedidos pagados al contado. Usa 0 para no exigir una condición.
            </p>
          </section>

          {/* ===== MANUAL ===== */}
          <section className="cr-card">
            <header className="cr-card__header">
              <h2>✋ Al quitarlo manualmente</h2>
            </header>
            <p className="cr-sentence">
              No volver a marcarlo automáticamente durante
              <NumberInput value={form.manual_grace_days} onChange={(v) => update('manual_grace_days', v)} min={0} max={range('manual_grace_days')[1]} />
              días
            </p>
            <p className="cr-example">
              Útil cuando Gerencia llega a un acuerdo de pago: evita que el sistema lo vuelva a marcar al día siguiente por la misma deuda.
              Se quita desde esta página o desde la ficha del cliente (pestaña Crédito).
            </p>
          </section>

          <div className="cr-actions">
            <button type="button" className="cr-btn cr-btn--ghost" onClick={() => { setMessage(null); setForm(defaults); }} disabled={saving}>
              Valores sugeridos
            </button>
            <button type="button" className="cr-btn cr-btn--ghost" onClick={() => { setMessage(null); setForm(saved); }} disabled={!isDirty || saving}>
              Descartar cambios
            </button>
            <button type="button" className="cr-btn cr-btn--primary" onClick={handleSave} disabled={!isDirty || saving}>
              {saving ? 'Guardando…' : 'Guardar y aplicar'}
            </button>
          </div>
        </div>

        <div className="cr-col">
          {/* ===== VISTA PREVIA ===== */}
          <section className={`cr-card cr-preview ${preview.loading ? 'cr-preview--loading' : ''}`}>
            <header className="cr-card__header">
              <h2>👁️ {isDirty ? 'Así quedaría con estos cambios' : 'Qué cambiaría hoy'}</h2>
              {isDirty && <span className="cr-badge">Sin guardar</span>}
            </header>
            {preview.error && <p className="cr-message cr-message--error">{preview.error}</p>}
            {preview.data && (
              preview.data.flagged.length === 0 && preview.data.cleared.length === 0 ? (
                <p className="cr-empty">Con estas reglas ningún cliente cambia hoy.</p>
              ) : (
                <>
                  {preview.data.flagged.length > 0 && (
                    <div className="cr-preview__group">
                      <span className="cr-preview__title cr-preview__title--red">Pasarían a riesgo ({preview.data.flagged.length})</span>
                      <ul>
                        {preview.data.flagged.map((c) => (
                          <li key={c.id}>
                            <Link to={`/customers/${c.id}?tab=credit`} className="cd-link">{c.full_name}</Link>
                            <span>{c.reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {preview.data.cleared.length > 0 && (
                    <div className="cr-preview__group">
                      <span className="cr-preview__title cr-preview__title--green">Saldrían del riesgo ({preview.data.cleared.length})</span>
                      <ul>
                        {preview.data.cleared.map((c) => (
                          <li key={c.id}>
                            <Link to={`/customers/${c.id}?tab=credit`} className="cd-link">{c.full_name}</Link>
                            <span>Pasaría a {PAYMENT_BEHAVIORS[c.next_behavior]?.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )
            )}
            <p className="cr-example">Evaluados: {preview.data?.evaluated ?? '…'} clientes con historial de crédito.</p>
          </section>

          {/* ===== CLIENTES EN RIESGO ===== */}
          <section className="cr-card">
            <header className="cr-card__header">
              <h2>🔴 Clientes en riesgo ({riskCustomers.length})</h2>
            </header>
            {riskCustomers.length === 0 ? (
              <p className="cr-empty">No hay clientes en riesgo de cobranza.</p>
            ) : (
              <ul className="cr-customers">
                {riskCustomers.map((c) => (
                  <li key={c.id} className="cr-customer">
                    <CustomerAddress address={c.address} district={c.district} />
                    <div className="cr-customer__head">
                      <Link to={`/customers/${c.id}?tab=credit`} className="cd-link">{c.full_name}</Link>
                      <span className={`cr-source cr-source--${(c.risk_source || 'MANUAL').toLowerCase()}`}>
                        {RISK_SOURCE_LABELS[c.risk_source] || 'Manual'}
                      </span>
                    </div>
                    <span className="cr-customer__reason">{c.risk_reason}</span>
                    <div className="cr-customer__facts">
                      <span>Desde <strong>{c.risk_since ? formatDate(c.risk_since) : '—'}</strong></span>
                      <span>Deuda <strong>{formatCurrency(c.pending_debt)}</strong></span>
                      <span>Vencido <strong className={c.overdue_amount > 0 ? 'pb-text--red' : ''}>{formatCurrency(c.overdue_amount)}</strong></span>
                    </div>
                    <RiskProgress progress={c.progress} source={c.risk_source} />
                    <ClearRiskButton customerId={c.id} onCleared={loadRiskCustomers} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
