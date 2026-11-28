import { useCallback, useEffect, useState } from 'react';
import { specialPriceAdjustmentService } from '../../services/specialPriceAdjustmentService';
import { formatDateTime } from '../../utils/customerProfile';
import '../../styles/components/specialPriceBulkAdjust.css';

const money = (value) => `S/ ${(Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const delta = (amount) => `${Number(amount) >= 0 ? '+' : '−'} ${money(Math.abs(Number(amount)))}`;

const describe = (a) => {
  const sign = a.direction === 'INCREMENTO' ? '+' : '−';
  return a.mode === 'PORCENTAJE' ? `${sign} ${Number(a.value)}%` : `${sign} ${money(a.value)}`;
};

const REVERT_LABELS = { REVERTIDO: 'Restaurado', CONFLICTO: 'Cambiado después · no se tocó' };

/**
 * Historial de ajustes masivos: quién, cuándo, cuánto y a qué precios;
 * detalle por precio y reversión controlada.
 */
export const SpecialPriceAdjustHistory = ({ onClose, onReverted }) => {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, data: [], pagination: null, error: null });
  const [openId, setOpenId] = useState(null);
  const [items, setItems] = useState({});
  const [confirmRevertId, setConfirmRevertId] = useState(null);
  const [reverting, setReverting] = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await specialPriceAdjustmentService.list({ page, limit: 10 });
      setState({ loading: false, data: response.data || [], pagination: response.pagination, error: null });
    } catch (err) {
      setState({ loading: false, data: [], pagination: null, error: err.message || 'No se pudo cargar el historial' });
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const loadItems = async (id) => {
    try {
      const response = await specialPriceAdjustmentService.getItems(id);
      setItems((prev) => ({ ...prev, [id]: response.data || [] }));
    } catch (err) {
      setItems((prev) => ({ ...prev, [id]: { error: err.message } }));
    }
  };

  const toggle = (id) => {
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id);
    loadItems(id);
  };

  const handleRevert = async (id) => {
    setReverting(true);
    setMessage(null);
    try {
      const response = await specialPriceAdjustmentService.revert(id);
      setMessage({ type: response.data.conflicts > 0 ? 'warning' : 'success', text: response.message });
      setConfirmRevertId(null);
      await load();
      if (openId === id) loadItems(id);
      onReverted?.();
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo revertir el ajuste' });
    } finally {
      setReverting(false);
    }
  };

  const { pagination } = state;

  return (
    <div className="sa-overlay" role="dialog" aria-modal="true" aria-labelledby="sa-history-title" onClick={onClose}>
      <div className="sa-dialog sa-dialog--wide" onClick={(e) => e.stopPropagation()}>
        <div className="sa-history__head">
          <h3 id="sa-history-title">🕘 Historial de ajustes de precios especiales</h3>
          <button type="button" className="sa-history__close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>

        {message && <div className={`sa-message sa-message--${message.type}`}>{message.text}</div>}

        {state.loading && state.data.length === 0 ? (
          <p className="sa-preview__empty">Cargando historial…</p>
        ) : state.error ? (
          <p className="sa-preview__empty sa-preview__empty--error">{state.error}</p>
        ) : state.data.length === 0 ? (
          <p className="sa-preview__empty">Aún no se han realizado ajustes masivos.</p>
        ) : (
          <ul className="sa-history">
            {state.data.map((a) => (
              <li key={a.id} className={`sa-history__item ${a.status === 'REVERTIDO' ? 'is-reverted' : ''}`}>
                <div className="sa-history__row">
                  <div className="sa-history__main">
                    <span className="sa-history__id">#{a.id}</span>
                    <strong className={a.direction === 'INCREMENTO' ? 'sa-up' : 'sa-down'}>{describe(a)}</strong>
                    <span className="sa-history__scope">{a.product_label} · {a.customer_label}</span>
                    <span className="sa-history__meta">
                      {formatDateTime(a.created_at)} · {a.user_name || 'Usuario'} · {a.affected_prices} precio(s) de {a.affected_customers} cliente(s)
                      {a.skipped_prices > 0 && ` · ${a.skipped_prices} omitido(s)`}
                    </span>
                    {a.status === 'REVERTIDO' && (
                      <span className="sa-history__meta">
                        Revertido el {formatDateTime(a.reverted_at)} por {a.reverted_by_name || 'Usuario'} · {a.reverted_prices} restaurado(s)
                        {a.revert_conflicts > 0 && `, ${a.revert_conflicts} sin tocar (cambiaron después)`}
                      </span>
                    )}
                  </div>
                  <div className="sa-history__actions">
                    <span className={`sa-status sa-status--${a.status === 'APLICADO' ? 'applied' : 'reverted'}`}>
                      {a.status === 'APLICADO' ? 'Aplicado' : 'Revertido'}
                    </span>
                    <button type="button" className="sa-link" onClick={() => toggle(a.id)}>
                      {openId === a.id ? 'Ocultar detalle' : 'Ver detalle'}
                    </button>
                    {a.status === 'APLICADO' && confirmRevertId !== a.id && (
                      <button type="button" className="sa-btn sa-btn--revert" onClick={() => setConfirmRevertId(a.id)}>Revertir</button>
                    )}
                  </div>
                </div>

                {confirmRevertId === a.id && (
                  <div className="sa-revert-confirm">
                    <p>
                      Se devolverá cada precio a su valor anterior. Los precios que alguien cambió después de este ajuste
                      <strong> no se tocarán</strong>. ¿Continuar?
                    </p>
                    <div>
                      <button type="button" className="sa-btn sa-btn--cancel" onClick={() => setConfirmRevertId(null)} disabled={reverting}>No</button>
                      <button type="button" className="sa-btn sa-btn--revert" onClick={() => handleRevert(a.id)} disabled={reverting}>
                        {reverting ? 'Revirtiendo…' : 'Sí, revertir'}
                      </button>
                    </div>
                  </div>
                )}

                {openId === a.id && (
                  <div className="sa-table-wrap sa-table-wrap--detail">
                    {!items[a.id] ? (
                      <p className="sa-preview__empty">Cargando detalle…</p>
                    ) : items[a.id].error ? (
                      <p className="sa-preview__empty sa-preview__empty--error">{items[a.id].error}</p>
                    ) : (
                      <table className="sa-table">
                        <thead>
                          <tr>
                            <th>Cliente</th>
                            <th>Producto</th>
                            <th>Precio anterior</th>
                            <th>Ajuste</th>
                            <th>Precio nuevo</th>
                            <th>Precio actual</th>
                            {a.status === 'REVERTIDO' && <th>Reversión</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {items[a.id].map((item) => (
                            <tr key={item.id}>
                              <td>{item.customer_name}</td>
                              <td>{item.product_name}</td>
                              <td>{money(item.previous_price)}</td>
                              <td>{delta(item.applied_amount)}</td>
                              <td className="sa-table__new">{money(item.new_price)}</td>
                              <td>{item.current_status === 'active' ? money(item.current_price) : 'Sin precio especial'}</td>
                              {a.status === 'REVERTIDO' && (
                                <td className={item.revert_status === 'CONFLICTO' ? 'sa-down' : ''}>{REVERT_LABELS[item.revert_status] || '—'}</td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="sa-pager">
            <button type="button" className="sa-btn sa-btn--cancel" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <span>Página {pagination.page} de {pagination.totalPages}</span>
            <button type="button" className="sa-btn sa-btn--cancel" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        )}
      </div>
    </div>
  );
};
