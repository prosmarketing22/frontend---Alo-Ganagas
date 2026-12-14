// ============================================================
// SERVICIO DE MANTENIMIENTO (repartidor) — réplica de 1.png
// Registro técnico completo desde el celular: equipo, tipo de servicio + checklist,
// resultado, seguridad, diagnóstico, acciones, repuestos del catálogo, costos, fotos,
// recomendaciones, seguimiento y conformidad del cliente con firma digital.
// El avance se guarda en el celular (borrador) por si la app se cierra al usar la cámara.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { maintenanceTechService } from '../../services/maintenanceTechService';
import { prepareVoucherFile } from '../../utils/imageCompression';
import { getUploadUrl } from '../../config/api.config';
import { ProductImage } from '../../components/portal/order/ProductImage';
import { MtIcon } from '../../components/maintenance/tech/MtIcon';
import { PartsPickerSheet } from '../../components/maintenance/tech/PartsPickerSheet';
import { SignaturePadModal } from '../../components/maintenance/tech/SignaturePadModal';
import {
  MAINTENANCE_RESULTS, MAINTENANCE_SEVERITIES, PHOTO_SLOTS, formatMoney, formatDateOnly, formatDateLima
} from '../../utils/maintenanceLabels';
import './RepartidorServicioMantenimientoPage.css';

const DRAFT_VERSION = 1;
const ACTIONS_MAX = 500;
const RECOMMENDATIONS_MAX = 300;

// Selección de equipo vacía (sin equipo existente ni nuevo)
const NO_EQUIPMENT = {
  equipment_id: null,
  new_equipment: false,
  new_equipment_type: '',
  new_equipment_description: ''
};

const EMPTY_FORM = {
  ...NO_EQUIPMENT,
  service_type_id: null,
  checklist_answers: {},
  result: '',
  customer_informed: null,
  equipment_out_of_service: null,
  problem_type: '',
  severity: '',
  failure_origin: '',
  actions_taken: '',
  parts: [],
  labor_cost: '',
  labor_touched: false,
  photos: {},
  recommendations: '',
  follow_up_required: false,
  follow_up_reason: '',
  follow_up_pending_work: '',
  next_maintenance_date: '',
  conformity_name: '',
  conformity_dni: '',
  customer_signature: '',
  customer_conformity: false
};

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const mapsUrl = (schedule) => {
  if (schedule.latitude && schedule.longitude) {
    return `https://www.google.com/maps/dir/?api=1&destination=${schedule.latitude},${schedule.longitude}`;
  }
  const address = [schedule.visit_address || schedule.customer_address, schedule.district].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
};

// ---------- Validación (misma regla que el backend, para guiar al técnico) ----------
const validateForm = (form, { type, equipmentTypes, catalogById, today }) => {
  const errors = {};
  const add = (section, message) => {
    if (!errors[section]) errors[section] = [];
    errors[section].push(message);
  };

  if (!form.new_equipment && !form.equipment_id) add('equipment', 'Selecciona el equipo atendido');
  if (form.new_equipment && !equipmentTypes.includes(form.new_equipment_type)) add('equipment', 'Elige el tipo del nuevo equipo');

  if (!type) {
    add('type', 'Selecciona el tipo de servicio');
    return errors;
  }

  (type.checklist || []).forEach((q) => {
    if (q.required && !(form.checklist_answers[q.id] || '').trim()) add('checklist', `Responde: "${q.label}"`);
  });

  if (!form.result) add('result', 'Selecciona el resultado del servicio');
  if (form.result === 'INOPERATIVO') {
    if (form.customer_informed === null) add('safety', 'Indica si se informó al cliente');
    if (form.equipment_out_of_service === null) add('safety', 'Indica si el equipo quedó fuera de uso');
  }

  if (type.diagnosis_mode === 'REQUIRED') {
    if (!form.problem_type) add('diagnosis', 'Selecciona el tipo de problema');
    if (!form.severity) add('diagnosis', 'Selecciona el nivel de gravedad');
  }

  if (form.actions_taken.trim().length < 3) add('actions', 'Describe las acciones realizadas');

  if (type.parts_enabled) {
    form.parts.forEach((part) => {
      const product = catalogById.get(part.product_id);
      const qty = Number(part.quantity);
      if (!product) add('parts', 'Un repuesto ya no está disponible; quítalo');
      else if (!(qty > 0)) add('parts', `Cantidad no válida en "${product.name}"`);
      else if (!product.allows_decimals && !Number.isInteger(qty)) add('parts', `"${product.name}" se cuenta en unidades enteras`);
      else if (qty > product.stock) add('parts', `Stock insuficiente de "${product.name}" (disponible ${product.stock})`);
    });
  }

  const labor = form.labor_cost === '' ? 0 : Number(form.labor_cost);
  if (!Number.isFinite(labor) || labor < 0) add('labor', 'La mano de obra no es válida');

  PHOTO_SLOTS.forEach(({ key, label }) => {
    if (type.photo_rules?.[key] === 'REQUIRED' && !form.photos[key]) add('photos', `Falta la foto "${label}"`);
  });

  if (form.next_maintenance_date && form.next_maintenance_date < today) add('follow', 'La próxima fecha no puede ser anterior a hoy');
  if (form.follow_up_required) {
    if (!form.follow_up_reason.trim()) add('follow', 'Indica el motivo del seguimiento');
    if (!form.follow_up_pending_work.trim()) add('follow', 'Describe el trabajo pendiente');
    if (!form.next_maintenance_date) add('follow', 'Indica la fecha de la próxima visita');
  }

  if (form.conformity_name.trim().length < 3) add('conformity', 'Ingresa el nombre de quien da la conformidad');
  if (!/^[A-Za-z0-9]{8,12}$/.test(form.conformity_dni.trim())) add('conformity', 'Ingresa un DNI válido (8 dígitos)');
  if (!form.customer_signature) add('conformity', 'Falta la firma del cliente');
  if (!form.customer_conformity) add('accept', 'Confirma que el cliente está informado y conforme');

  return errors;
};

const SECTION_ORDER = ['equipment', 'type', 'checklist', 'result', 'safety', 'diagnosis', 'actions', 'parts', 'labor', 'photos', 'follow', 'conformity', 'accept'];

// ---------- Piezas visuales ----------
const SectionTitle = ({ icon, title, required, children }) => (
  <div className="mt-section__title">
    <MtIcon name={icon} size={20} className="mt-section__icon" />
    <h3>{title}{required && <span className="mt-req">*</span>}</h3>
    {children}
  </div>
);

const SectionErrors = ({ messages }) => (messages?.length ? (
  <ul className="mt-section__errors" role="alert">
    {messages.map((m) => <li key={m}>{m}</li>)}
  </ul>
) : null);

const YesNo = ({ value, onChange, options = ['Sí', 'No'], values = [true, false], name }) => (
  <div className="mt-yesno" role="radiogroup" aria-label={name}>
    {options.map((label, i) => (
      <button
        key={label}
        type="button"
        role="radio"
        aria-checked={value === values[i]}
        className={`mt-yesno__btn ${value === values[i] ? 'mt-yesno__btn--on' : ''}`}
        onClick={() => onChange(values[i])}
      >
        {label}
      </button>
    ))}
  </div>
);

const Counter = ({ value, max }) => <span className="mt-counter">{value.length} / {max}</span>;

export const RepartidorServicioMantenimientoPage = () => {
  const { scheduleId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const draftKey = `mt-draft:v${DRAFT_VERSION}:${user?.id || 'anon'}:${scheduleId}`;

  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [draftRestored, setDraftRestored] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [done, setDone] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [signPreview, setSignPreview] = useState(null);
  const [uploads, setUploads] = useState({}); // slot -> { status, preview, file, error }
  const [viewer, setViewer] = useState(null);
  // Editor "Registrar equipo nuevo": null = cerrado; { previous, error } = abierto
  const [equipmentEditor, setEquipmentEditor] = useState(null);
  const cameraInputs = useRef({});
  const galleryInputs = useRef({});
  const loaded = useRef(false);

  // ---------- Carga ----------
  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await maintenanceTechService.getForm(scheduleId);
      const payload = response.data;
      setData(payload);

      let restored = null;
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw) restored = JSON.parse(raw)?.form || null;
      } catch { restored = null; }

      if (restored) {
        setForm({ ...EMPTY_FORM, ...restored });
        setDraftRestored(true);
        // Un equipo nuevo a medio registrar vuelve a mostrarse en el editor
        if (restored.new_equipment && !restored.new_equipment_type) {
          setEquipmentEditor({ previous: { ...NO_EQUIPMENT }, error: null });
        }
      } else {
        const { schedule, equipment, suggested_type_id: suggestedTypeId, types } = payload;
        const initialType = types.find((t) => t.id === suggestedTypeId) || (types.length === 1 ? types[0] : null);
        setForm({
          ...EMPTY_FORM,
          service_type_id: initialType?.id || null,
          labor_cost: initialType && Number(initialType.default_labor_cost) > 0 ? String(initialType.default_labor_cost) : '',
          equipment_id: equipment.length === 1 ? equipment[0].id : null,
          new_equipment: equipment.length === 0,
          conformity_name: schedule.customer_name || '',
          conformity_dni: (schedule.customer_dni || '').replace(/\s/g, '')
        });
        // Cliente sin equipos: se abre directamente el registro del equipo nuevo
        if (equipment.length === 0) {
          setEquipmentEditor({ previous: { ...NO_EQUIPMENT }, error: null });
        }
      }
      loaded.current = true;
    } catch (error) {
      if (error.data?.code === 'ALREADY_COMPLETED') {
        localStorage.removeItem(draftKey);
        setDone({ already: true });
      } else {
        setLoadError(error.message || 'No se pudo cargar el mantenimiento');
      }
    }
  }, [scheduleId, draftKey]);

  useEffect(() => { load(); }, [load]);

  // ---------- Borrador local ----------
  useEffect(() => {
    if (!loaded.current || done) return undefined;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ v: DRAFT_VERSION, savedAt: Date.now(), form }));
      } catch { /* almacenamiento lleno: el formulario sigue funcionando */ }
    }, 400);
    return () => clearTimeout(timer);
  }, [form, draftKey, done]);

  // Liberar vistas previas locales de fotos al salir
  const uploadsRef = useRef(uploads);
  uploadsRef.current = uploads;
  useEffect(() => () => {
    Object.values(uploadsRef.current).forEach((u) => u?.preview && URL.revokeObjectURL(u.preview));
  }, []);

  const update = (field, value) => {
    setServerError(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // ---------- Derivados ----------
  const types = data?.types || [];
  const type = types.find((t) => t.id === form.service_type_id) || null;
  const settings = data?.settings || { problem_types: [], failure_origins: [], equipment_types: [], severities: [] };
  const catalog = data?.parts_catalog || [];
  const catalogById = useMemo(() => new Map(catalog.map((p) => [p.id, p])), [catalog]);
  const visibleSlots = PHOTO_SLOTS.filter((s) => type && type.photo_rules?.[s.key] !== 'HIDDEN');
  const photosRequired = visibleSlots.some((s) => type?.photo_rules?.[s.key] === 'REQUIRED');

  // Repuestos a precio de venta (igual que el cierre en el backend), nunca al costo de compra
  const partsCost = useMemo(() => {
    if (!type?.parts_enabled) return 0;
    return round2(form.parts.reduce((sum, part) => {
      const product = catalogById.get(part.product_id);
      return sum + (product ? Number(product.unit_price) * (Number(part.quantity) || 0) : 0);
    }, 0));
  }, [form.parts, catalogById, type]);
  const laborCost = form.labor_cost === '' ? 0 : Math.max(0, Number(form.labor_cost) || 0);
  const totalCost = round2(partsCost + laborCost);

  const errors = useMemo(() => (data ? validateForm(form, {
    type,
    equipmentTypes: settings.equipment_types,
    catalogById,
    today: data.today
  }) : {}), [form, type, settings.equipment_types, catalogById, data]);
  const sectionErrors = (key) => (showErrors ? errors[key] : null);
  const sectionClass = (key) => `mt-section ${showErrors && errors[key] ? 'mt-section--error' : ''}`;

  // ---------- Equipo atendido ----------
  // El equipo nuevo se registra en la ficha del cliente al guardar el servicio
  // (misma transacción en el backend); aquí solo se arma y se selecciona.
  const pickEquipment = (fields) => {
    setServerError(null);
    setForm((prev) => ({ ...prev, ...fields }));
  };

  const openEquipmentEditor = () => {
    setEquipmentEditor({
      previous: {
        equipment_id: form.equipment_id,
        new_equipment: form.new_equipment,
        new_equipment_type: form.new_equipment_type,
        new_equipment_description: form.new_equipment_description
      },
      error: null
    });
    pickEquipment({ new_equipment: true, equipment_id: null });
  };

  const confirmNewEquipment = () => {
    if (!settings.equipment_types.includes(form.new_equipment_type)) {
      setEquipmentEditor((prev) => ({ ...prev, error: 'Elige el tipo de equipo para agregarlo' }));
      return;
    }
    setEquipmentEditor(null);
  };

  const cancelEquipmentEditor = () => {
    pickEquipment(equipmentEditor?.previous || NO_EQUIPMENT);
    setEquipmentEditor(null);
  };

  const removeNewEquipment = () => {
    const customerEquipment = data?.equipment || [];
    pickEquipment({ ...NO_EQUIPMENT, equipment_id: customerEquipment.length === 1 ? customerEquipment[0].id : null });
  };

  // ---------- Tipo de servicio ----------
  const selectType = (t) => {
    setServerError(null);
    setForm((prev) => ({
      ...prev,
      service_type_id: t.id,
      labor_cost: prev.labor_touched ? prev.labor_cost : (Number(t.default_labor_cost) > 0 ? String(t.default_labor_cost) : '')
    }));
  };

  const setAnswer = (id, value) => setForm((prev) => ({ ...prev, checklist_answers: { ...prev.checklist_answers, [id]: value } }));

  const selectResult = (result) => {
    setServerError(null);
    setForm((prev) => ({
      ...prev,
      result,
      customer_informed: result === 'INOPERATIVO' ? prev.customer_informed : null,
      equipment_out_of_service: result === 'INOPERATIVO' ? prev.equipment_out_of_service : null
    }));
  };

  // ---------- Repuestos ----------
  const addPart = (product) => {
    setForm((prev) => {
      if (prev.parts.some((p) => p.product_id === product.id)) return prev;
      return { ...prev, parts: [...prev.parts, { product_id: product.id, quantity: 1 }] };
    });
  };
  const setPartQty = (productId, quantity) => {
    setForm((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.product_id === productId ? { ...p, quantity } : p)) }));
  };
  const stepPart = (productId, delta) => {
    const part = form.parts.find((p) => p.product_id === productId);
    const next = round2(Math.max(1, (Number(part?.quantity) || 0) + delta));
    setPartQty(productId, next);
  };
  const removePart = (productId) => setForm((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.product_id !== productId) }));

  // ---------- Fotos ----------
  const openCamera = (slot) => cameraInputs.current[slot]?.click();
  const openGallery = (slot) => galleryInputs.current[slot]?.click();

  const uploadSlot = async (slot, file) => {
    setUploads((prev) => ({ ...prev, [slot]: { ...prev[slot], status: 'uploading', error: null, file } }));
    try {
      const response = await maintenanceTechService.uploadPhoto(scheduleId, slot, file);
      setForm((prev) => ({ ...prev, photos: { ...prev.photos, [slot]: response.data.url } }));
      setUploads((prev) => {
        if (prev[slot]?.preview) URL.revokeObjectURL(prev[slot].preview);
        const { [slot]: _removed, ...rest } = prev;
        return rest;
      });
    } catch (error) {
      setUploads((prev) => ({ ...prev, [slot]: { ...prev[slot], status: 'error', error: error.message || 'No se pudo subir la foto' } }));
    }
  };

  const handleFile = async (event, slot) => {
    const original = event.target.files?.[0];
    event.target.value = '';
    if (!slot || !original) return;
    const file = await prepareVoucherFile(original, { maxDimension: 1600, quality: 0.8 });
    const preview = URL.createObjectURL(file);
    setUploads((prev) => {
      if (prev[slot]?.preview) URL.revokeObjectURL(prev[slot].preview);
      return { ...prev, [slot]: { status: 'uploading', preview, file, error: null } };
    });
    setViewer(null);
    uploadSlot(slot, file);
  };

  const removePhoto = (slot) => {
    setForm((prev) => {
      const { [slot]: _removed, ...rest } = prev.photos;
      return { ...prev, photos: rest };
    });
    setUploads((prev) => {
      if (!prev[slot]) return prev;
      if (prev[slot].preview) URL.revokeObjectURL(prev[slot].preview);
      const { [slot]: _removed, ...rest } = prev;
      return rest;
    });
    setViewer(null);
  };

  // ---------- Firma ----------
  const saveSignature = async ({ blob, dataUrl }) => {
    const file = new File([blob], 'firma.png', { type: 'image/png' });
    const response = await maintenanceTechService.uploadPhoto(scheduleId, 'FIRMA', file);
    setSignPreview(dataUrl);
    update('customer_signature', response.data.url);
    setSignOpen(false);
  };

  // ---------- Guardar ----------
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setShowErrors(true);
    setServerError(null);

    const firstError = SECTION_ORDER.find((key) => errors[key]);
    if (Object.values(uploads).some((u) => u.status === 'uploading')) {
      setServerError({ message: 'Espera a que terminen de subir las fotos' });
      return;
    }
    if (firstError) {
      document.getElementById(`mt-sec-${firstError}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const payload = {
      service_type_id: type.id,
      equipment_id: form.new_equipment ? null : form.equipment_id,
      new_equipment_type: form.new_equipment ? form.new_equipment_type : null,
      new_equipment_description: form.new_equipment ? form.new_equipment_description : null,
      checklist_answers: Object.fromEntries((type.checklist || []).map((q) => [q.id, form.checklist_answers[q.id] || ''])),
      result: form.result,
      problem_type: type.diagnosis_mode === 'HIDDEN' ? null : form.problem_type || null,
      severity: type.diagnosis_mode === 'HIDDEN' ? null : form.severity || null,
      failure_origin: type.diagnosis_mode === 'HIDDEN' ? null : form.failure_origin || null,
      actions_taken: form.actions_taken,
      parts: type.parts_enabled ? form.parts.map((p) => ({ product_id: p.product_id, quantity: Number(p.quantity) })) : [],
      labor_cost: laborCost,
      photos: visibleSlots.filter((s) => form.photos[s.key]).map((s) => ({ slot: s.key, url: form.photos[s.key] })),
      recommendations: form.recommendations,
      customer_informed: form.result === 'INOPERATIVO' ? form.customer_informed : null,
      equipment_out_of_service: form.result === 'INOPERATIVO' ? form.equipment_out_of_service : null,
      follow_up_required: form.follow_up_required,
      follow_up_reason: form.follow_up_required ? form.follow_up_reason : null,
      follow_up_pending_work: form.follow_up_required ? form.follow_up_pending_work : null,
      next_maintenance_date: form.next_maintenance_date || null,
      conformity_name: form.conformity_name,
      conformity_dni: form.conformity_dni.trim(),
      customer_signature: form.customer_signature,
      customer_conformity: form.customer_conformity
    };

    setSubmitting(true);
    try {
      const response = await maintenanceTechService.complete(scheduleId, payload);
      localStorage.removeItem(draftKey);
      setDone({ ...response.data, total: totalCost });
      document.querySelector('.main-layout__main')?.scrollTo({ top: 0 });
    } catch (error) {
      if (error.data?.code === 'ALREADY_COMPLETED') {
        localStorage.removeItem(draftKey);
        setDone({ already: true });
      } else {
        setServerError({ message: error.message || 'No se pudo guardar el mantenimiento', list: error.data?.errors });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const discardDraft = () => {
    localStorage.removeItem(draftKey);
    setDraftRestored(false);
    loaded.current = false;
    setSignPreview(null);
    setShowErrors(false);
    load();
  };

  const close = () => navigate('/repartidor/mantenimiento');

  // ---------- Estados de pantalla ----------
  const header = (
    <header className="mt-header">
      <MtIcon name="wrench" size={26} strokeWidth={2.2} />
      <h1>Servicio de Mantenimiento</h1>
      <button type="button" className="mt-header__close" onClick={close} aria-label="Cerrar">
        <MtIcon name="close" size={20} strokeWidth={2.6} />
      </button>
    </header>
  );

  if (done) {
    const result = MAINTENANCE_RESULTS[done.result];
    return (
      <div className="mt-page">
        <div className="mt-card">
          {header}
          <div className="mt-done">
            <span className="mt-done__icon"><MtIcon name="check" size={38} strokeWidth={3} /></span>
            <h2>{done.already ? 'Este mantenimiento ya fue registrado' : 'Mantenimiento registrado'}</h2>
            {!done.already && (
              <>
                <p className="mt-done__number">{done.service_number}</p>
                <dl className="mt-done__facts">
                  <div><dt>Resultado</dt><dd className={`mt-tone--${result?.tone}`}>{result?.label}</dd></div>
                  <div><dt>Equipo</dt><dd>{done.equipment_label}</dd></div>
                  <div><dt>Total del servicio</dt><dd>{formatMoney(done.total_cost ?? done.total)}</dd></div>
                  {done.next_maintenance_date && <div><dt>Próxima visita</dt><dd>{formatDateOnly(done.next_maintenance_date)}</dd></div>}
                </dl>
                <p className="mt-done__hint">Gerencia y Base ya pueden ver este registro.</p>
              </>
            )}
            <button type="button" className="mt-save" onClick={close}>Volver a mis mantenimientos</button>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mt-page">
        <div className="mt-card">
          {header}
          <div className="mt-state">
            <MtIcon name="alert" size={34} />
            <p>{loadError}</p>
            <button type="button" className="mt-add-btn" onClick={load}>Reintentar</button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mt-page">
        <div className="mt-card">
          {header}
          <div className="mt-state"><span className="mt-spinner" /> <p>Cargando servicio…</p></div>
        </div>
      </div>
    );
  }

  const { schedule, equipment, history } = data;
  const address = schedule.visit_address || [schedule.customer_address, schedule.customer_district].filter(Boolean).join(', ');
  const severity = MAINTENANCE_SEVERITIES[form.severity];
  const lastService = history?.[0];

  return (
    <div className="mt-page">
      <form
        className="mt-card"
        onSubmit={handleSubmit}
        noValidate
        onKeyDown={(e) => {
          // La tecla "Ir/Enter" del teclado del celular no debe registrar el servicio
          if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
        }}
      >
        {header}

        <div className="mt-body">
          {draftRestored && (
            <div className="mt-draft">
              <span>Se recuperó tu avance guardado en este celular.</span>
              <button type="button" onClick={discardDraft}>Empezar de nuevo</button>
            </div>
          )}

          {/* ===== Cliente ===== */}
          <section className="mt-client">
            <MtIcon name="userFilled" size={30} className="mt-client__avatar" />
            <p className={`mt-client__name ${(schedule.customer_name || '').length > 16 ? 'mt-client__name--long' : ''}`}>
              <span>Cliente:</span> <strong>{schedule.customer_name}</strong>
            </p>
            <p className="mt-client__address"><MtIcon name="pin" size={16} />{address || 'Sin dirección'}</p>
            <div className="mt-client__actions">
              {schedule.customer_phone && (
                <a className="mt-chip-btn" href={`tel:${schedule.customer_phone}`}><MtIcon name="phone" size={15} />Llamar</a>
              )}
              <a className="mt-chip-btn" href={mapsUrl(schedule)} target="_blank" rel="noopener noreferrer"><MtIcon name="pin" size={15} />Ruta</a>
            </div>
          </section>

          {/* ===== Equipo atendido ===== */}
          <section id="mt-sec-equipment" className={sectionClass('equipment')}>
            <SectionTitle icon="flame" title="Equipo atendido" required />
            <div className="mt-equipment">
              {equipment.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  className={`mt-equipment__chip ${!form.new_equipment && form.equipment_id === eq.id ? 'mt-equipment__chip--on' : ''}`}
                  onClick={() => pickEquipment({ equipment_id: eq.id, new_equipment: false })}
                  disabled={Boolean(equipmentEditor)}
                >
                  <strong>{eq.equipment_type}</strong>
                  {eq.description && <span>{eq.description}</span>}
                  {eq.status === 'FUERA_DE_USO' && <em className="mt-equipment__off">Fuera de uso</em>}
                </button>
              ))}

              {/* Equipo nuevo agregado: se registra al guardar el servicio */}
              {!equipmentEditor && form.new_equipment_type && (
                <div className={`mt-equipment__pending ${form.new_equipment ? 'mt-equipment__pending--on' : ''}`}>
                  <button
                    type="button"
                    className="mt-equipment__pending-main"
                    onClick={() => pickEquipment({ new_equipment: true, equipment_id: null })}
                    aria-pressed={form.new_equipment}
                  >
                    <span className="mt-equipment__badge">Nuevo</span>
                    <strong>{form.new_equipment_type}</strong>
                    {form.new_equipment_description && <span>{form.new_equipment_description}</span>}
                  </button>
                  <button type="button" className="mt-equipment__icon-btn" onClick={openEquipmentEditor} aria-label="Editar equipo nuevo">
                    <MtIcon name="pen" size={15} />
                  </button>
                  <button type="button" className="mt-equipment__icon-btn mt-equipment__icon-btn--danger" onClick={removeNewEquipment} aria-label="Quitar equipo nuevo">
                    <MtIcon name="close" size={15} />
                  </button>
                </div>
              )}

              {!equipmentEditor && !form.new_equipment_type && (
                <button type="button" className="mt-equipment__chip mt-equipment__chip--new" onClick={openEquipmentEditor}>
                  <MtIcon name="plus" size={15} /> Nuevo equipo
                </button>
              )}
            </div>

            {equipmentEditor && (
              <div className="mt-equipment__editor">
                <p className="mt-equipment__editor-title">
                  <MtIcon name="plus" size={15} /> Registrar equipo nuevo
                </p>
                <select
                  className="mt-select"
                  value={form.new_equipment_type}
                  onChange={(e) => {
                    update('new_equipment_type', e.target.value);
                    setEquipmentEditor((prev) => ({ ...prev, error: null }));
                  }}
                  aria-label="Tipo de equipo"
                >
                  <option value="">Tipo de equipo…</option>
                  {settings.equipment_types.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  className="mt-input"
                  value={form.new_equipment_description}
                  maxLength={120}
                  onChange={(e) => update('new_equipment_description', e.target.value)}
                  placeholder="Marca / modelo / ubicación (opcional)"
                />
                {equipmentEditor.error && <p className="mt-equipment__editor-error">{equipmentEditor.error}</p>}
                <p className="mt-equipment__editor-hint">
                  Quedará registrado en la ficha del cliente al guardar este servicio.
                </p>
                <div className="mt-equipment__editor-actions">
                  <button type="button" className="mt-equipment__btn mt-equipment__btn--ghost" onClick={cancelEquipmentEditor}>
                    Cancelar
                  </button>
                  <button type="button" className="mt-equipment__btn mt-equipment__btn--primary" onClick={confirmNewEquipment}>
                    <MtIcon name="check" size={15} strokeWidth={3} /> Agregar equipo
                  </button>
                </div>
              </div>
            )}
            {lastService && (
              <p className="mt-history">
                <MtIcon name="history" size={14} />
                Último servicio: {formatDateLima(lastService.completion_datetime)} · {lastService.type_name} · {MAINTENANCE_RESULTS[lastService.result]?.label || lastService.result}
                {lastService.equipment_label ? ` (${lastService.equipment_label})` : ''}
              </p>
            )}
            <SectionErrors messages={sectionErrors('equipment')} />
          </section>

          {/* ===== Tipo de servicio ===== */}
          <section id="mt-sec-type" className={sectionClass('type')}>
            <SectionTitle icon="clipboard" title="Tipo de servicio" required />
            <div className={`mt-types mt-types--${Math.min(types.length, 4)}`}>
              {types.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`mt-type ${form.service_type_id === t.id ? 'mt-type--on' : ''}`}
                  onClick={() => selectType(t)}
                  aria-pressed={form.service_type_id === t.id}
                >
                  <MtIcon name={t.icon} size={28} strokeWidth={1.8} />
                  <span>{t.name}</span>
                  {form.service_type_id === t.id && <span className="mt-type__check"><MtIcon name="check" size={12} strokeWidth={3.4} /></span>}
                </button>
              ))}
            </div>
            <SectionErrors messages={sectionErrors('type')} />
          </section>

          {/* ===== Checklist del tipo ===== */}
          {type && type.checklist?.length > 0 && (
            <section id="mt-sec-checklist" className={sectionClass('checklist')}>
              <SectionTitle icon="clipboardCheck" title={`Checklist · ${type.name}`} />
              <div className="mt-checklist">
                {type.checklist.map((q) => (
                  <div key={q.id} className={`mt-check mt-check--${q.type.toLowerCase()}`}>
                    <span className="mt-check__label">{q.label}{q.required && <span className="mt-req">*</span>}</span>
                    {q.type === 'CHOICE' && (
                      <YesNo
                        name={q.label}
                        value={form.checklist_answers[q.id] || null}
                        options={q.options}
                        values={q.options}
                        onChange={(v) => setAnswer(q.id, v)}
                      />
                    )}
                    {q.type === 'SELECT' && (
                      <select className="mt-select" value={form.checklist_answers[q.id] || ''} onChange={(e) => setAnswer(q.id, e.target.value)} aria-label={q.label}>
                        <option value="">Seleccionar…</option>
                        {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    )}
                    {q.type === 'TEXT' && (
                      <input className="mt-input" value={form.checklist_answers[q.id] || ''} maxLength={300} onChange={(e) => setAnswer(q.id, e.target.value)} placeholder="Escribe aquí…" aria-label={q.label} />
                    )}
                  </div>
                ))}
              </div>
              <SectionErrors messages={sectionErrors('checklist')} />
            </section>
          )}

          {/* ===== Resultado ===== */}
          <section id="mt-sec-result" className={sectionClass('result')}>
            <SectionTitle icon="clipboard" title="Resultado del servicio" required />
            <div className="mt-results">
              {Object.entries(MAINTENANCE_RESULTS).map(([key, r]) => (
                <button
                  key={key}
                  type="button"
                  className={`mt-result mt-result--${r.tone} ${form.result === key ? 'mt-result--on' : ''}`}
                  onClick={() => selectResult(key)}
                  aria-pressed={form.result === key}
                >
                  <MtIcon name={r.icon} size={key === 'CON_DEFECTO' ? 22 : 24} className="mt-result__icon" />
                  <span>{r.label}</span>
                </button>
              ))}
            </div>
            <SectionErrors messages={sectionErrors('result')} />
          </section>

          {/* ===== Seguridad (inoperativo) ===== */}
          {form.result === 'INOPERATIVO' && (
            <section id="mt-sec-safety" className={`${sectionClass('safety')} mt-safety`}>
              <div className="mt-safety__banner">
                <MtIcon name="alert" size={22} />
                <div>
                  <strong>Equipo inoperativo: posible riesgo para el cliente</strong>
                  <span>Explica el riesgo al cliente y deja el equipo fuera de uso si no es seguro utilizarlo.</span>
                </div>
              </div>
              <div className="mt-safety__row">
                <span>¿Se informó al cliente del riesgo?<span className="mt-req">*</span></span>
                <YesNo name="Cliente informado" value={form.customer_informed} onChange={(v) => update('customer_informed', v)} />
              </div>
              <div className="mt-safety__row">
                <span>¿El equipo quedó fuera de uso?<span className="mt-req">*</span></span>
                <YesNo name="Equipo fuera de uso" value={form.equipment_out_of_service} onChange={(v) => update('equipment_out_of_service', v)} />
              </div>
              <SectionErrors messages={sectionErrors('safety')} />
            </section>
          )}

          {/* ===== Diagnóstico técnico ===== */}
          {type && type.diagnosis_mode !== 'HIDDEN' && (
            <section id="mt-sec-diagnosis" className={sectionClass('diagnosis')}>
              <SectionTitle icon="stethoscope" title="Diagnóstico técnico" />
              <div className="mt-diagnosis">
                <label className="mt-field">
                  <span>Tipo de problema{type.diagnosis_mode === 'REQUIRED' && <span className="mt-req">*</span>}</span>
                  <select className="mt-select" value={form.problem_type} onChange={(e) => update('problem_type', e.target.value)}>
                    <option value="">Seleccionar</option>
                    {settings.problem_types.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label className="mt-field">
                  <span>Nivel de gravedad{type.diagnosis_mode === 'REQUIRED' && <span className="mt-req">*</span>}</span>
                  <span className={`mt-severity ${severity ? `mt-severity--${severity.tone}` : ''}`}>
                    {severity && <MtIcon name="alert" size={18} strokeWidth={2.2} className="mt-severity__icon" />}
                    <select className="mt-select" value={form.severity} onChange={(e) => update('severity', e.target.value)}>
                      <option value="">Seleccionar</option>
                      {settings.severities.map((s) => <option key={s} value={s}>{MAINTENANCE_SEVERITIES[s]?.label || s}</option>)}
                    </select>
                  </span>
                </label>
                <label className="mt-field">
                  <span>Origen del problema</span>
                  <select className="mt-select" value={form.failure_origin} onChange={(e) => update('failure_origin', e.target.value)}>
                    <option value="">Seleccionar</option>
                    {settings.failure_origins.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
              </div>
              <SectionErrors messages={sectionErrors('diagnosis')} />
            </section>
          )}

          {/* ===== Acciones realizadas ===== */}
          <section id="mt-sec-actions" className={sectionClass('actions')}>
            <SectionTitle icon="clipboard" title="Acciones realizadas" required />
            <div className="mt-textarea">
              <textarea
                value={form.actions_taken}
                maxLength={ACTIONS_MAX}
                rows={3}
                onChange={(e) => update('actions_taken', e.target.value)}
                placeholder="Describe el trabajo realizado…"
              />
              <Counter value={form.actions_taken} max={ACTIONS_MAX} />
            </div>
            <SectionErrors messages={sectionErrors('actions')} />
          </section>

          {/* ===== Repuestos y materiales ===== */}
          {type?.parts_enabled && (
            <section id="mt-sec-parts" className={sectionClass('parts')}>
              <SectionTitle icon="box" title="Repuestos y materiales utilizados" />
              {form.parts.length > 0 && (
                <ul className="mt-parts">
                  {form.parts.map((part) => {
                    const product = catalogById.get(part.product_id);
                    if (!product) return null;
                    const qty = Number(part.quantity) || 0;
                    const overStock = qty > product.stock;
                    return (
                      <li key={part.product_id} className={`mt-part ${overStock ? 'mt-part--warn' : ''}`}>
                        <span className="mt-thumb"><ProductImage product={product} type="ACCESORIO" /></span>
                        <span className="mt-part__info">
                          <strong>{product.name}</strong>
                          <span>{product.unit_name || 'Unidad'}</span>
                          <span className={`mt-part__stock ${overStock ? 'mt-part__stock--out' : ''}`}>Stock: {Number(product.stock)}</span>
                        </span>
                        <span className="mt-stepper">
                          <button type="button" onClick={() => stepPart(part.product_id, -1)} aria-label="Restar" disabled={qty <= 1}><MtIcon name="minus" size={16} /></button>
                          <input
                            type="number"
                            inputMode={product.allows_decimals ? 'decimal' : 'numeric'}
                            step={product.allows_decimals ? '0.1' : '1'}
                            min="0"
                            value={part.quantity}
                            onChange={(e) => setPartQty(part.product_id, e.target.value === '' ? '' : Number(e.target.value))}
                            aria-label={`Cantidad de ${product.name}`}
                          />
                          <button type="button" onClick={() => stepPart(part.product_id, 1)} aria-label="Sumar"><MtIcon name="plus" size={16} /></button>
                        </span>
                        <span className="mt-part__price">{formatMoney(Number(product.unit_price) * qty)}</span>
                        <button type="button" className="mt-part__remove" onClick={() => removePart(part.product_id)} aria-label={`Quitar ${product.name}`}>
                          <MtIcon name="trash" size={20} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button type="button" className="mt-add-btn" onClick={() => setPickerOpen(true)}>
                <MtIcon name="plus" size={18} strokeWidth={2.6} /> Agregar repuesto
              </button>
              <SectionErrors messages={sectionErrors('parts')} />
            </section>
          )}

          {/* ===== Mano de obra y total ===== */}
          <section id="mt-sec-labor" className={`${sectionClass('labor')} mt-costs`}>
            <label className="mt-labor">
              <MtIcon name="wrench" size={20} />
              <span>Mano de obra</span>
              <span className="mt-labor__amount">
                S/
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  value={form.labor_cost}
                  placeholder="0.00"
                  onChange={(e) => setForm((prev) => ({ ...prev, labor_cost: e.target.value, labor_touched: true }))}
                  aria-label="Mano de obra en soles"
                />
              </span>
            </label>
            <div className="mt-total">
              <span>Total del servicio</span>
              <strong>{formatMoney(totalCost)}</strong>
            </div>
            <SectionErrors messages={sectionErrors('labor')} />
          </section>

          {/* ===== Evidencia fotográfica ===== */}
          {visibleSlots.length > 0 && (
            <section id="mt-sec-photos" className={sectionClass('photos')}>
              <SectionTitle icon="camera" title="Evidencia fotográfica" required={photosRequired} />
              <div className={`mt-photos mt-photos--${visibleSlots.length}`}>
                {visibleSlots.map(({ key, label }) => {
                  const upload = uploads[key];
                  const url = form.photos[key] ? getUploadUrl(form.photos[key]) : null;
                  const src = upload?.preview || url;
                  const required = type.photo_rules?.[key] === 'REQUIRED';
                  return (
                    <div key={key} className={`mt-photo ${src ? 'mt-photo--filled' : ''}`}>
                      <input
                        ref={(el) => { cameraInputs.current[key] = el; }}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        hidden
                        onChange={(e) => handleFile(e, key)}
                      />
                      <input
                        ref={(el) => { galleryInputs.current[key] = el; }}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleFile(e, key)}
                      />
                      {src ? (
                        <button type="button" className="mt-photo__img" onClick={() => setViewer({ slot: key, label, src })}>
                          <img src={src} alt={`Foto ${label}`} />
                        </button>
                      ) : (
                        <button type="button" className="mt-photo__empty" onClick={() => openCamera(key)}>
                          <MtIcon name="camera" size={30} strokeWidth={1.7} />
                          <span>Tomar foto</span>
                          {!required && <em>Opcional</em>}
                        </button>
                      )}
                      {!src && (
                        <button type="button" className="mt-photo__gallery" onClick={() => openGallery(key)} aria-label={`Adjuntar foto ${label} desde la galería`} title="Adjuntar desde la galería">
                          <MtIcon name="image" size={15} />
                        </button>
                      )}
                      <span className="mt-photo__label"><MtIcon name="camera" size={16} />{label}</span>
                      {upload?.status === 'uploading' && <span className="mt-photo__busy"><span className="mt-spinner mt-spinner--light" /></span>}
                      {upload?.status === 'error' && (
                        <button type="button" className="mt-photo__retry" onClick={() => uploadSlot(key, upload.file)}>
                          <MtIcon name="refresh" size={16} /> Reintentar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-hint">Toca un recuadro para abrir la cámara; el ícono de imagen adjunta una foto de la galería.</p>
              <SectionErrors messages={sectionErrors('photos')} />
            </section>
          )}

          {/* ===== Recomendaciones ===== */}
          <section className="mt-section">
            <SectionTitle icon="fileText" title="Recomendaciones" />
            <div className="mt-textarea">
              <textarea
                value={form.recommendations}
                maxLength={RECOMMENDATIONS_MAX}
                rows={2}
                onChange={(e) => update('recommendations', e.target.value)}
                placeholder="Sugerencias para el cliente…"
              />
              <Counter value={form.recommendations} max={RECOMMENDATIONS_MAX} />
            </div>
          </section>

          {/* ===== Seguimiento ===== */}
          <section id="mt-sec-follow" className={sectionClass('follow')}>
            <div className="mt-follow">
              <div className="mt-follow__left">
                <SectionTitle icon="calendar" title="Seguimiento" />
                <label className="mt-checkbox">
                  <input type="checkbox" checked={form.follow_up_required} onChange={(e) => update('follow_up_required', e.target.checked)} />
                  <span className="mt-checkbox__box"><MtIcon name="check" size={14} strokeWidth={3.4} /></span>
                  Requiere seguimiento
                </label>
              </div>
              <label className="mt-follow__date">
                <span>{form.follow_up_required ? <>Fecha de próxima visita<span className="mt-req">*</span></> : 'Próxima fecha de mantenimiento'}</span>
                <span className="mt-date">
                  <MtIcon name="calendar" size={18} />
                  <input
                    type="date"
                    value={form.next_maintenance_date}
                    min={data.today}
                    onChange={(e) => update('next_maintenance_date', e.target.value)}
                  />
                </span>
              </label>
            </div>
            {form.follow_up_required && (
              <div className="mt-follow__fields">
                <label className="mt-field">
                  <span>Motivo del seguimiento<span className="mt-req">*</span></span>
                  <input className="mt-input" value={form.follow_up_reason} maxLength={255} onChange={(e) => update('follow_up_reason', e.target.value)} placeholder="Ej.: falta repuesto, volver a probar el equipo" />
                </label>
                <label className="mt-field">
                  <span>Trabajo pendiente<span className="mt-req">*</span></span>
                  <textarea className="mt-input" rows={2} value={form.follow_up_pending_work} maxLength={1000} onChange={(e) => update('follow_up_pending_work', e.target.value)} placeholder="Qué falta hacer en la próxima visita" />
                </label>
              </div>
            )}
            <SectionErrors messages={sectionErrors('follow')} />
          </section>

          {/* ===== Conformidad del cliente ===== */}
          <section id="mt-sec-conformity" className={sectionClass('conformity')}>
            <SectionTitle icon="users" title="Conformidad del cliente" required />
            <div className="mt-conformity">
              <div className="mt-conformity__fields">
                <label>
                  <span>Nombre:</span>
                  <input className="mt-input" value={form.conformity_name} maxLength={120} onChange={(e) => update('conformity_name', e.target.value)} autoComplete="off" />
                </label>
                <label>
                  <span>DNI:</span>
                  <input className="mt-input" value={form.conformity_dni} maxLength={12} inputMode="numeric" onChange={(e) => update('conformity_dni', e.target.value.replace(/\s/g, ''))} autoComplete="off" />
                </label>
              </div>
              <button type="button" className={`mt-signature ${form.customer_signature ? 'mt-signature--done' : ''}`} onClick={() => setSignOpen(true)}>
                {form.customer_signature
                  ? <img src={signPreview || getUploadUrl(form.customer_signature)} alt="Firma del cliente" />
                  : <span className="mt-signature__empty"><MtIcon name="pen" size={22} />Toca para firmar</span>}
                <span className="mt-signature__caption">Firma del cliente</span>
              </button>
            </div>
            <SectionErrors messages={sectionErrors('conformity')} />
          </section>

          <div id="mt-sec-accept" className={`mt-accept ${showErrors && errors.accept ? 'mt-accept--error' : ''}`}>
            <label className="mt-checkbox mt-checkbox--danger">
              <input type="checkbox" checked={form.customer_conformity} onChange={(e) => update('customer_conformity', e.target.checked)} />
              <span className="mt-checkbox__box"><MtIcon name="check" size={14} strokeWidth={3.4} /></span>
              Cliente informado y conforme con el servicio realizado.
            </label>
          </div>

          {serverError && (
            <div className="mt-server-error" role="alert">
              <MtIcon name="alert" size={20} />
              <div>
                <strong>{serverError.message}</strong>
                {serverError.list?.length > 1 && (
                  <ul>{serverError.list.slice(1).map((m) => <li key={m}>{m}</li>)}</ul>
                )}
              </div>
            </div>
          )}

          {showErrors && Object.keys(errors).length > 0 && !serverError && (
            <p className="mt-missing" role="status">Revisa los campos marcados en rojo ({Object.values(errors).flat().length}).</p>
          )}

          <button type="submit" className="mt-save" disabled={submitting}>
            {submitting ? <span className="mt-spinner mt-spinner--light" /> : <MtIcon name="check" size={24} strokeWidth={3} />}
            {submitting ? 'Guardando…' : 'Guardar Mantenimiento'}
          </button>
          <p className="mt-hint mt-hint--center">Tu avance se guarda en este celular hasta que registres el servicio.</p>
        </div>
      </form>

      <PartsPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        catalog={catalog}
        selectedIds={form.parts.map((p) => p.product_id)}
        warehouseName={settings.parts_warehouse?.name}
        onPick={addPart}
      />

      <SignaturePadModal
        open={signOpen}
        onClose={() => setSignOpen(false)}
        onSave={saveSignature}
        signerName={form.conformity_name}
      />

      {viewer && (
        <div className="mt-viewer" role="dialog" aria-modal="true" aria-label={`Foto ${viewer.label}`}>
          <div className="mt-viewer__top">
            <strong>{viewer.label}</strong>
            <button type="button" onClick={() => setViewer(null)} aria-label="Cerrar"><MtIcon name="close" size={22} /></button>
          </div>
          <img src={viewer.src} alt={`Foto ${viewer.label}`} />
          <div className="mt-viewer__actions">
            <button type="button" onClick={() => openCamera(viewer.slot)}><MtIcon name="camera" size={18} /> Tomar otra</button>
            <button type="button" onClick={() => openGallery(viewer.slot)}><MtIcon name="image" size={18} /> Galería</button>
            <button type="button" className="mt-viewer__remove" onClick={() => removePhoto(viewer.slot)}><MtIcon name="trash" size={18} /> Quitar</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RepartidorServicioMantenimientoPage;
