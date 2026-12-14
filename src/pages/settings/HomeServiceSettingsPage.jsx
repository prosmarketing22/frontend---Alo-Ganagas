import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, UiButton, UiSwitch } from '../../components/ui';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { homeServiceService } from '../../services/homeServiceService';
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

/**
 * Configuración del servicio de Lavado de Cocina (solo Gerencia): activar el servicio,
 * opciones del formulario del cliente y tarifas por tipo de cocina × tipo de limpieza.
 * Una tarifa vacía = «Por cotizar» (Base coordina el precio con el cliente).
 */
export const HomeServiceSettingsPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const hydrate = (data) => {
    const rates = {};
    for (const k of data.kitchen_types) {
      rates[k.code] = {};
      for (const c of data.cleaning_types) {
        const v = data.rates?.[k.code]?.[c.code];
        rates[k.code][c.code] = v === null || v === undefined ? '' : String(v);
      }
    }
    setForm({ ...data, rates, price_note: data.price_note || '' });
    setDirty(false);
  };

  useEffect(() => {
    homeServiceService.getSettings()
      .then((r) => hydrate(r.data))
      .catch((err) => setError(err.message || 'No se pudo cargar la configuración'));
  }, []);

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
        price_note: form.price_note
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
        title="Servicios a Domicilio · Lavado de Cocina"
        subtitle="Tarifas generales y opciones que ve el cliente en la App. Base coordina el precio de cada solicitud, pero no cambia estas tarifas."
        actions={<UiButton variant="outline" icon="list" onClick={() => navigate('/home-services')}>Ver solicitudes</UiButton>}
      />

      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}
      {notice && <div className="hsa-alert hsa-alert--ok">✓ {notice}</div>}

      <section className="hsa-panel">
        <div className="hsa-panel__row">
          <div>
            <h2>Servicio disponible en la App</h2>
            <p className="hsa-muted">Si lo desactivas, el cliente verá el servicio como no disponible por ahora.</p>
          </div>
          <UiSwitch checked={form.is_enabled} onChange={(v) => patch({ is_enabled: v })} label={form.is_enabled ? 'Activo' : 'Desactivado'} />
        </div>
      </section>

      <section className="hsa-panel">
        <h2>Tarifas (S/)</h2>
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

      <div className="hsa-settings__grid">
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
          fields={[
            { key: 'label', placeholder: 'Nombre (ej. Mañana)', max: 80 },
            { key: 'range', placeholder: 'Rango (ej. 8:00 a. m. – 12:00 m.)', max: 60 }
          ]}
          addLabel="Agregar horario"
          newItem={{ label: '', range: '' }}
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
