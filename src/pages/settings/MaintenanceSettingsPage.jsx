// ============================================================
// MANTENIMIENTO TÉCNICO — configuración (solo GERENTE)
// - Tipos de servicio que el repartidor puede elegir (Preventivo, Correctivo…)
// - Un único checklist por tipo, ultra sencillo: texto libre, una u otra, lista desplegable
// - Qué pide el formulario según el tipo (diagnóstico, repuestos, fotos, mano de obra)
// - Listas del formulario (problemas, origen, equipos) y almacén de repuestos
// ============================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader, LineTabs, UiButton, StatusBadge } from '../../components/ui';
import { MtIcon, MT_TYPE_ICONS } from '../../components/maintenance/tech/MtIcon';
import { maintenanceTechService } from '../../services/maintenanceTechService';
import { CHECKLIST_ITEM_TYPES, FIELD_MODES, PHOTO_SLOTS } from '../../utils/maintenanceLabels';
import '../repartidor/RepartidorServicioMantenimientoPage.css';
import './MaintenanceSettingsPage.css';

const ICON_LABELS = { wrench: 'Llave', tools: 'Herramientas', gear: 'Engranaje', clipboard: 'Lista', flame: 'Llama', shield: 'Escudo' };

const NEW_TYPE = {
  id: null,
  name: '',
  description: '',
  icon: 'wrench',
  is_active: true,
  diagnosis_mode: 'OPTIONAL',
  parts_enabled: true,
  photo_rules: { ANTES: 'REQUIRED', PROBLEMA: 'OPTIONAL', DESPUES: 'REQUIRED' },
  default_labor_cost: 0,
  checklist: []
};

const newQuestion = () => ({
  id: `q-${Math.random().toString(16).slice(2, 10)}`,
  label: '',
  type: 'CHOICE',
  options: ['Sí', 'No'],
  required: true,
  optionsText: ''
});

// El checklist se edita con un campo de texto para las opciones de la lista desplegable
const toDraft = (type) => ({
  ...type,
  default_labor_cost: Number(type.default_labor_cost || 0),
  checklist: (type.checklist || []).map((q) => ({ ...q, optionsText: q.type === 'SELECT' ? q.options.join(', ') : '' }))
});

const fromDraft = (draft) => ({
  name: draft.name,
  description: draft.description,
  icon: draft.icon,
  is_active: draft.is_active,
  diagnosis_mode: draft.diagnosis_mode,
  parts_enabled: draft.parts_enabled,
  photo_rules: draft.photo_rules,
  default_labor_cost: draft.default_labor_cost === '' ? 0 : Number(draft.default_labor_cost),
  checklist: draft.checklist.map((q) => ({
    id: q.id,
    label: q.label,
    type: q.type,
    required: q.required,
    options: q.type === 'SELECT'
      ? q.optionsText.split(',').map((o) => o.trim()).filter(Boolean)
      : q.type === 'CHOICE' ? q.options : []
  }))
});

const Segmented = ({ value, options, onChange, size = 'md' }) => (
  <div className={`ms-seg ms-seg--${size}`} role="radiogroup">
    {options.map(([key, label]) => (
      <button key={key} type="button" role="radio" aria-checked={value === key} className={value === key ? 'is-on' : ''} onClick={() => onChange(key)}>
        {label}
      </button>
    ))}
  </div>
);

const ListEditor = ({ title, hint, items, onChange, placeholder }) => {
  const [text, setText] = useState('');
  const add = () => {
    const value = text.trim();
    if (!value || items.some((i) => i.toLowerCase() === value.toLowerCase())) return;
    onChange([...items, value]);
    setText('');
  };
  return (
    <section className="ms-card">
      <header className="ms-card__header"><h3>{title}</h3><span className="ms-count">{items.length}</span></header>
      {hint && <p className="ms-hint">{hint}</p>}
      <div className="ms-chips">
        {items.map((item) => (
          <span key={item} className="ms-chip">
            {item}
            <button type="button" onClick={() => onChange(items.filter((i) => i !== item))} aria-label={`Quitar ${item}`}><MtIcon name="close" size={13} /></button>
          </span>
        ))}
      </div>
      <div className="ms-add-row">
        <input
          className="ms-input"
          value={text}
          maxLength={80}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
        />
        <UiButton size="sm" variant="outline" icon="plus" onClick={add} disabled={!text.trim()}>Agregar</UiButton>
      </div>
    </section>
  );
};

export const MaintenanceSettingsPage = () => {
  const [tab, setTab] = useState('types');
  const [config, setConfig] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [lists, setLists] = useState(null);
  const [savingType, setSavingType] = useState(false);
  const [savingLists, setSavingLists] = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(async (keepId) => {
    try {
      const response = await maintenanceTechService.getConfig();
      const data = response.data;
      setConfig(data);
      setLists({
        problem_types: data.settings.problem_types,
        failure_origins: data.settings.failure_origins,
        equipment_types: data.settings.equipment_types,
        parts_warehouse_id: data.settings.parts_warehouse_id || ''
      });
      const target = data.types.find((t) => t.id === keepId) || data.types[0];
      if (target) {
        setSelectedId(target.id);
        setDraft(toDraft(target));
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo cargar la configuración' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const savedType = config?.types.find((t) => t.id === selectedId);
  const typeDirty = useMemo(() => {
    if (!draft) return false;
    if (!draft.id) return true;
    return savedType ? JSON.stringify(fromDraft(draft)) !== JSON.stringify(fromDraft(toDraft(savedType))) : false;
  }, [draft, savedType]);

  const listsDirty = useMemo(() => {
    if (!config || !lists) return false;
    const s = config.settings;
    return JSON.stringify(lists) !== JSON.stringify({
      problem_types: s.problem_types,
      failure_origins: s.failure_origins,
      equipment_types: s.equipment_types,
      parts_warehouse_id: s.parts_warehouse_id || ''
    });
  }, [config, lists]);

  const selectType = (type) => {
    if (typeDirty && !window.confirm('Tienes cambios sin guardar en este tipo. ¿Descartarlos?')) return;
    setMessage(null);
    setSelectedId(type ? type.id : 'new');
    setDraft(type ? toDraft(type) : { ...NEW_TYPE, checklist: [newQuestion()] });
  };

  const updateDraft = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));
  const updatePhoto = (slot, mode) => setDraft((prev) => ({ ...prev, photo_rules: { ...prev.photo_rules, [slot]: mode } }));
  const updateQuestion = (index, patch) => setDraft((prev) => ({
    ...prev,
    checklist: prev.checklist.map((q, i) => {
      if (i !== index) return q;
      const next = { ...q, ...patch };
      if (patch.type === 'CHOICE' && q.type !== 'CHOICE') next.options = ['Sí', 'No'];
      if (patch.type === 'SELECT' && !next.optionsText) next.optionsText = '';
      return next;
    })
  }));
  const moveQuestion = (index, delta) => setDraft((prev) => {
    const list = [...prev.checklist];
    const target = index + delta;
    if (target < 0 || target >= list.length) return prev;
    [list[index], list[target]] = [list[target], list[index]];
    return { ...prev, checklist: list };
  });
  const removeQuestion = (index) => setDraft((prev) => ({ ...prev, checklist: prev.checklist.filter((_, i) => i !== index) }));

  const saveType = async () => {
    setSavingType(true);
    setMessage(null);
    try {
      const payload = fromDraft(draft);
      const response = draft.id
        ? await maintenanceTechService.updateType(draft.id, payload)
        : await maintenanceTechService.createType(payload);
      await load(response.data.id);
      setMessage({ type: 'success', text: `"${response.data.name}" guardado. El repartidor ya lo ve en su formulario.` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo guardar', list: err.data?.errors });
    } finally {
      setSavingType(false);
    }
  };

  const deleteType = async () => {
    if (!draft?.id || !window.confirm(`¿Eliminar el tipo "${draft.name}"? Esta acción no se puede deshacer.`)) return;
    try {
      await maintenanceTechService.deleteType(draft.id);
      setMessage({ type: 'success', text: 'Tipo de servicio eliminado.' });
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const moveType = async (index, delta) => {
    const ids = config.types.map((t) => t.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await maintenanceTechService.reorderTypes(ids);
      await load(selectedId);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const saveLists = async () => {
    setSavingLists(true);
    setMessage(null);
    try {
      await maintenanceTechService.updateSettings({ ...lists, parts_warehouse_id: lists.parts_warehouse_id || null });
      await load(selectedId);
      setMessage({ type: 'success', text: 'Listas del formulario guardadas.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo guardar' });
    } finally {
      setSavingLists(false);
    }
  };

  if (!config || !lists) {
    return (
      <div className="ms-page">
        <PageHeader icon="settings" title="Mantenimiento técnico" />
        <p className="ms-state">{message?.text || 'Cargando configuración…'}</p>
      </div>
    );
  }

  const mainWarehouse = config.warehouses.find((w) => w.is_main) || config.warehouses[0];
  const previewType = draft;

  return (
    <div className="ms-page">
      <PageHeader
        icon="settings"
        title="Mantenimiento técnico"
        subtitle="Configura lo que el repartidor llena desde el celular: tipos de servicio, su checklist y las listas del formulario."
      />

      <LineTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'types', label: `Tipos de servicio y checklist (${config.types.length})` },
          { value: 'lists', label: 'Listas del formulario y repuestos' }
        ]}
      />

      {message && (
        <div className={`ms-message ms-message--${message.type}`} role="status">
          <strong>{message.text}</strong>
          {message.list?.length > 1 && <ul>{message.list.slice(1).map((m) => <li key={m}>{m}</li>)}</ul>}
        </div>
      )}

      {tab === 'types' && (
        <div className="ms-layout">
          <aside className="ms-types">
            <UiButton icon="plus" onClick={() => selectType(null)} className="ms-types__new">Nuevo tipo de servicio</UiButton>
            <ul>
              {config.types.map((t, index) => (
                <li key={t.id} className={`ms-type ${selectedId === t.id ? 'is-selected' : ''} ${t.is_active ? '' : 'is-inactive'}`}>
                  <button type="button" className="ms-type__main" onClick={() => selectType(t)}>
                    <span className="ms-type__icon"><MtIcon name={t.icon} size={22} /></span>
                    <span className="ms-type__text">
                      <strong>{t.name}</strong>
                      <span>{t.checklist.length} pregunta{t.checklist.length !== 1 ? 's' : ''} · {t.services_count} servicio{t.services_count !== 1 ? 's' : ''}</span>
                    </span>
                    {!t.is_active && <StatusBadge tone="gray" size="sm">Inactivo</StatusBadge>}
                  </button>
                  <span className="ms-type__order">
                    <button type="button" onClick={() => moveType(index, -1)} disabled={index === 0} aria-label={`Subir ${t.name}`}><MtIcon name="chevronUp" size={14} /></button>
                    <button type="button" onClick={() => moveType(index, 1)} disabled={index === config.types.length - 1} aria-label={`Bajar ${t.name}`}><MtIcon name="chevronDown" size={14} /></button>
                  </span>
                </li>
              ))}
              {selectedId === 'new' && (
                <li className="ms-type is-selected">
                  <span className="ms-type__main">
                    <span className="ms-type__icon"><MtIcon name={draft.icon} size={22} /></span>
                    <span className="ms-type__text"><strong>{draft.name || 'Nuevo tipo'}</strong><span>Sin guardar</span></span>
                  </span>
                </li>
              )}
            </ul>
            <p className="ms-hint">El orden de esta lista es el orden de los botones en el celular del repartidor.</p>
          </aside>

          {draft && (
            <div className="ms-editor">
              <section className="ms-card">
                <header className="ms-card__header">
                  <h3>{draft.id ? `Editar "${savedType?.name || draft.name}"` : 'Nuevo tipo de servicio'}</h3>
                  <label className="ms-switch">
                    <input type="checkbox" checked={draft.is_active} onChange={(e) => updateDraft('is_active', e.target.checked)} />
                    <span className="ms-switch__track"><span className="ms-switch__thumb" /></span>
                    {draft.is_active ? 'Activo' : 'Inactivo'}
                  </label>
                </header>
                <div className="ms-row2">
                  <label className="ms-field">
                    <span>Nombre</span>
                    <input className="ms-input" value={draft.name} maxLength={60} onChange={(e) => updateDraft('name', e.target.value)} placeholder="Ej.: Revisión de terma" />
                  </label>
                  <label className="ms-field">
                    <span>Descripción (opcional)</span>
                    <input className="ms-input" value={draft.description || ''} maxLength={255} onChange={(e) => updateDraft('description', e.target.value)} placeholder="Para qué se usa este tipo" />
                  </label>
                </div>
                <div className="ms-field">
                  <span>Ícono del botón</span>
                  <div className="ms-icons">
                    {MT_TYPE_ICONS.map((icon) => (
                      <button key={icon} type="button" className={draft.icon === icon ? 'is-on' : ''} onClick={() => updateDraft('icon', icon)} title={ICON_LABELS[icon]} aria-label={ICON_LABELS[icon]}>
                        <MtIcon name={icon} size={24} strokeWidth={1.8} />
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="ms-card">
                <header className="ms-card__header"><h3>Qué pide el formulario con este tipo</h3></header>
                <div className="ms-rules">
                  <div className="ms-rule">
                    <span><MtIcon name="stethoscope" size={16} /> Diagnóstico técnico</span>
                    <Segmented value={draft.diagnosis_mode} options={Object.entries(FIELD_MODES)} onChange={(v) => updateDraft('diagnosis_mode', v)} />
                  </div>
                  <div className="ms-rule">
                    <span><MtIcon name="box" size={16} /> Repuestos y materiales</span>
                    <Segmented value={draft.parts_enabled ? 'Y' : 'N'} options={[['Y', 'Se pide'], ['N', 'No se pide']]} onChange={(v) => updateDraft('parts_enabled', v === 'Y')} />
                  </div>
                  {PHOTO_SLOTS.map(({ key, label }) => (
                    <div className="ms-rule" key={key}>
                      <span><MtIcon name="camera" size={16} /> Foto “{label}”</span>
                      <Segmented value={draft.photo_rules[key]} options={Object.entries(FIELD_MODES)} onChange={(v) => updatePhoto(key, v)} />
                    </div>
                  ))}
                  <div className="ms-rule">
                    <span><MtIcon name="wrench" size={16} /> Mano de obra sugerida</span>
                    <span className="ms-money">
                      S/
                      <input className="ms-input" type="number" min="0" step="0.5" value={draft.default_labor_cost} onChange={(e) => updateDraft('default_labor_cost', e.target.value)} />
                    </span>
                  </div>
                </div>
                <p className="ms-hint">Acciones realizadas, resultado, seguimiento y conformidad del cliente se piden siempre.</p>
              </section>

              <section className="ms-card">
                <header className="ms-card__header">
                  <h3>Checklist de “{draft.name || 'este tipo'}”</h3>
                  <span className="ms-count">{draft.checklist.length}</span>
                </header>
                <p className="ms-hint">Un solo checklist por tipo. Preguntas cortas con 3 formas de responder: <b>Texto libre</b>, <b>Una u otra</b> o <b>Lista desplegable</b>.</p>

                <ol className="ms-questions">
                  {draft.checklist.map((q, index) => (
                    <li key={q.id} className="ms-question">
                      <span className="ms-question__n">{index + 1}</span>
                      <div className="ms-question__body">
                        <div className="ms-question__main">
                          <input className="ms-input" value={q.label} maxLength={120} placeholder="Escribe la pregunta" onChange={(e) => updateQuestion(index, { label: e.target.value })} />
                          <select className="ms-input ms-select" value={q.type} onChange={(e) => updateQuestion(index, { type: e.target.value })}>
                            {Object.entries(CHECKLIST_ITEM_TYPES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
                          </select>
                        </div>
                        {q.type === 'CHOICE' && (
                          <div className="ms-question__options">
                            <input className="ms-input" value={q.options[0] || ''} maxLength={40} onChange={(e) => updateQuestion(index, { options: [e.target.value, q.options[1] || ''] })} aria-label="Primera respuesta" />
                            <span>o</span>
                            <input className="ms-input" value={q.options[1] || ''} maxLength={40} onChange={(e) => updateQuestion(index, { options: [q.options[0] || '', e.target.value] })} aria-label="Segunda respuesta" />
                          </div>
                        )}
                        {q.type === 'SELECT' && (
                          <input className="ms-input" value={q.optionsText} placeholder="Opciones separadas por coma. Ej.: Bueno, Regular, Malo" onChange={(e) => updateQuestion(index, { optionsText: e.target.value })} />
                        )}
                        <label className="ms-check">
                          <input type="checkbox" checked={q.required} onChange={(e) => updateQuestion(index, { required: e.target.checked })} />
                          Obligatoria
                        </label>
                      </div>
                      <span className="ms-question__tools">
                        <button type="button" onClick={() => moveQuestion(index, -1)} disabled={index === 0} aria-label="Subir pregunta"><MtIcon name="chevronUp" size={15} /></button>
                        <button type="button" onClick={() => moveQuestion(index, 1)} disabled={index === draft.checklist.length - 1} aria-label="Bajar pregunta"><MtIcon name="chevronDown" size={15} /></button>
                        <button type="button" className="is-danger" onClick={() => removeQuestion(index)} aria-label="Quitar pregunta"><MtIcon name="trash" size={15} /></button>
                      </span>
                    </li>
                  ))}
                </ol>
                <UiButton variant="outline" icon="plus" onClick={() => setDraft((prev) => ({ ...prev, checklist: [...prev.checklist, newQuestion()] }))} disabled={draft.checklist.length >= 25}>
                  Agregar pregunta
                </UiButton>
              </section>

              <div className="ms-actions">
                {draft.id && savedType?.services_count === 0 && (
                  <UiButton variant="danger" icon="trash" onClick={deleteType}>Eliminar tipo</UiButton>
                )}
                <span className="ms-actions__spacer" />
                <UiButton variant="ghost" onClick={() => (savedType ? setDraft(toDraft(savedType)) : selectType(config.types[0]))} disabled={!typeDirty || savingType}>Descartar cambios</UiButton>
                <UiButton icon="check" onClick={saveType} loading={savingType} disabled={!typeDirty}>Guardar tipo</UiButton>
              </div>
            </div>
          )}

          {draft && (
            <aside className="ms-preview">
              <span className="ms-preview__label"><MtIcon name="eye" size={14} /> Así lo verá el repartidor</span>
              <div className="ms-phone mt-page">
                <div className="mt-section">
                  <div className="mt-section__title"><MtIcon name="clipboard" size={18} className="mt-section__icon" /><h3>Tipo de servicio<span className="mt-req">*</span></h3></div>
                  <div className="mt-types mt-types--1">
                    <div className="mt-type mt-type--on">
                      <MtIcon name={previewType.icon} size={26} strokeWidth={1.8} />
                      <span>{previewType.name || 'Nuevo tipo'}</span>
                      <span className="mt-type__check"><MtIcon name="check" size={12} strokeWidth={3.4} /></span>
                    </div>
                  </div>
                </div>
                {previewType.checklist.length > 0 && (
                  <div className="mt-section">
                    <div className="mt-section__title"><MtIcon name="clipboardCheck" size={18} className="mt-section__icon" /><h3>Checklist · {previewType.name || 'Nuevo tipo'}</h3></div>
                    <div className="mt-checklist">
                      {previewType.checklist.map((q) => (
                        <div key={q.id} className={`mt-check mt-check--${q.type.toLowerCase()}`}>
                          <span className="mt-check__label">{q.label || 'Pregunta sin texto'}{q.required && <span className="mt-req">*</span>}</span>
                          {q.type === 'CHOICE' && (
                            <div className="mt-yesno">
                              {q.options.map((o, i) => <span key={`${o}-${i}`} className="mt-yesno__btn">{o || '…'}</span>)}
                            </div>
                          )}
                          {q.type === 'SELECT' && (
                            <select className="mt-select" defaultValue="" aria-label={q.label}>
                              <option value="">Seleccionar…</option>
                              {q.optionsText.split(',').map((o) => o.trim()).filter(Boolean).map((o) => <option key={o}>{o}</option>)}
                            </select>
                          )}
                          {q.type === 'TEXT' && <input className="mt-input" placeholder="Escribe aquí…" readOnly />}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <ul className="ms-preview__rules">
                  <li>Diagnóstico: <b>{FIELD_MODES[previewType.diagnosis_mode]}</b></li>
                  <li>Repuestos: <b>{previewType.parts_enabled ? 'Se pide' : 'No se pide'}</b></li>
                  <li>Fotos: <b>{PHOTO_SLOTS.filter((s) => previewType.photo_rules[s.key] !== 'HIDDEN').map((s) => `${s.label}${previewType.photo_rules[s.key] === 'REQUIRED' ? '*' : ''}`).join(', ') || 'No se piden'}</b></li>
                </ul>
              </div>
            </aside>
          )}
        </div>
      )}

      {tab === 'lists' && (
        <div className="ms-lists">
          <ListEditor
            title="Tipos de problema"
            hint="Opciones de “Tipo de problema” en el diagnóstico técnico."
            items={lists.problem_types}
            onChange={(v) => setLists((prev) => ({ ...prev, problem_types: v }))}
            placeholder="Ej.: Fuga de gas"
          />
          <ListEditor
            title="Origen del problema"
            hint="Opciones de “Origen del problema” en el diagnóstico técnico."
            items={lists.failure_origins}
            onChange={(v) => setLists((prev) => ({ ...prev, failure_origins: v }))}
            placeholder="Ej.: Desgaste"
          />
          <ListEditor
            title="Tipos de equipo"
            hint="Con qué tipo se registra un equipo nuevo del cliente (historial por equipo)."
            items={lists.equipment_types}
            onChange={(v) => setLists((prev) => ({ ...prev, equipment_types: v }))}
            placeholder="Ej.: Terma a gas"
          />
          <section className="ms-card">
            <header className="ms-card__header"><h3>Repuestos y materiales</h3></header>
            <p className="ms-hint">
              El repartidor elige los repuestos entre los productos del catálogo de tipo <b>Accesorio</b>, con su costo y stock.
              Al registrar el servicio se descuentan de este almacén (movimiento de salida en Inventario).
            </p>
            <label className="ms-field">
              <span>Almacén de repuestos</span>
              <select className="ms-input ms-select" value={lists.parts_warehouse_id} onChange={(e) => setLists((prev) => ({ ...prev, parts_warehouse_id: e.target.value ? Number(e.target.value) : '' }))}>
                <option value="">Almacén principal{mainWarehouse ? ` (${mainWarehouse.name})` : ''}</option>
                {config.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}{w.is_main ? ' · principal' : ''}</option>)}
              </select>
            </label>
          </section>

          <div className="ms-actions ms-lists__actions">
            <span className="ms-actions__spacer" />
            <UiButton
              variant="ghost"
              onClick={() => setLists({
                problem_types: config.settings.problem_types,
                failure_origins: config.settings.failure_origins,
                equipment_types: config.settings.equipment_types,
                parts_warehouse_id: config.settings.parts_warehouse_id || ''
              })}
              disabled={!listsDirty || savingLists}
            >
              Descartar cambios
            </UiButton>
            <UiButton icon="check" onClick={saveLists} loading={savingLists} disabled={!listsDirty}>Guardar listas</UiButton>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaintenanceSettingsPage;
