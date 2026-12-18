import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, UiButton, UiSwitch } from '../../components/ui';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { homeServiceService } from '../../services/homeServiceService';
import { warehouseService } from '../../services/warehouseService';
import { SERVICE_KINDS } from '../../utils/homeServiceLabels';
import '../../styles/components/homeServices.css';
import '../../styles/components/homeServicesAdmin.css';

let tempSeq = 0;
const tempCode = () => `NUEVO_${Date.now()}_${tempSeq++}`;

/** Lista editable (tipos de cocina, de limpieza u horarios) */
const OptionList = ({ title, hint, items, onChange, fields, addLabel, newItem }) => {
  const update = (index, patch) => onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index, delta) => {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return (
    <section className="hsa-panel">
      <h2>{title}</h2>
      {hint && <p className="hsa-muted">{hint}</p>}
      {items.map((item, index) => (
        <div key={item.code} className={`hsa-item ${item.active === false ? 'is-inactive' : ''}`}>
          <div className="hsa-item__fields">
            {fields.map((f) => (f.type === 'check' ? (
              <label key={f.key} className="hsa-check">
                <input type="checkbox" checked={item[f.key] === true} onChange={(e) => update(index, { [f.key]: e.target.checked })} />
                {f.label}
              </label>
            ) : f.type === 'time' ? (
              <label key={f.key} className="hsa-label hsx-inline-label">{f.label}
                <input className="hsa-input hsa-input--inline" type="time" step="900" value={item[f.key] || ''} onChange={(e) => update(index, { [f.key]: e.target.value })} />
              </label>
            ) : f.type === 'money' ? (
              <label key={f.key} className="hsa-label hsx-inline-label">{f.label}
                <input
                  className="hsa-input hsa-input--inline"
                  type="number"
                  min="0"
                  step="0.50"
                  placeholder={f.placeholder}
                  value={item[f.key] === null || item[f.key] === undefined ? '' : item[f.key]}
                  onChange={(e) => update(index, { [f.key]: e.target.value })}
                />
              </label>
            ) : (
              <input
                key={f.key}
                className="hsa-input"
                value={item[f.key] || ''}
                maxLength={f.max}
                placeholder={f.placeholder}
                onChange={(e) => update(index, { [f.key]: e.target.value })}
              />
            )))}
          </div>
          <div className="hsa-item__side">
            <UiSwitch size="sm" checked={item.active !== false} onChange={(v) => update(index, { active: v })} label={item.active !== false ? 'Activo' : 'Oculto'} />
            <div className="hsa-row-actions">
              <button type="button" className="hsa-mini-btn" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Subir">↑</button>
              <button type="button" className="hsa-mini-btn" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label="Bajar">↓</button>
              {item.code.startsWith('NUEVO_') && (
                <button type="button" className="hsa-mini-btn hsa-mini-btn--danger" onClick={() => onChange(items.filter((_, i) => i !== index))}>Quitar</button>
              )}
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="hsa-mini-btn" onClick={() => onChange([...items, { ...newItem, code: tempCode(), active: true }])}>+ {addLabel}</button>
    </section>
  );
};

const KIND_CODES = Object.keys(SERVICE_KINDS);

/** Repartidores habilitados: se guardan al instante (no esperan «Guardar cambios») */
const TechniciansPanel = () => {
  const [list, setList] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    homeServiceService.getTechnicians()
      .then((r) => setList(r.data || []))
      .catch((err) => setError(err.message || 'No se pudo cargar la lista de repartidores'));
  }, []);

  const toggle = async (worker, key, value) => {
    setSavingId(worker.id);
    setError(null);
    const previous = list;
    setList((prev) => prev.map((w) => (w.id === worker.id ? { ...w, [key]: value } : w)));
    try {
      await homeServiceService.saveTechnician(worker.id, { [key]: value });
    } catch (err) {
      setList(previous);
      setError(err.message || 'No se pudo guardar la habilitación');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="hsa-panel">
      <h2>Repartidores habilitados</h2>
      <p className="hsa-muted">
        Solo los repartidores capacitados atienden servicios: ven los servicios publicados de su tipo y pueden aceptarlos.
        «Puede cobrar» permite registrar el cobro en su caja al finalizar. Se guarda al instante.
      </p>
      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}
      {!list ? <div className="hsa-loading"><span className="hsa-spinner" /> Cargando…</div> : (
        <div className="hsa-table-wrap">
          <table className="hsa-table">
            <thead>
              <tr><th>Repartidor</th><th>Mantenimiento y Reparación</th><th>Lavado de Cocina</th><th>Puede cobrar</th><th className="hsa-num">Servicios finalizados</th></tr>
            </thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={5} className="hsa-muted">No hay repartidores activos.</td></tr>}
              {list.map((w) => (
                <tr key={w.id}>
                  <td><strong>{w.full_name}</strong>{w.phone ? <small className="hsx-item-meta">{w.phone}</small> : null}</td>
                  <td><UiSwitch size="sm" checked={w.can_maintenance} disabled={savingId === w.id} onChange={(v) => toggle(w, 'can_maintenance', v)} label={w.can_maintenance ? 'Habilitado' : 'No'} /></td>
                  <td><UiSwitch size="sm" checked={w.can_cleaning} disabled={savingId === w.id} onChange={(v) => toggle(w, 'can_cleaning', v)} label={w.can_cleaning ? 'Habilitado' : 'No'} /></td>
                  <td><UiSwitch size="sm" checked={w.can_collect} disabled={savingId === w.id} onChange={(v) => toggle(w, 'can_collect', v)} label={w.can_collect ? 'Sí' : 'No'} /></td>
                  <td className="hsa-num">{w.finished_services}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

/**
 * Configuración de Servicios (solo Gerencia): Lavado de Cocina (opciones de la App y tarifas
 * por tipo de cocina × tipo de limpieza), Mantenimiento y Reparación (tipos de trabajo y precios),
 * zonas, horarios, duración, mano de obra, aprobaciones de insumos, almacén y repartidores habilitados.
 * Una tarifa vacía = «Por cotizar» (Base coordina el precio con el cliente).
 */
export const HomeServiceSettingsPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [warehouses, setWarehouses] = useState([]);

  const hydrate = (data) => {
    const rates = {};
    for (const k of data.kitchen_types) {
      rates[k.code] = {};
      for (const c of data.cleaning_types) {
        const v = data.rates?.[k.code]?.[c.code];
        rates[k.code][c.code] = v === null || v === undefined ? '' : String(v);
      }
    }
    const laborRates = {};
    const durations = {};
    const approvalRules = {};
    for (const kind of KIND_CODES) {
      const rate = data.labor_rates?.[kind] || {};
      laborRates[kind] = {
        mode: rate.mode || 'FIJO',
        technician_rate: rate.technician_rate === null || rate.technician_rate === undefined ? '' : String(rate.technician_rate),
        helper_rate: rate.helper_rate === null || rate.helper_rate === undefined ? '' : String(rate.helper_rate)
      };
      durations[kind] = String(data.durations?.[kind] ?? '');
      approvalRules[kind] = { inventory: data.approval_rules?.[kind]?.inventory === true };
    }
    setForm({
      ...data,
      rates,
      price_note: data.price_note || '',
      maintenance_types: (data.maintenance_types || []).map((t) => ({ ...t, price: t.price === null || t.price === undefined ? '' : String(t.price) })),
      zones: data.zones || [],
      labor_rates: laborRates,
      durations,
      approval_rules: approvalRules,
      travel_buffer_minutes: String(data.travel_buffer_minutes ?? 30),
      items_warehouse_id: data.items_warehouse_id ? String(data.items_warehouse_id) : ''
    });
    setDirty(false);
  };

  useEffect(() => {
    homeServiceService.getSettings()
      .then((r) => hydrate(r.data))
      .catch((err) => setError(err.message || 'No se pudo cargar la configuración'));
    warehouseService.getAll({ status: 'active', limit: 100 })
      .then((r) => setWarehouses((r.data || []).filter((w) => w.status !== 'inactive')))
      .catch(() => setWarehouses([]));
  }, []);

  const patchKind = (key, kind, changes) => {
    setForm((prev) => ({ ...prev, [key]: { ...prev[key], [kind]: typeof changes === 'object' ? { ...prev[key][kind], ...changes } : changes } }));
    setDirty(true);
    setNotice(null);
  };

  const patch = (changes) => {
    setForm((prev) => ({ ...prev, ...changes }));
    setDirty(true);
    setNotice(null);
  };

  const setRate = (kitchen, cleaning, value) => {
    setForm((prev) => ({
      ...prev,
      rates: { ...prev.rates, [kitchen]: { ...(prev.rates[kitchen] || {}), [cleaning]: value } }
    }));
    setDirty(true);
    setNotice(null);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        is_enabled: form.is_enabled,
        kitchen_types: form.kitchen_types,
        cleaning_types: form.cleaning_types,
        time_slots: form.time_slots,
        rates: form.rates,
        min_days_ahead: Number(form.min_days_ahead),
        max_days_ahead: Number(form.max_days_ahead),
        price_note: form.price_note,
        maintenance_types: form.maintenance_types.map((t) => ({ ...t, price: t.price === '' ? null : t.price })),
        zones: form.zones,
        labor_rates: Object.fromEntries(KIND_CODES.map((kind) => [kind, {
          mode: form.labor_rates[kind].mode,
          technician_rate: form.labor_rates[kind].technician_rate === '' ? null : form.labor_rates[kind].technician_rate,
          helper_rate: form.labor_rates[kind].helper_rate === '' ? null : form.labor_rates[kind].helper_rate
        }])),
        durations: Object.fromEntries(KIND_CODES.map((kind) => [kind, Number(form.durations[kind])])),
        approval_rules: form.approval_rules,
        travel_buffer_minutes: Number(form.travel_buffer_minutes),
        items_warehouse_id: form.items_warehouse_id ? Number(form.items_warehouse_id) : null
      };
      const response = await homeServiceService.saveSettings(payload);
      hydrate(response.data);
      setNotice(response.message || 'Configuración guardada');
    } catch (err) {
      setError(err.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return (
      <div className="hsa-page">
        {error ? <div className="hsa-alert hsa-alert--error">⚠️ {error}</div> : <div className="hsa-loading"><span className="hsa-spinner" /> Cargando…</div>}
      </div>
    );
  }

  const activeKitchens = form.kitchen_types;
  const activeCleanings = form.cleaning_types;

  return (
    <div className="hsa-page hsa-settings">
      <PageHeader
        icon={<StoveIcon size={30} strokeWidth={1.9} />}
        title="Servicios · Tarifas y Costos"
        subtitle="Mantenimiento y Reparación · Lavado de Cocina: tarifas, mano de obra, aprobaciones y repartidores habilitados. Base coordina el precio de cada servicio, pero no cambia estas tarifas."
        actions={<UiButton variant="outline" icon="list" onClick={() => navigate('/home-services')}>Ver solicitudes</UiButton>}
      />

      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}
      {notice && <div className="hsa-alert hsa-alert--ok">✓ {notice}</div>}

      <section className="hsa-panel">
        <div className="hsa-panel__row">
          <div>
            <h2>Lavado de Cocina disponible en la App del cliente</h2>
            <p className="hsa-muted">Si lo desactivas, el cliente verá el servicio como no disponible por ahora. Gerencia y Base pueden seguir generándolo.</p>
          </div>
          <UiSwitch checked={form.is_enabled} onChange={(v) => patch({ is_enabled: v })} label={form.is_enabled ? 'Activo' : 'Desactivado'} />
        </div>
      </section>

      <section className="hsa-panel">
        <h2>Tarifas del Lavado de Cocina (S/)</h2>
        <p className="hsa-muted">Precio por tipo de cocina y tipo de limpieza. Deja la casilla vacía para que el cliente vea «Precio por cotizar».</p>
        <div className="hsa-table-wrap">
          <table className="hsa-table hsa-matrix">
            <thead>
              <tr>
                <th>Tipo de cocina</th>
                {activeCleanings.map((c) => <th key={c.code} className="hsa-num">{c.label}{c.active === false ? ' (oculto)' : ''}</th>)}
              </tr>
            </thead>
            <tbody>
              {activeKitchens.map((k) => (
                <tr key={k.code}>
                  <td><strong>{k.label}</strong>{k.active === false ? <small> (oculto)</small> : null}</td>
                  {activeCleanings.map((c) => {
                    const value = form.rates?.[k.code]?.[c.code] ?? '';
                    return (
                      <td key={c.code} className={value === '' ? 'is-quote' : ''}>
                        <input
                          className="hsa-input"
                          type="number"
                          min="0"
                          step="0.50"
                          placeholder="Por cotizar"
                          value={value}
                          onChange={(e) => setRate(k.code, c.code, e.target.value)}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <label className="hsa-label">Nota bajo el precio (la ve el cliente)
          <input className="hsa-input" maxLength={300} value={form.price_note} onChange={(e) => patch({ price_note: e.target.value })} placeholder="Ej.: El precio final se confirma al revisar la cocina." />
        </label>
      </section>

      <section className="hsa-panel">
        <h2>Mano de obra, duración y aprobaciones</h2>
        <p className="hsa-muted">
          La mano de obra se calcula al finalizar cada servicio con estas tarifas (fija por servicio o por hora trabajada, técnico y ayudante).
          Solo Gerencia puede corregirla en un servicio. La duración estimada sirve para detectar cruces de horario.
        </p>
        <div className="hsa-table-wrap">
          <table className="hsa-table">
            <thead>
              <tr><th>Servicio</th><th>Cálculo</th><th>Técnico (S/)</th><th>Ayudante (S/)</th><th>Duración (min)</th><th>Productos del inventario</th></tr>
            </thead>
            <tbody>
              {KIND_CODES.map((kind) => (
                <tr key={kind}>
                  <td><strong>{SERVICE_KINDS[kind].label}</strong></td>
                  <td>
                    <select className="hsa-input" value={form.labor_rates[kind].mode} onChange={(e) => patchKind('labor_rates', kind, { mode: e.target.value })}>
                      <option value="FIJO">Monto fijo por servicio</option>
                      <option value="POR_HORA">Por hora trabajada</option>
                    </select>
                  </td>
                  <td><input className="hsa-input" type="number" min="0" step="0.50" placeholder="0.00" value={form.labor_rates[kind].technician_rate} onChange={(e) => patchKind('labor_rates', kind, { technician_rate: e.target.value })} /></td>
                  <td><input className="hsa-input" type="number" min="0" step="0.50" placeholder="0.00" value={form.labor_rates[kind].helper_rate} onChange={(e) => patchKind('labor_rates', kind, { helper_rate: e.target.value })} /></td>
                  <td><input className="hsa-input" type="number" min="15" max="720" step="15" value={form.durations[kind]} onChange={(e) => patchKind('durations', kind, e.target.value)} /></td>
                  <td>
                    <label className="hsa-check">
                      <input type="checkbox" checked={form.approval_rules[kind].inventory} onChange={(e) => patchKind('approval_rules', kind, { inventory: e.target.checked })} />
                      Requieren aprobación
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hsa-muted">Los insumos comprados afuera por el repartidor siempre requieren la aprobación de Gerencia o Base.</p>
        <div className="hsa-form-grid">
          <label className="hsa-label">Almacén del que salen los productos de los servicios
            <select className="hsa-input" value={form.items_warehouse_id} onChange={(e) => patch({ items_warehouse_id: e.target.value })}>
              <option value="">Almacén principal{form.items_warehouse && !form.items_warehouse_id ? ` (${form.items_warehouse.name})` : ''}</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label className="hsa-label">Tiempo de traslado entre trabajos (min)
            <input className="hsa-input" type="number" min="0" max="180" step="5" value={form.travel_buffer_minutes} onChange={(e) => patch({ travel_buffer_minutes: e.target.value })} />
          </label>
        </div>
      </section>

      <TechniciansPanel />

      <div className="hsa-settings__grid">
        <OptionList
          title="Tipos de mantenimiento y reparación"
          hint="Trabajos que se eligen al generar el servicio. El precio es referencial (vacío = por cotizar)."
          items={form.maintenance_types}
          onChange={(list) => patch({ maintenance_types: list })}
          fields={[
            { key: 'label', placeholder: 'Nombre (ej. Cambio de válvula)', max: 80 },
            { key: 'description', placeholder: 'Descripción corta', max: 120 },
            { key: 'price', type: 'money', label: 'Precio S/', placeholder: 'Por cotizar' }
          ]}
          addLabel="Agregar tipo de trabajo"
          newItem={{ label: '', description: '', price: '' }}
        />
        <OptionList
          title="Zonas de atención"
          hint="Sugerencias al generar un servicio (también se puede escribir una zona nueva)."
          items={form.zones}
          onChange={(list) => patch({ zones: list })}
          fields={[{ key: 'label', placeholder: 'Zona (ej. San Miguel, Lima Norte)', max: 80 }]}
          addLabel="Agregar zona"
          newItem={{ label: '' }}
        />
        <OptionList
          title="Tipos de cocina"
          hint="Marca «Pide detalle» para que el cliente describa su cocina (ej. «Otro»)."
          items={form.kitchen_types}
          onChange={(list) => patch({ kitchen_types: list })}
          fields={[
            { key: 'label', placeholder: 'Nombre (ej. Cocina de 4 hornillas)', max: 80 },
            { key: 'needs_detail', type: 'check', label: 'Pide detalle al cliente' }
          ]}
          addLabel="Agregar tipo de cocina"
          newItem={{ label: '', needs_detail: false }}
        />
        <OptionList
          title="Tipos de limpieza"
          hint="Nivel de suciedad o tipo de servicio, con una descripción corta."
          items={form.cleaning_types}
          onChange={(list) => patch({ cleaning_types: list })}
          fields={[
            { key: 'label', placeholder: 'Nombre (ej. Lavado profundo)', max: 80 },
            { key: 'description', placeholder: 'Descripción (ej. Elimina grasa acumulada)', max: 120 }
          ]}
          addLabel="Agregar tipo de limpieza"
          newItem={{ label: '', description: '' }}
        />
        <OptionList
          title="Horarios"
          items={form.time_slots}
          onChange={(list) => patch({ time_slots: list })}
          hint="La hora de inicio y fin permite detectar cruces cuando el servicio no tiene hora exacta."
          fields={[
            { key: 'label', placeholder: 'Nombre (ej. Mañana)', max: 80 },
            { key: 'range', placeholder: 'Rango (ej. 8:00 a. m. – 12:00 m.)', max: 60 },
            { key: 'start', type: 'time', label: 'Desde' },
            { key: 'end', type: 'time', label: 'Hasta' }
          ]}
          addLabel="Agregar horario"
          newItem={{ label: '', range: '', start: '', end: '' }}
        />
        <section className="hsa-panel">
          <h2>Fechas que puede elegir el cliente</h2>
          <div className="hsa-form-grid">
            <label className="hsa-label">Anticipación mínima (días)
              <input className="hsa-input" type="number" min="0" max="30" value={form.min_days_ahead} onChange={(e) => patch({ min_days_ahead: e.target.value })} />
            </label>
            <label className="hsa-label">Hasta cuántos días adelante
              <input className="hsa-input" type="number" min="1" max="180" value={form.max_days_ahead} onChange={(e) => patch({ max_days_ahead: e.target.value })} />
            </label>
          </div>
          <p className="hsa-muted">0 = el cliente puede pedirlo para hoy mismo.</p>
        </section>
      </div>

      <div className="hsa-save-bar">
        {dirty && <span className="hsa-muted">Tienes cambios sin guardar</span>}
        <UiButton icon="check" loading={saving} onClick={save} disabled={!dirty}>Guardar cambios</UiButton>
      </div>
    </div>
  );
};

export default HomeServiceSettingsPage;
