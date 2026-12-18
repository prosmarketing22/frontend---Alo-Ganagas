import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, UiButton, UiIcon, StatusBadge } from '../../components/ui';
import { ComboBoxCliente } from '../../components/common/ComboBoxCliente';
import { CustomerIdentity } from '../../components/common/CustomerIdentity';
import { StoveIcon, ToolsIcon, SprayIcon } from '../../components/homeServices/HomeServiceIcons';
import { WorkerAvailabilityPanel } from '../../components/homeServices/admin/WorkerAvailabilityPanel';
import { homeServiceService } from '../../services/homeServiceService';
import { customerService } from '../../services/customerService';
import {
  SERVICE_KINDS,
  apiErrorCode,
  apiErrorDetails,
  apiErrorMessage,
  formatClock,
  formatDay,
  formatDuration,
  formatSoles,
  limaToday
} from '../../utils/homeServiceLabels';
import '../../styles/components/homeServices.css';
import '../../styles/components/homeServicesAdmin.css';

const DISPATCH_OPTIONS = [
  { value: 'PUBLICAR', title: 'Publicar', text: 'Los repartidores habilitados lo ven en «Disponibles» y uno lo acepta.' },
  { value: 'ASIGNAR', title: 'Asignar a un repartidor', text: 'Elige al repartidor: le llega el aviso y lo ve en «Mis servicios».' },
  { value: 'GUARDAR', title: 'Dejar por asignar', text: 'Queda en Solicitudes / Programación para asignarlo después.' }
];

const nextHalfHour = () => {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' }));
  const minutes = now.getHours() * 60 + now.getMinutes() + 60;
  const rounded = Math.min(20 * 60, Math.ceil(minutes / 30) * 30);
  return `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`;
};

const Step = ({ n, title, hint, children }) => (
  <section className="hsx-step">
    <header className="hsx-step__head">
      <span className="hsx-step__n">{n}</span>
      <h3>{title}{hint && <small>{hint}</small>}</h3>
    </header>
    <div className="hsx-step__body">{children}</div>
  </section>
);

/**
 * GENERAR SERVICIO (Gerencia / Base)
 * Cliente existente (búsqueda universal) → tipo de servicio → qué hacer → programación y zona →
 * publicar para que un repartidor habilitado lo acepte, o asignarlo directamente.
 */
export const GenerateServicePage = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [customerId, setCustomerId] = useState(null);
  const [kind, setKind] = useState('MANTENIMIENTO_REPARACION');
  const [form, setForm] = useState({
    work_type: '',
    kitchen_type: '',
    kitchen_type_other: '',
    cleaning_type: '',
    work_description: '',
    scheduled_date: limaToday(),
    scheduled_time: nextHalfHour(),
    estimated_minutes: '',
    service_zone: '',
    use_registered_address: true,
    address: '',
    district: '',
    reference: '',
    contact_phone: '',
    agreed_price: '',
    notes: '',
    staff_notes: ''
  });
  const [priceTouched, setPriceTouched] = useState(false);
  const [dispatch, setDispatch] = useState('PUBLICAR');
  const [worker, setWorker] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(null);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    homeServiceService.getSettings()
      .then((r) => setSettings(r.data))
      .catch((err) => setLoadError(apiErrorMessage(err, 'No se pudo cargar la configuración de servicios')));
    customerService.getList({})
      .then((r) => setCustomers(r.data || []))
      .catch(() => setCustomers([]))
      .finally(() => setCustomersLoading(false));
  }, []);

  const customer = customers.find((c) => c.id === customerId) || null;

  // Al elegir el cliente: zona y celular sugeridos
  useEffect(() => {
    if (!customer) return;
    setForm((prev) => ({
      ...prev,
      service_zone: prev.service_zone || customer.district || '',
      contact_phone: customer.phone || '',
      use_registered_address: Boolean(customer.address)
    }));
  }, [customer]);

  const kitchenTypes = (settings?.kitchen_types || []).filter((k) => k.active);
  const cleaningTypes = (settings?.cleaning_types || []).filter((c) => c.active);
  const maintenanceTypes = (settings?.maintenance_types || []).filter((t) => t.active);
  const zones = settings?.zone_suggestions || [];
  const defaultMinutes = settings?.durations?.[kind] || (kind === 'LAVADO_COCINA' ? 180 : 120);
  const minutes = Number(form.estimated_minutes) || defaultMinutes;
  const selectedKitchen = kitchenTypes.find((k) => k.code === form.kitchen_type);
  const selectedWork = maintenanceTypes.find((t) => t.code === form.work_type);

  // Precio sugerido: tarifa del lavado o precio del tipo de mantenimiento
  const suggestedPrice = useMemo(() => {
    if (kind === 'LAVADO_COCINA') {
      const value = settings?.rates?.[form.kitchen_type]?.[form.cleaning_type];
      return value === null || value === undefined || value === '' ? null : Number(value);
    }
    return selectedWork?.price === null || selectedWork?.price === undefined || selectedWork?.price === '' ? null : Number(selectedWork.price);
  }, [kind, settings, form.kitchen_type, form.cleaning_type, selectedWork]);

  useEffect(() => {
    if (!priceTouched) set('agreed_price', suggestedPrice === null ? '' : String(suggestedPrice));
  }, [suggestedPrice, priceTouched]);

  // Cambiar el tipo de servicio quita al repartidor elegido (puede no estar habilitado)
  useEffect(() => { setWorker(null); setConflict(null); }, [kind]);
  useEffect(() => { setConflict(null); }, [form.scheduled_date, form.scheduled_time, form.estimated_minutes, worker]);

  const validationError = () => {
    if (!customerId) return 'Busca y selecciona al cliente';
    if (kind === 'LAVADO_COCINA') {
      if (!form.kitchen_type) return 'Selecciona el tipo de cocina';
      if (selectedKitchen?.needs_detail && form.kitchen_type_other.trim().length < 3) return 'Describe el tipo de cocina';
      if (!form.cleaning_type) return 'Selecciona el tipo de limpieza';
    } else {
      if (!form.work_type) return 'Selecciona el tipo de trabajo';
      if (form.work_description.trim().length < 5) return 'Describe el trabajo a realizar';
    }
    if (!form.scheduled_date) return 'Selecciona la fecha de atención';
    if (!form.scheduled_time) return 'Indica la hora de atención';
    if (form.service_zone.trim().length < 2) return 'Indica la zona de atención';
    if (!form.use_registered_address && form.address.trim().length < 5) return 'Escribe la dirección del servicio';
    if (dispatch === 'ASIGNAR' && !worker) return 'Elige al repartidor en la lista de disponibilidad';
    return null;
  };

  const submit = async (force = false) => {
    const message = validationError();
    if (message) {
      setError(message);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await homeServiceService.create({
        customer_id: customerId,
        service_kind: kind,
        work_type: kind === 'MANTENIMIENTO_REPARACION' ? form.work_type : undefined,
        kitchen_type: form.kitchen_type || undefined,
        kitchen_type_other: form.kitchen_type_other || undefined,
        cleaning_type: kind === 'LAVADO_COCINA' ? form.cleaning_type : undefined,
        work_description: form.work_description,
        scheduled_date: form.scheduled_date,
        scheduled_time: form.scheduled_time,
        estimated_minutes: form.estimated_minutes ? Number(form.estimated_minutes) : undefined,
        service_zone: form.service_zone,
        use_registered_address: form.use_registered_address,
        address: form.address,
        district: form.district,
        reference: form.reference,
        contact_phone: form.contact_phone,
        agreed_price: form.agreed_price === '' ? null : form.agreed_price,
        notes: form.notes,
        staff_notes: form.staff_notes,
        dispatch,
        worker_id: dispatch === 'ASIGNAR' ? worker?.id : undefined,
        force
      });
      navigate(`/home-services?id=${response.data.id}`, { state: { notice: response.message } });
    } catch (err) {
      if (apiErrorCode(err) === 'SCHEDULE_CONFLICT') {
        setConflict({ message: apiErrorMessage(err), details: apiErrorDetails(err) });
      } else {
        setError(apiErrorMessage(err, 'No se pudo generar el servicio'));
      }
    } finally {
      setSaving(false);
    }
  };

  const kindIcon = (code) => (code === 'LAVADO_COCINA' ? <SprayIcon size={34} strokeWidth={1.8} /> : <ToolsIcon size={34} strokeWidth={1.8} />);

  return (
    <div className="hsa-page hsx-generate">
      <PageHeader
        icon={<StoveIcon size={30} strokeWidth={1.9} />}
        title="Generar Servicio"
        subtitle="Registra un servicio coordinado con el cliente y publícalo para los repartidores habilitados o asígnalo directamente."
        actions={<UiButton variant="outline" icon="chevronLeft" onClick={() => navigate('/home-services')}>Solicitudes / Programación</UiButton>}
      />

      {loadError && <div className="hsa-alert hsa-alert--error">⚠️ {loadError}</div>}

      <div className="hsx-generate__grid">
        <div className="hsx-generate__form">
          <Step n={1} title="Buscar cliente" hint="Búsqueda universal: nombre, DNI, celular, dirección">
            <ComboBoxCliente
              clientes={customers}
              value={customerId}
              onChange={setCustomerId}
              placeholder={customersLoading ? 'Cargando clientes…' : 'Nombre, DNI, celular, dirección…'}
              disabled={customersLoading}
            />
            {customer && (
              <div className="hsx-customer-card">
                <CustomerIdentity
                  address={customer.address}
                  district={customer.district}
                  size="md"
                  clamp={false}
                  name={customer.full_name}
                  details={[
                    customer.phone ? `Celular: ${customer.phone}` : null,
                    customer.dni ? `DNI: ${customer.dni}` : null,
                    customer.reference ? `Ref.: ${customer.reference}` : null
                  ]}
                />
              </div>
            )}
            <p className="hsa-hint">¿Cliente nuevo? Regístralo primero en Clientes para no duplicar registros.</p>
          </Step>

          <Step n={2} title="Tipo de servicio">
            <div className="hsx-kind-cards" role="radiogroup" aria-label="Tipo de servicio">
              {Object.entries(SERVICE_KINDS).map(([code, info]) => (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={kind === code}
                  className={`hsx-kind-card ${kind === code ? 'is-active' : ''}`}
                  onClick={() => setKind(code)}
                >
                  {kind === code && <span className="hsx-kind-card__check"><UiIcon name="check" size={14} strokeWidth={3} /></span>}
                  {kindIcon(code)}
                  <strong>{code === 'LAVADO_COCINA' ? 'Lavado de cocina a domicilio' : 'Mantenimiento y Reparación de cocina'}</strong>
                </button>
              ))}
            </div>

            {kind === 'MANTENIMIENTO_REPARACION' ? (
              <div className="hsa-form-grid">
                <label className="hsa-label">Tipo de trabajo
                  <select className="hsa-input" value={form.work_type} onChange={(e) => { set('work_type', e.target.value); }}>
                    <option value="">Selecciona…</option>
                    {maintenanceTypes.map((t) => (
                      <option key={t.code} value={t.code}>{t.label}{t.price !== null && t.price !== undefined && t.price !== '' ? ` · ${formatSoles(t.price)}` : ''}</option>
                    ))}
                  </select>
                </label>
                <label className="hsa-label">Tipo de cocina (opcional)
                  <select className="hsa-input" value={form.kitchen_type} onChange={(e) => set('kitchen_type', e.target.value)}>
                    <option value="">Sin especificar</option>
                    {kitchenTypes.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
                  </select>
                </label>
              </div>
            ) : (
              <div className="hsa-form-grid">
                <label className="hsa-label">Tipo de cocina
                  <select className="hsa-input" value={form.kitchen_type} onChange={(e) => set('kitchen_type', e.target.value)}>
                    <option value="">Selecciona…</option>
                    {kitchenTypes.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
                  </select>
                </label>
                <label className="hsa-label">Tipo de limpieza
                  <select className="hsa-input" value={form.cleaning_type} onChange={(e) => set('cleaning_type', e.target.value)}>
                    <option value="">Selecciona…</option>
                    {cleaningTypes.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </label>
              </div>
            )}
            {selectedKitchen?.needs_detail && (
              <label className="hsa-label">Describe la cocina
                <input className="hsa-input" maxLength={120} value={form.kitchen_type_other} onChange={(e) => set('kitchen_type_other', e.target.value)} placeholder="Marca, número de hornillas, horno…" />
              </label>
            )}
            <label className="hsa-label">{kind === 'MANTENIMIENTO_REPARACION' ? 'Descripción del trabajo' : 'Descripción del trabajo (opcional)'}
              <textarea
                className="hsa-input hsa-textarea"
                rows={3}
                maxLength={1500}
                value={form.work_description}
                onChange={(e) => set('work_description', e.target.value)}
                placeholder={kind === 'MANTENIMIENTO_REPARACION' ? 'Ej.: fuga de gas en la manguera, cambio de válvula, hornilla que no prende…' : 'Ej.: cocina con grasa acumulada, incluir campana…'}
              />
            </label>
          </Step>

          <Step n={3} title="Programación y zona">
            <div className="hsa-form-grid hsx-form-grid--3">
              <label className="hsa-label">Fecha
                <input className="hsa-input" type="date" min={limaToday()} value={form.scheduled_date} onChange={(e) => set('scheduled_date', e.target.value)} />
              </label>
              <label className="hsa-label">Hora
                <input className="hsa-input" type="time" step="900" value={form.scheduled_time} onChange={(e) => set('scheduled_time', e.target.value)} />
              </label>
              <label className="hsa-label">Duración estimada (min)
                <input className="hsa-input" type="number" min="15" max="720" step="15" value={form.estimated_minutes} placeholder={String(defaultMinutes)} onChange={(e) => set('estimated_minutes', e.target.value)} />
              </label>
            </div>
            <label className="hsa-label">Zona de atención
              <input className="hsa-input" list="hsx-zones" maxLength={80} value={form.service_zone} onChange={(e) => set('service_zone', e.target.value)} placeholder="Ej.: San Miguel, Lima Norte…" />
              <datalist id="hsx-zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
            </label>

            <div className="hsx-address">
              <label className="hsa-check">
                <input type="radio" name="hsx-address" checked={form.use_registered_address} disabled={!customer?.address} onChange={() => set('use_registered_address', true)} />
                Dirección registrada del cliente
              </label>
              <label className="hsa-check">
                <input type="radio" name="hsx-address" checked={!form.use_registered_address} onChange={() => set('use_registered_address', false)} />
                Otra dirección
              </label>
            </div>
            {!form.use_registered_address && (
              <div className="hsa-form-grid">
                <label className="hsa-label">Dirección
                  <input className="hsa-input" maxLength={300} value={form.address} onChange={(e) => set('address', e.target.value)} />
                </label>
                <label className="hsa-label">Distrito
                  <input className="hsa-input" maxLength={100} value={form.district} onChange={(e) => set('district', e.target.value)} />
                </label>
                <label className="hsa-label">Referencia
                  <input className="hsa-input" maxLength={300} value={form.reference} onChange={(e) => set('reference', e.target.value)} />
                </label>
              </div>
            )}
            <div className="hsa-form-grid">
              <label className="hsa-label">Celular de contacto
                <input className="hsa-input" maxLength={20} value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} />
              </label>
              <label className="hsa-label">Precio del servicio (S/)
                <input
                  className="hsa-input"
                  type="number"
                  min="0"
                  step="0.50"
                  value={form.agreed_price}
                  placeholder="Por cotizar"
                  onChange={(e) => { setPriceTouched(true); set('agreed_price', e.target.value); }}
                />
                <small className="hsa-hint">{suggestedPrice !== null ? `Tarifa: ${formatSoles(suggestedPrice)}` : 'Sin tarifa configurada: coordina el precio con el cliente.'}</small>
              </label>
            </div>
          </Step>

          <Step n={4} title="Asignación">
            <div className="hsx-dispatch" role="radiogroup" aria-label="Asignación">
              {DISPATCH_OPTIONS.map((option) => (
                <label key={option.value} className={`hsx-dispatch__option ${dispatch === option.value ? 'is-active' : ''}`}>
                  <input type="radio" name="hsx-dispatch" checked={dispatch === option.value} onChange={() => setDispatch(option.value)} />
                  <span>
                    <strong>{option.title}</strong>
                    <small>{option.text}</small>
                  </span>
                </label>
              ))}
            </div>
            {dispatch === 'ASIGNAR' && worker && (
              <p className="hsx-selected-worker">Repartidor elegido: <strong>{worker.full_name}</strong>{worker.slot_status === 'OCUPADO' ? ' · tiene otro trabajo en ese horario' : ''}</p>
            )}
            {dispatch === 'ASIGNAR' && !worker && <p className="hsa-hint">Elige al repartidor en la lista de disponibilidad.</p>}
          </Step>

          <Step n={5} title="Observaciones">
            <label className="hsa-label">Para el repartidor
              <textarea className="hsa-input hsa-textarea" rows={2} maxLength={1000} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Ej.: fuga de gas y cambio de manguera; tocar el timbre del 2.º piso" />
            </label>
            <label className="hsa-label">Notas internas (no las ve el repartidor ni el cliente)
              <textarea className="hsa-input hsa-textarea" rows={2} maxLength={1500} value={form.staff_notes} onChange={(e) => set('staff_notes', e.target.value)} />
            </label>
          </Step>

          {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}
          {conflict && (
            <div className="hsa-alert hsa-alert--error hsx-conflict">
              <div>
                <strong>⚠️ Cruce de horario</strong>
                <p>{conflict.message}</p>
                {conflict.details?.window && <small>Horario del servicio: {conflict.details.window}</small>}
              </div>
              <div className="hsa-row-actions">
                <UiButton size="sm" variant="ghost" onClick={() => setConflict(null)}>Cambiar hora o repartidor</UiButton>
                <UiButton size="sm" className="hsa-danger-solid" loading={saving} onClick={() => submit(true)}>Asignar de todos modos</UiButton>
              </div>
            </div>
          )}

          <div className="hsx-generate__submit">
            <UiButton icon="fileText" loading={saving} onClick={() => submit(false)}>Generar servicio</UiButton>
          </div>
        </div>

        <aside className="hsx-generate__side">
          <div className="hsx-summary">
            <h3>Resumen</h3>
            <dl>
              <div><dt>Cliente</dt><dd>{customer?.full_name || '—'}</dd></div>
              <div><dt>Servicio</dt><dd><StatusBadge tone={SERVICE_KINDS[kind].tone === 'teal' ? 'green' : 'sky'} size="sm">{SERVICE_KINDS[kind].label}</StatusBadge></dd></div>
              <div><dt>Trabajo</dt><dd>{kind === 'LAVADO_COCINA' ? (cleaningTypes.find((c) => c.code === form.cleaning_type)?.label || '—') : (selectedWork?.label || '—')}</dd></div>
              <div><dt>Fecha</dt><dd>{formatDay(form.scheduled_date)}{form.scheduled_time ? ` · ${formatClock(form.scheduled_time)}` : ''}</dd></div>
              <div><dt>Duración</dt><dd>{formatDuration(minutes)}</dd></div>
              <div><dt>Zona</dt><dd>{form.service_zone || '—'}</dd></div>
              <div><dt>Precio</dt><dd>{form.agreed_price !== '' ? formatSoles(form.agreed_price) : 'Por cotizar'}</dd></div>
            </dl>
          </div>
          <WorkerAvailabilityPanel
            date={form.scheduled_date}
            kind={kind}
            time={form.scheduled_time}
            minutes={minutes}
            selectedId={dispatch === 'ASIGNAR' ? worker?.id : null}
            onSelect={(w) => { setWorker(w); if (w) setDispatch('ASIGNAR'); }}
            showDisabled={false}
            title="Repartidores habilitados"
          />
        </aside>
      </div>
    </div>
  );
};

export default GenerateServicePage;
