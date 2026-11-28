import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { customerService } from '../../../services/customerService';
import { DateRangePicker } from '../../common/DateRangePicker';
import {
  BONUS_TYPE_LABELS,
  ROLE_LABELS,
  formatCurrency,
  formatDate,
  formatTime
} from '../../../utils/customerProfile';

const PAGE_SIZE = 15;

const TYPE_FILTERS = [
  { value: '', label: 'Todos los movimientos' },
  { value: 'earned', label: 'Bonos ganados' },
  { value: 'used', label: 'Bonos utilizados' }
];

/** Origen del movimiento con enlace al registro que lo generó */
const MovementOrigin = ({ movement, canOpenGanagas }) => {
  if (movement.order_id) {
    return <Link to={`/orders/${movement.order_id}`} className="cd-link">🧾 Pedido {movement.order_number}</Link>;
  }
  if (movement.related_customer_id) {
    return (
      <Link to={`/customers/${movement.related_customer_id}`} className="cd-link">
        👤 Ref. {movement.related_customer_name || `cliente #${movement.related_customer_id}`}
      </Link>
    );
  }
  if (movement.bonus_type === 'AJUSTE_MANUAL' && canOpenGanagas) {
    return <Link to="/ganagas" className="cd-link">⚙️ Ajuste en Mi GANAGAS</Link>;
  }
  return <span className="cp-muted">—</span>;
};

/**
 * Pestaña "Billetera Ganagas": saldo, total ganado / utilizado y todos los
 * movimientos con saldo anterior y posterior (acumulado) y su origen.
 */
export const CustomerWalletTab = ({ customerId, canOpenGanagas }) => {
  const [filters, setFilters] = useState({ type: '', bonus_type: '', date_from: '', date_to: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  useEffect(() => {
    let active = true;
    customerService.getWallet(customerId, { ...filters, page, limit: PAGE_SIZE })
      .then((response) => { if (active) setResult(response); })
      .catch((err) => { if (active) setError(err.message || 'No se pudo cargar la billetera'); });
    return () => { active = false; };
  }, [customerId, filters, page]);

  if (error) return <div className="cp-alert cp-alert--danger">⚠️ {error}</div>;

  const summary = result?.summary;
  const filtered = result?.filtered;
  const pagination = result?.pagination;
  const isFiltered = Object.values(filters).some(Boolean);
  const startIndex = pagination ? (pagination.page - 1) * pagination.limit : 0;

  return (
    <div className="cd-stack">
      <div className="cd-wallet-head">
        <div className="cd-wallet-title">
          <span className="cd-wallet-icon">👛</span>
          <div>
            <h3>Billetera Ganagas</h3>
            <p>Historial de bonos ganados, descuentos utilizados y saldo del cliente en cada operación.</p>
          </div>
        </div>
        <div className="cd-wallet-note">ℹ️ Los bonos Ganagas se pueden usar como descuento en las próximas compras.</div>
      </div>

      <div className="cd-wallet-cards">
        <div className="cd-wallet-card cd-wallet-card--balance">
          <span className="cd-wallet-card-icon">💼</span>
          <div><span>Saldo disponible</span><strong>{summary ? formatCurrency(summary.balance) : '—'}</strong></div>
        </div>
        <div className="cd-wallet-card cd-wallet-card--earned">
          <span className="cd-wallet-card-icon">🏅</span>
          <div><span>Total ganado</span><strong>{summary ? formatCurrency(summary.total_earned) : '—'}</strong></div>
        </div>
        <div className="cd-wallet-card cd-wallet-card--used">
          <span className="cd-wallet-card-icon">🛍️</span>
          <div><span>Total utilizado</span><strong>{summary ? formatCurrency(summary.total_used) : '—'}</strong></div>
        </div>
      </div>

      <div className="cd-toolbar cd-toolbar--filters">
        <div className="cd-filter">
          <label>Movimientos</label>
          <select value={filters.type} onChange={(e) => setFilters((prev) => ({ ...prev, type: e.target.value }))}>
            {TYPE_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>
        <div className="cd-filter">
          <label>Tipo de bono</label>
          <select value={filters.bonus_type} onChange={(e) => setFilters((prev) => ({ ...prev, bonus_type: e.target.value }))}>
            <option value="">Todos</option>
            {Object.entries(BONUS_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="cd-filter cd-filter--range">
          <label>Rango de fechas</label>
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate }))}
            placeholder="Desde – Hasta"
            align="right"
          />
        </div>
        {isFiltered && filtered && (
          <div className="cd-filter-totals">
            <span className="cd-amount--in">+ {formatCurrency(filtered.earned)}</span>
            <span className="cd-amount--out">− {formatCurrency(filtered.used)}</span>
            <span className="cp-muted">{filtered.total} mov.</span>
          </div>
        )}
      </div>

      <div className="cd-table-wrap">
        <table className="cd-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Fecha y hora</th>
              <th>Tipo de movimiento</th>
              <th>Descripción</th>
              <th>Pedido / Referencia</th>
              <th className="cp-num">Monto</th>
              <th className="cp-num">Saldo anterior</th>
              <th className="cp-num">Saldo posterior</th>
              <th>Usuario</th>
            </tr>
          </thead>
          <tbody>
            {!result && <tr><td colSpan={9}><div className="cp-loading"><span className="cp-spinner" /> Cargando movimientos...</div></td></tr>}
            {result && result.data.length === 0 && (
              <tr><td colSpan={9} className="cd-table-empty">No hay movimientos con estos filtros.</td></tr>
            )}
            {result?.data.map((movement, index) => {
              const amount = parseFloat(movement.amount) || 0;
              const earned = amount >= 0;
              return (
                <tr key={movement.id}>
                  <td className="cp-muted">{startIndex + index + 1}</td>
                  <td>{formatDate(movement.date_time_register)}<span className="cp-cell-sub">{formatTime(movement.date_time_register)}</span></td>
                  <td>
                    <span className={`cd-move cd-move--${earned ? 'in' : 'out'}`}>
                      {earned ? '⊕ Bono ganado' : '⊖ Bono utilizado'}
                    </span>
                  </td>
                  <td>
                    {BONUS_TYPE_LABELS[movement.bonus_type] || movement.bonus_type}
                    {movement.description && <span className="cp-cell-sub">{movement.description}</span>}
                  </td>
                  <td><MovementOrigin movement={movement} canOpenGanagas={canOpenGanagas} /></td>
                  <td className="cp-num">
                    <strong className={earned ? 'cd-amount--in' : 'cd-amount--out'}>
                      {earned ? '+' : '−'} {formatCurrency(Math.abs(amount))}
                    </strong>
                  </td>
                  <td className="cp-num">{formatCurrency(movement.previous_balance)}</td>
                  <td className="cp-num"><strong>{formatCurrency(movement.new_balance)}</strong></td>
                  <td>
                    {movement.registered_by_name || 'Sistema'}
                    {movement.registered_by_role && <span className="cp-cell-sub">{ROLE_LABELS[movement.registered_by_role] || movement.registered_by_role}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="cd-pagination">
          <button type="button" className="customers-pagination-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span>Página {pagination.page} de {pagination.totalPages} · {pagination.total} movimientos</span>
          <button type="button" className="customers-pagination-btn" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>
      )}

      <div className="cd-info-note">
        ℹ️ Aquí ves todos los movimientos de la Billetera Ganagas: bonos ganados, bonos utilizados y el saldo en cada operación.
      </div>
    </div>
  );
};
