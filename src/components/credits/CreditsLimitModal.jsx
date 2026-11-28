import { useState } from 'react';
import { customerService } from '../../services/customerService';
import { DEFAULT_CREDIT_DAYS, MAX_CREDIT_DAYS } from '../../utils/customerProfile';

export const CreditsLimitModal = ({ customer, onSubmit, onClose }) => {
  const [creditLimit, setCreditLimit] = useState(
    parseFloat(customer.credit_limit) || 0
  );
  const [creditDays, setCreditDays] = useState(customer.credit_days || DEFAULT_CREDIT_DAYS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const formatCurrency = (value) => {
    const num = parseFloat(value) || 0;
    return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (creditLimit < 0) {
      setError('El límite de crédito no puede ser negativo');
      return;
    }

    const currentDebt = parseFloat(customer.pending_debt) || 0;
    if (creditLimit < currentDebt && creditLimit > 0) {
      setError(`El límite no puede ser menor a la deuda actual (${formatCurrency(currentDebt)})`);
      return;
    }

    if (creditLimit > 0 && !(Number.isInteger(creditDays) && creditDays >= 1 && creditDays <= MAX_CREDIT_DAYS)) {
      setError(`Ingrese los días de crédito autorizados (1 a ${MAX_CREDIT_DAYS})`);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Sin límite = contado: el backend deja los días de crédito en 0
      await customerService.update(customer.id, {
        credit_limit: creditLimit,
        ...(creditLimit > 0 ? { credit_days: creditDays } : {})
      });
      onSubmit();
    } catch (err) {
      setError(err.message || 'Error al actualizar el límite de crédito');
    } finally {
      setLoading(false);
    }
  };

  const currentDebt = parseFloat(customer.pending_debt) || 0;
  const currentLimit = parseFloat(customer.credit_limit) || 0;

  return (
    <div className="credits-modal-overlay" onClick={onClose}>
      <div className="credits-modal" onClick={(e) => e.stopPropagation()}>
        <div className="credits-modal-header">
          <h2 className="credits-modal-title">
            💳 Configurar Límite de Crédito
          </h2>
          <button className="credits-modal-close" onClick={onClose}>×</button>
        </div>

        <div className="credits-modal-body">
          <div className="credits-customer-info">
            <div className="credits-customer-info-row">
              <span className="credits-customer-info-label">Cliente:</span>
              <span className="credits-customer-info-value">
                {customer.full_name}
              </span>
            </div>
            <div className="credits-customer-info-row">
              <span className="credits-customer-info-label">Teléfono:</span>
              <span className="credits-customer-info-value">
                {customer.phone || 'No registrado'}
              </span>
            </div>
            <div className="credits-customer-info-row">
              <span className="credits-customer-info-label">Límite actual:</span>
              <span className="credits-customer-info-value">
                {currentLimit > 0 ? formatCurrency(currentLimit) : 'Sin crédito'}
              </span>
            </div>
            {currentDebt > 0 && (
              <div className="credits-customer-info-row">
                <span className="credits-customer-info-label">Deuda actual:</span>
                <span className="credits-customer-info-value" style={{ color: '#ef4444' }}>
                  {formatCurrency(currentDebt)}
                </span>
              </div>
            )}
          </div>

          {error && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #ef4444',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              color: '#dc2626',
              fontSize: '0.875rem'
            }}>
              ⚠️ {error}
            </div>
          )}

          <form className="credits-form" onSubmit={handleSubmit}>
            <div className="credits-form-group">
              <label className="credits-form-label">Nuevo límite de crédito (S/)</label>
              <input
                type="number"
                value={creditLimit}
                onChange={(e) => setCreditLimit(parseFloat(e.target.value) || 0)}
                className="credits-form-input"
                placeholder="0.00"
                step="0.01"
                min="0"
                required
              />
              <small style={{ color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                Ingrese 0 para deshabilitar el crédito del cliente
              </small>
            </div>

            <div className="credits-form-group">
              <div style={{
                display: 'flex',
                gap: '0.5rem',
                flexWrap: 'wrap'
              }}>
                {[100, 200, 500, 1000, 2000].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setCreditLimit(amount)}
                    style={{
                      padding: '0.5rem 1rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: '6px',
                      background: creditLimit === amount ? '#3b82f6' : '#f8fafc',
                      color: creditLimit === amount ? 'white' : '#64748b',
                      cursor: 'pointer',
                      fontSize: '0.875rem'
                    }}
                  >
                    S/ {amount}
                  </button>
                ))}
              </div>
            </div>

            <div className="credits-form-group">
              <label className="credits-form-label">Días de crédito autorizados</label>
              <input
                type="number"
                value={creditLimit > 0 ? creditDays : ''}
                onChange={(e) => setCreditDays(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                className="credits-form-input"
                placeholder={creditLimit > 0 ? String(DEFAULT_CREDIT_DAYS) : 'No aplica (sin crédito)'}
                step="1"
                min="1"
                max={MAX_CREDIT_DAYS}
                disabled={creditLimit <= 0}
              />
              <small style={{ color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                Cada pedido a crédito vence a estos días desde la fecha del pedido
              </small>
            </div>

            <div className="credits-form-actions">
              <button
                type="button"
                onClick={onClose}
                className="credits-form-btn credits-form-btn--secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="credits-form-btn credits-form-btn--primary"
              >
                {loading ? 'Guardando...' : 'Guardar Límite'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
