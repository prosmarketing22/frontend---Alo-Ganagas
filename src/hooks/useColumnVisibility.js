import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Columnas visibles de una tabla, recordadas en este navegador (localStorage).
 *
 * Se guardan las columnas OCULTAS: si mañana se agrega una columna nueva,
 * aparece visible sin que el usuario tenga que activarla.
 *
 * @param {string} storageKey  Clave única de la tabla
 * @param {Array<{key: string}>} columns  Columnas que se pueden ocultar
 */
export const useColumnVisibility = (storageKey, columns) => {
  const knownKeys = useMemo(() => columns.map((column) => column.key), [columns]);

  const [hidden, setHidden] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(saved) ? saved.filter((key) => knownKeys.includes(key)) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(hidden));
    } catch {
      // Sin almacenamiento disponible (modo privado): solo dura la sesión
    }
  }, [storageKey, hidden]);

  const isVisible = useCallback((key) => !hidden.includes(key), [hidden]);

  const toggle = useCallback((key) => {
    setHidden((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, []);

  const showAll = useCallback(() => setHidden([]), []);

  return { isVisible, toggle, showAll, hiddenCount: hidden.length };
};
