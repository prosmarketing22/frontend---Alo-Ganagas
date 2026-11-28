import { useCallback, useEffect, useMemo, useState } from 'react';
import { customerServiceService } from '../services/customerServiceService';
import { computeStatus } from '../utils/businessHours';

// ============================================================
// useCustomerService - Horario de atención + contacto para el portal.
// - Cache en memoria (60 s) compartida entre pantallas.
// - Corrige el reloj del dispositivo con la hora del servidor, para que
//   "Estamos atendiendo" no dependa de la hora del celular.
// - Recalcula el estado cada 30 s (abre/cierra mientras la pantalla está abierta).
// ============================================================

const CACHE_TTL_MS = 60 * 1000;
const TICK_MS = 30 * 1000;

let cache = { data: null, skewMs: 0, fetchedAt: 0 };
let inflight = null;

const fetchSettings = async () => {
  if (!inflight) {
    inflight = customerServiceService.get()
      .then((res) => {
        const data = res?.data || null;
        const serverMs = data?.server_time ? Date.parse(data.server_time) : NaN;
        cache = {
          data,
          skewMs: Number.isNaN(serverMs) ? 0 : serverMs - Date.now(),
          fetchedAt: Date.now()
        };
        return cache;
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
};

/**
 * Invalida la cache (p. ej. después de que el GERENTE guarda cambios).
 */
export const invalidateCustomerServiceCache = () => {
  cache = { data: null, skewMs: 0, fetchedAt: 0 };
};

export const useCustomerService = () => {
  const [settings, setSettings] = useState(cache.data);
  const [skewMs, setSkewMs] = useState(cache.skewMs);
  const [loading, setLoading] = useState(!cache.data);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async ({ force = false } = {}) => {
    const fresh = cache.data && Date.now() - cache.fetchedAt < CACHE_TTL_MS;
    if (fresh && !force) {
      setSettings(cache.data);
      setSkewMs(cache.skewMs);
      setLoading(false);
      return cache.data;
    }
    try {
      setError(null);
      const result = await fetchSettings();
      setSettings(result.data);
      setSkewMs(result.skewMs);
      return result.data;
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el horario de atención');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, []);

  // "Ahora" corregido con la hora del servidor. `tick` fuerza el recálculo periódico.
  const nowMs = useMemo(() => Date.now() + skewMs, [skewMs, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = useMemo(
    () => (settings?.schedule ? computeStatus(settings.schedule, nowMs) : null),
    [settings, nowMs]
  );

  const getNow = useCallback(() => Date.now() + skewMs, [skewMs]);

  return {
    settings,
    status,
    nowMs,
    getNow,
    loading,
    error,
    reload: () => load({ force: true })
  };
};

export default useCustomerService;
