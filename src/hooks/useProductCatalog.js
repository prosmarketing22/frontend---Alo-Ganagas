import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { productService } from '../services/productService';
import { SocketContext } from '../features/socket';

/** Evento que emite el backend cuando Gerencia cambia el catálogo (productCatalogNotifier) */
export const CATALOG_CHANGED_EVENT = 'products_catalog_changed';

// El stock también cambia con ventas, compras y ajustes: se vuelve a consultar cada 30 s
// mientras la pestaña está visible, y al volver a ella.
const POLL_MS = 30000;
const FOCUS_MIN_GAP_MS = 5000;
// El catálogo es pequeño: se trae completo y se filtra/ordena en el navegador
const CATALOG_LIMIT = 1000;

/**
 * Catálogo completo de productos (activos e inactivos, sin eliminados), siempre al día
 * para Gerencia y Base / Recepción: aviso en vivo por socket + consulta periódica.
 * @param {{ onRemoteChange?: (payload) => void }} options  Se llama cuando llega un aviso del socket
 */
export const useProductCatalog = ({ onRemoteChange } = {}) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const socket = useContext(SocketContext)?.socket || null;
  const seqRef = useRef(0);
  const lastLoadRef = useRef(0);
  const onRemoteChangeRef = useRef(onRemoteChange);
  onRemoteChangeRef.current = onRemoteChange;

  /** silent: refresca sin mostrar el estado de carga (consulta periódica / aviso en vivo) */
  const refresh = useCallback(async ({ silent = false } = {}) => {
    const seq = ++seqRef.current;
    lastLoadRef.current = Date.now();
    if (!silent) setLoading(true);
    try {
      const response = await productService.getAll({ page: 1, limit: CATALOG_LIMIT });
      if (seq !== seqRef.current) return; // llegó una respuesta más nueva
      setProducts(response.data || []);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      if (seq !== seqRef.current) return;
      // En un refresco silencioso se conserva lo que ya se ve
      if (!silent) setError(err.message || 'No se pudo cargar el catálogo de productos');
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Consulta periódica y al volver a la pestaña
  useEffect(() => {
    const isVisible = () => document.visibilityState === 'visible';
    const timer = setInterval(() => {
      if (isVisible()) refresh({ silent: true });
    }, POLL_MS);
    const onFocus = () => {
      if (isVisible() && Date.now() - lastLoadRef.current > FOCUS_MIN_GAP_MS) refresh({ silent: true });
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  // Aviso en vivo: Gerencia registró, editó, activó/desactivó o eliminó un producto
  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = (payload) => {
      refresh({ silent: true });
      onRemoteChangeRef.current?.(payload);
    };
    socket.on(CATALOG_CHANGED_EVENT, onChanged);
    return () => socket.off(CATALOG_CHANGED_EVENT, onChanged);
  }, [socket, refresh]);

  return { products, loading, error, lastUpdated, refresh };
};

const favoritesKey = (userId) => `product-catalog-favorites:${userId || 'anon'}`;

const readFavorites = (userId) => {
  try {
    const value = JSON.parse(localStorage.getItem(favoritesKey(userId)) || '[]');
    return new Set(Array.isArray(value) ? value.map(Number) : []);
  } catch {
    return new Set();
  }
};

/**
 * Favoritos personales del catálogo (estrella de cada tarjeta).
 * Se guardan solo en este equipo y para este usuario: no modifican el catálogo,
 * así que también los puede usar Base / Recepción.
 */
export const useProductFavorites = (userId) => {
  const [favorites, setFavorites] = useState(() => readFavorites(userId));

  useEffect(() => {
    setFavorites(readFavorites(userId));
  }, [userId]);

  const toggleFavorite = useCallback((productId) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      try {
        localStorage.setItem(favoritesKey(userId), JSON.stringify([...next]));
      } catch {
        /* almacenamiento no disponible: el favorito dura mientras la página esté abierta */
      }
      return next;
    });
  }, [userId]);

  return { favorites, toggleFavorite };
};
