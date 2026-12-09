import { useEffect, useState } from 'react';
import { specialPriceManualService } from '../../../services/specialPriceAdjustmentService';

const EMPTY = { loading: false, rows: [], pagination: null, error: null };

/**
 * Carga una lista del proceso (clientes o historial) y la recarga cuando
 * cambian los filtros o `refreshKey` (después de guardar o deshacer).
 * @param {'customers'|'changes'} kind
 */
export const useManualList = (kind, campaignId, params, refreshKey = 0, enabled = true) => {
  const key = JSON.stringify(params);
  const [state, setState] = useState({ ...EMPTY, kind, loading: Boolean(campaignId && enabled) });

  useEffect(() => {
    if (!campaignId || !enabled) return undefined;
    let cancelled = false;
    // Al cambiar de tipo de lista no se muestran filas del tipo anterior
    setState((prev) => (prev.kind === kind
      ? { ...prev, loading: true, error: null }
      : { ...EMPTY, kind, loading: true }));
    const fetcher = kind === 'changes' ? specialPriceManualService.changes : specialPriceManualService.customers;
    fetcher(campaignId, JSON.parse(key))
      .then((response) => {
        if (!cancelled) setState({ kind, loading: false, rows: response.data || [], pagination: response.pagination || null, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ kind, loading: false, rows: [], pagination: null, error: err.message || 'No se pudo cargar la lista' });
      });
    return () => { cancelled = true; };
  }, [kind, campaignId, key, refreshKey, enabled]);

  return state.kind === kind ? state : { ...EMPTY, kind, loading: true };
};
