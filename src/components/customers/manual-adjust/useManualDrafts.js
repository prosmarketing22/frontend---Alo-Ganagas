import { useCallback, useEffect, useMemo, useState } from 'react';
import { parsePriceInput, priceToInput, sameNumber } from './manualAdjustUtils';

// ============================================================
// Cambios SIN GUARDAR del ajuste manual.
// Se conservan en este navegador (por proceso) para no perder lo escrito si se
// cambia de grupo, de página o se recarga; pero un cliente recién cuenta como
// ACTUALIZADO cuando el servidor confirma el guardado.
//
// Forma: { [customerId]: { name, status, values: { [productId]: texto },
//          base: { [productId]: precio que había al editar | null } } }
// `base` viaja como expected_price: si en la base de datos ya es otro, ese
// cliente no se guarda (evita pisar el cambio de otra persona).
// ============================================================

const storageKey = (campaignId) => `alo:spm-drafts:${campaignId}`;

const readStorage = (campaignId) => {
  if (!campaignId) return {};
  try {
    const raw = localStorage.getItem(storageKey(campaignId));
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

/** Error de una celda editada (vacía con precio guardado = no se permite borrar aquí) */
export const cellError = (text, base) => {
  const parsed = parsePriceInput(text);
  if (parsed.error) return parsed.error;
  if (parsed.empty && base !== null && base !== undefined) {
    return 'No puede quedar vacío. Para quitar el precio especial usa la ficha del cliente.';
  }
  return null;
};

export const useManualDrafts = (campaignId) => {
  const [store, setStore] = useState(() => ({ campaignId, drafts: readStorage(campaignId) }));

  // Al cambiar de proceso se cargan sus propios borradores
  if (store.campaignId !== campaignId) {
    setStore({ campaignId, drafts: readStorage(campaignId) });
  }
  const drafts = store.campaignId === campaignId ? store.drafts : {};

  useEffect(() => {
    if (!store.campaignId) return;
    try {
      if (Object.keys(store.drafts).length > 0) {
        localStorage.setItem(storageKey(store.campaignId), JSON.stringify(store.drafts));
      } else {
        localStorage.removeItem(storageKey(store.campaignId));
      }
    } catch {
      /* almacenamiento lleno o bloqueado: los cambios siguen en memoria */
    }
  }, [store]);

  const update = useCallback((fn) => {
    setStore((prev) => {
      const next = fn(prev.drafts);
      return next === prev.drafts ? prev : { ...prev, drafts: next };
    });
  }, []);

  /** Escribe una celda; si vuelve al valor guardado, deja de ser un cambio */
  const setCell = useCallback((row, productId, text) => {
    update((prev) => {
      const key = String(row.customer_id);
      const pid = String(productId);
      const current = prev[key];
      const saved = row.prices?.[pid] ?? null;
      const base = current && pid in current.base ? current.base[pid] : saved;
      const parsed = parsePriceInput(text);
      const unchanged = !parsed.error && (parsed.empty ? base === null : sameNumber(parsed.value, base));

      const values = { ...(current?.values || {}) };
      const bases = { ...(current?.base || {}) };
      if (unchanged) {
        if (!(pid in values)) return prev;
        delete values[pid];
        delete bases[pid];
      } else {
        values[pid] = text;
        bases[pid] = base;
      }

      const next = { ...prev };
      if (Object.keys(values).length === 0) delete next[key];
      else next[key] = { name: row.full_name, status: row.status, values, base: bases };
      return next;
    });
  }, [update]);

  const discard = useCallback((customerId) => {
    update((prev) => {
      const key = String(customerId);
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, [update]);

  const discardMany = useCallback((customerIds) => {
    if (!customerIds?.length) return;
    update((prev) => {
      const next = { ...prev };
      let changed = false;
      customerIds.forEach((id) => {
        if (String(id) in next) {
          delete next[String(id)];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [update]);

  const clearAll = useCallback(() => update((prev) => (Object.keys(prev).length ? {} : prev)), [update]);

  /** Mantiene al día el estado (pendiente/actualizado) de los clientes con cambios */
  const syncStatuses = useCallback((rows) => {
    update((prev) => {
      let next = prev;
      rows.forEach((row) => {
        const key = String(row.customer_id);
        const draft = prev[key];
        if (draft && draft.status !== row.status) {
          if (next === prev) next = { ...prev };
          next[key] = { ...draft, status: row.status };
        }
      });
      return next;
    });
  }, [update]);

  return useMemo(() => {
    const ids = Object.keys(drafts).map(Number);
    const get = (customerId) => drafts[String(customerId)] || null;
    const hasErrors = (customerId) => {
      const draft = get(customerId);
      if (!draft) return false;
      return Object.entries(draft.values).some(([pid, text]) => cellError(text, draft.base[pid]) !== null);
    };
    /** Texto que muestra la celda: lo editado o el precio guardado */
    const cellText = (row, productId) => {
      const draft = drafts[String(row.customer_id)];
      const pid = String(productId);
      if (draft && pid in draft.values) return draft.values[pid];
      return priceToInput(row.prices?.[pid]);
    };
    /** Datos que se envían para guardar un cliente */
    const buildEntry = (customerId, extra = {}) => {
      const draft = get(customerId);
      return {
        customer_id: Number(customerId),
        prices: draft
          ? Object.entries(draft.values).map(([pid, text]) => ({
            product_id: Number(pid),
            price: parsePriceInput(text).value,
            expected_price: draft.base[pid] ?? null
          }))
          : [],
        ...extra
      };
    };
    return {
      drafts,
      ids,
      count: ids.length,
      get,
      has: (customerId) => String(customerId) in drafts,
      hasErrors,
      cellText,
      buildEntry,
      setCell,
      discard,
      discardMany,
      clearAll,
      syncStatuses
    };
  }, [drafts, setCell, discard, discardMany, clearAll, syncStatuses]);
};
