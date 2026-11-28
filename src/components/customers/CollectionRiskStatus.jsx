import { useState } from 'react';
import { creditRiskService } from '../../services/creditRiskService';
import { formatDate } from '../../utils/customerProfile';
import '../../styles/components/purchaseHabits.css';

// ============================================================
// ESTADO DEL RIESGO DE COBRANZA DE UN CLIENTE
// Motivo, desde cuándo, origen (automático/manual), avance de las
// condiciones para salir y "Quitar riesgo" manual (solo Gerencia).
// Datos: profile.credit.risk (vista 360) o GET /credit-risk/customers.
// ============================================================

export const RISK_SOURCE_LABELS = {
  AUTO: 'Automático (reglas)',
  MANUAL: 'Manual (Gerencia)'
};

/**
 * Condiciones para salir del riesgo con su avance.
 */
export const RiskProgress = ({ progress, source }) => {
  if (!progress) return null;
  if (source !== 'AUTO') {
    return <p className="rk-note">Marcado manualmente: solo se quita manualmente.</p>;
  }
  if (!progress.automatic) {
    return <p className="rk-note">La liberación automática está desactivada en las reglas.</p>;
  }
  return (
    <ul className="rk-conditions">
      {progress.conditions.map((condition) => (
        <li key={condition.key} className={condition.met ? 'rk-conditions__item--met' : ''}>
          <span aria-hidden="true">{condition.met ? '✓' : '○'}</span>
          <span className="rk-conditions__label">{condition.label}</span>
          <span className="rk-conditions__detail">{condition.detail}</span>
        </li>
      ))}
    </ul>
  );
};

/**
 * Botón "Quitar riesgo" con motivo opcional.
 */
export const ClearRiskButton = ({ customerId, onCleared, block = false }) => {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      await creditRiskService.clearCustomer(customerId, notes.trim());
      setOpen(false);
      setNotes('');
      onCleared?.();
    } catch (err) {
      setError(err.message || 'No se pudo quitar el riesgo');
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button type="button" className={`rk-btn ${block ? 'rk-btn--block' : ''}`} onClick={() => setOpen(true)}>
        Quitar riesgo
      </button>
    );
  }

  return (
    <div className="rk-clear">
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={200}
        rows={2}
        placeholder="Motivo (opcional): p. ej. canceló su deuda, acuerdo de pago…"
      />
      <p className="rk-note">
        Pasará a la calificación que sugiere su historial y no se volverá a marcar automáticamente durante el periodo de gracia.
      </p>
      {error && <p className="rk-error">{error}</p>}
      <div className="rk-clear__actions">
        <button type="button" className="rk-btn rk-btn--ghost" onClick={() => setOpen(false)} disabled={saving}>Cancelar</button>
        <button type="button" className="rk-btn" onClick={submit} disabled={saving}>
          {saving ? 'Quitando…' : 'Confirmar'}
        </button>
      </div>
    </div>
  );
};

/**
 * Tarjeta completa para la vista 360 (pestaña Crédito).
 */
export const CollectionRiskCard = ({ customerId, risk, canClear, onCleared }) => {
  if (!risk?.is_risk) return null;
  return (
    <section className="cd-card rk-card">
      <h3 className="cd-card-title">🔴 Riesgo de Cobranza</h3>
      <p className="rk-card__lead">El crédito está bloqueado: los pedidos deben pagarse en la entrega.</p>
      <dl className="rk-facts">
        <div><dt>Motivo</dt><dd>{risk.risk_reason || '—'}</dd></div>
        <div><dt>Desde</dt><dd>{risk.risk_since ? formatDate(risk.risk_since) : '—'}</dd></div>
        <div><dt>Origen</dt><dd>{RISK_SOURCE_LABELS[risk.risk_source] || '—'}</dd></div>
      </dl>
      <span className="rk-subtitle">Para salir del riesgo</span>
      <RiskProgress progress={risk.progress} source={risk.risk_source} />
      {canClear && <ClearRiskButton customerId={customerId} onCleared={onCleared} block />}
    </section>
  );
};
