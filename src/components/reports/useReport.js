import { useState, useEffect } from 'react';

/**
 * Carga un reporte y lo vuelve a pedir cuando cambian sus parámetros.
 * @param {Function} loader - función del reportService
 * @param {Object} params - parámetros (rango de fechas, filtros, página)
 * @param {number} refreshKey - incrementar para recargar
 */
export const useReport = (loader, params, refreshKey = 0) => {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const key = JSON.stringify(params);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    loader(JSON.parse(key))
      .then((response) => { if (active) setState({ data: response.data, loading: false, error: null }); })
      .catch((err) => { if (active) setState({ data: null, loading: false, error: err.message || 'No se pudo generar el reporte' }); });
    return () => { active = false; };
  }, [loader, key, refreshKey]);

  return state;
};
