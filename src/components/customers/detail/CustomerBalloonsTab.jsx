import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { customerService } from '../../../services/customerService';

const DEFAULT_LIMITS = { max_rows: 30, kitchen_name_max: 60 };

/** Siguiente "Cocina N" que no esté usada todavía. */
const nextKitchenName = (rows) => {
  const used = new Set(rows.map((r) => r.kitchen_name.trim().toLowerCase()));
  let n = rows.length + 1;
  while (used.has(`cocina ${n}`)) n += 1;
  return `Cocina ${n}`;
};

/**
 * Pestaña "Balones que usa": qué balón de gas usa cada cocina del cliente.
 * En la tienda de la App esos productos llevan la etiqueta «BALÓN QUE USAS»
 * (solo referencia: no limita la compra de otros productos).
 * Gerencia edita; Base solo consulta.
 */
export const CustomerBalloonsTab = ({ customerId, canEdit }) => {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [rows, setRows] = useState(null); // en edición: [{ key, kitchen_name, product_id }]
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const keySeq = useRef(0);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await customerService.getKitchenBalloons(customerId);
      setData(response.data);
    } catch (err) {
      setLoadError(err.message || 'No se pudo cargar la configuración');
    }
  }, [customerId]);

  useEffect(() => {
    setData(null);
    setRows(null);
    load();
  }, [load]);

  const limits = data?.limits || DEFAULT_LIMITS;
  const kitchens = data?.kitchens || [];
  const editing = rows !== null;

  // Opciones del selector: balones activos + los ya configurados que se hayan desactivado
  const options = useMemo(() => {
    const list = [...(data?.options || [])];
    const known = new Set(list.map((o) => o.id));
    kitchens.forEach((k) => {
      if (!known.has(k.product_id)) {
        known.add(k.product_id);
        list.push({ id: k.product_id, label: `${k.label} (inactivo)` });
      }
    });
    return list;
  }, [data, kitchens]);

  const newKey = () => {
    keySeq.current += 1;
    return `k${keySeq.current}`;
  };

  const startEdit = () => {
    setSaveError(null);
    setSavedAt(null);
    setRows(
      kitchens.length
        ? kitchens.map((k) => ({ key: newKey(), kitchen_name: k.kitchen_name, product_id: String(k.product_id) }))
        : [{ key: newKey(), kitchen_name: 'Cocina 1', product_id: '' }]
    );
  };

  const cancelEdit = () => {
    setRows(null);
    setSaveError(null);
  };

  const updateRow = (key, patch) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key) => setRows((prev) => prev.filter((r) => r.key !== key));
  const addRow = () => setRows((prev) => [...prev, { key: newKey(), kitchen_name: nextKitchenName(prev), product_id: '' }]);

  const handleSave = async () => {
    const missing = rows.findIndex((r) => !r.product_id);
    if (missing !== -1) {
      setSaveError(`Elige el balón de "${rows[missing].kitchen_name.trim() || `Cocina ${missing + 1}`}".`);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const response = await customerService.saveKitchenBalloons(
        customerId,
        rows.map((r, index) => ({
          kitchen_name: r.kitchen_name.trim() || `Cocina ${index + 1}`,
          product_id: Number(r.product_id)
        }))
      );
      setData((prev) => ({ ...prev, kitchens: response.data.kitchens }));
      setRows(null);
      setSavedAt(Date.now());
    } catch (err) {
      setSaveError(err.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return (
      <section className="cd-card">
        <div className="cp-alert cp-alert--danger">⚠️ {loadError}</div>
        <button type="button" className="cp-btn cp-btn--outline cd-kb-retry" onClick={load}>Reintentar</button>
      </section>
    );
  }

  if (!data) {
    return <div className="cp-loading"><span className="cp-spinner" /> Cargando balones del cliente...</div>;
  }

  return (
    <section className="cd-card cd-kb">
      <div className="cd-kb-head">
        <div>
          <h3 className="cd-card-title">🔥 Balones que usa por cocina</h3>
          <p className="cd-card-subtitle">
            En la App del cliente estos balones aparecen con la etiqueta{' '}
            <span className="cd-kb-preview">BALÓN QUE USAS</span>. Es solo una referencia: puede comprar cualquier otro producto.
          </p>
        </div>
        {canEdit && !editing && (
          <button type="button" className="cp-btn cp-btn--outline" onClick={startEdit}>
            {kitchens.length ? '✏️ Editar' : '➕ Configurar'}
          </button>
        )}
      </div>

      {savedAt && !editing && <div className="cd-kb-saved" role="status">✅ Cambios guardados.</div>}

      {!editing && (
        kitchens.length === 0 ? (
          <div className="cp-empty cd-kb-empty">
            <span className="cp-empty-icon" aria-hidden="true">🔥</span>
            <p>Aún no se indicó qué balón usa este cliente.</p>
            {!canEdit && <small>Solo Gerencia puede configurarlo.</small>}
          </div>
        ) : (
          <ul className="cd-kb-list">
            {kitchens.map((k) => (
              <li key={k.id} className="cd-kb-item">
                <span className="cd-kb-kitchen"><span aria-hidden="true">🍳</span> {k.kitchen_name}</span>
                <span className="cd-kb-balloon">
                  <strong>{k.label}</strong>
                  {k.product_status !== 'active' && (
                    <span className="cd-tag cd-tag--warning" title="No se muestra en la tienda de la App">Producto inactivo</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )
      )}

      {editing && (
        <div className="cd-kb-editor">
          {options.length === 0 && (
            <div className="cp-alert cp-alert--danger">No hay balones de gas activos en Productos.</div>
          )}

          <div className="cd-kb-rows">
            <div className="cd-kb-row cd-kb-row--head" aria-hidden="true">
              <span>Cocina</span>
              <span>Balón que usa</span>
              <span />
            </div>
            {rows.map((row, index) => (
              <div key={row.key} className="cd-kb-row">
                <input
                  type="text"
                  className="customers-form-input"
                  value={row.kitchen_name}
                  maxLength={limits.kitchen_name_max}
                  onChange={(e) => updateRow(row.key, { kitchen_name: e.target.value })}
                  placeholder={`Cocina ${index + 1}`}
                  aria-label={`Nombre de la cocina ${index + 1}`}
                />
                <select
                  className="customers-form-select"
                  value={row.product_id}
                  onChange={(e) => updateRow(row.key, { product_id: e.target.value })}
                  aria-label={`Balón de la cocina ${index + 1}`}
                >
                  <option value="">Seleccionar balón</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="cd-kb-remove"
                  onClick={() => removeRow(row.key)}
                  title="Quitar cocina"
                  aria-label={`Quitar ${row.kitchen_name || `cocina ${index + 1}`}`}
                >
                  🗑️
                </button>
              </div>
            ))}
            {rows.length === 0 && (
              <p className="cd-kb-hint">Sin cocinas: al guardar, ningún producto llevará la etiqueta.</p>
            )}
          </div>

          <button
            type="button"
            className="cd-kb-add"
            onClick={addRow}
            disabled={rows.length >= limits.max_rows}
          >
            ➕ Agregar cocina
          </button>
          <p className="cd-kb-hint">
            Si una cocina usa dos balones distintos, agrégala dos veces con el mismo nombre.
          </p>

          {saveError && <div className="cp-alert cp-alert--danger">⚠️ {saveError}</div>}

          <div className="cd-kb-actions">
            <button type="button" className="cp-btn cp-btn--ghost" onClick={cancelEdit} disabled={saving}>Cancelar</button>
            <button type="button" className="cp-btn cp-btn--primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default CustomerBalloonsTab;
