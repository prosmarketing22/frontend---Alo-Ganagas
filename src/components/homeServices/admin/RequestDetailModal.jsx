import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UiModal, UiButton, StatusBadge } from '../../ui';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { PhotoStrip } from '../PhotoStrip';
import { StoveIcon } from '../HomeServiceIcons';
import { ServiceItemsSection } from './ServiceItemsSection';
import { WorkerAvailabilityPanel } from './WorkerAvailabilityPanel';
import { homeServiceService } from '../../../services/homeServiceService';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  SERVICE_PAYMENT_METHODS,
  apiErrorCode,
  apiErrorDetails,
  apiErrorMessage,
  formatDateTime,
  formatDay,
  formatDuration,
  formatSoles,
  kindLabel,
  kitchenText,
  limaToday,
  serviceWhen,
  slotShort,
  statusLabel,
  statusTone,
  telLink,
  whatsappLink,
  workText
} from '../../../utils/homeServiceLabels';

const EVENT_LABELS = {
  CREADO: 'Registro',
  ESTADO: 'Estado',
  PRECIO: 'Precio',
  PROGRAMACION: 'Programación',
  ASIGNACION: 'Asignación',
  PUBLICADO: 'Publicado',
  DEVUELTO: 'Devuelto',
  ATENCION: 'Atención',
  APROBACION: 'Aprobación',
  INSUMO: 'Insumos',
  DATOS: 'Datos',
  PAGO: 'Pago',
  COSTOS: 'Costos'
};

const ROLE_LABELS = { CLIENTE: 'Cliente', BASE: 'Base', GERENTE: 'Gerencia', REPARTIDOR: 'Repartidor' };

const Section = ({ title, icon, children, actions, tone }) => (
  <section className={`hsa-sec ${tone ? `hsa-sec--${tone}` : ''}`}>
    <header className="hsa-sec__head">
      <h3>{icon && <span aria-hidden="true">{icon}</span>} {title}</h3>
      {actions}
    </header>
    <div className="hsa-sec__body">{children}</div>
  </section>
);

const Field = ({ label, children }) => (
  <div className="hsa-field">
    <span className="hsa-field__label">{label}</span>
    <span className="hsa-field__value">{children || '—'}</span>
  </div>
);

const modeOf = (detail) => {
  if (detail.worker_id) return 'ASIGNAR';
  return detail.is_published ? 'PUBLICAR' : 'GUARDAR';
};

/**
 * Detalle y coordinación de un servicio a domicilio (Mantenimiento y Reparación o Lavado de Cocina).
 * Base: evalúa, coordina el precio, confirma, programa, publica o asigna, aprueba insumos,
 *       cancela y registra pagos.
 * Gerencia: además corrige precios en atención, costos (mano de obra y otros) y anula pagos.
 */
export const RequestDetailModal = ({ requestId, role, settings, liveTick = 0, initialNotice = null, onClose, onUpdated }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [notice, setNotice] = useState(initialNotice);

  const [price, setPrice] = useState('');
  const [schedule, setSchedule] = useState({ scheduled_date: '', scheduled_slot: '', scheduled_time: '', estimated_minutes: '', service_zone: '', worker_id: '', mode: 'PUBLICAR' });
  const [details, setDetails] = useState(null); // edición de datos del servicio
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [notes, setNotes] = useState('');
  const [payment, setPayment] = useState({ amount: '', payment_method: 'EFECTIVO', cash_register_user_id: '', operation_number: '', notes: '' });
  const [costs, setCosts] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [registerWorkers, setRegisterWorkers] = useState([]);

  const isGerente = role === 'GERENTE';

  const hydrate = (detail) => {
    setData(detail);
    setPrice(detail.agreed_price ?? detail.estimated_price ?? '');
    const baseDate = detail.scheduled_date || detail.preferred_date;
    setSchedule({
      scheduled_date: baseDate && baseDate >= limaToday() ? baseDate : limaToday(),
      scheduled_slot: detail.scheduled_slot || (detail.scheduled_time ? '' : detail.preferred_slot || ''),
      scheduled_time: detail.scheduled_time || '',
      estimated_minutes: detail.estimated_minutes ? String(detail.estimated_minutes) : '',
      service_zone: detail.service_zone || detail.district || '',
      worker_id: detail.worker_id ? String(detail.worker_id) : '',
      mode: modeOf(detail)
    });
    setNotes(detail.staff_notes || '');
    setPayment((prev) => ({
      ...prev,
      amount: detail.balance_due ? String(detail.balance_due) : '',
      cash_register_user_id: detail.worker_id ? String(detail.worker_id) : ''
    }));
    setCosts({
      technician_labor_cost: String(detail.technician_labor_cost ?? ''),
      helper_name: detail.helper_name || '',
      helper_labor_cost: String(detail.helper_labor_cost ?? ''),
      labor_hours: detail.labor_hours === null || detail.labor_hours === undefined ? '' : String(detail.labor_hours),
      other_costs: detail.other_costs ? String(detail.other_costs) : '',
      other_costs_note: detail.other_costs_note || ''
    });
  };

  const load = async () => {
    try {
      const response = await homeServiceService.getDetail(requestId);
      hydrate(response.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la solicitud');
    }
  };

  useEffect(() => { load(); }, [requestId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Otro usuario (o el repartidor) cambió esta solicitud: se recarga sin perder lo que se escribe
  useEffect(() => {
    if (!liveTick) return;
    homeServiceService.getDetail(requestId).then((r) => setData(r.data)).catch(() => {});
  }, [liveTick, requestId]);

  // Cajas abiertas para registrar pagos (todos los repartidores)
  useEffect(() => {
    if (data?.status !== 'FINALIZADO' || !(data?.balance_due > 0)) return;
    homeServiceService.getWorkers({ date: limaToday() }).then((r) => setRegisterWorkers(r.data?.workers || [])).catch(() => {});
  }, [data?.status, data?.balance_due]);

  const run = async (key, fn, successMessage) => {
    setBusy(key);
    setActionError(null);
    setConflict(null);
    setNotice(null);
    try {
      const response = await fn();
      if (response?.data) hydrate(response.data);
      setNotice(successMessage || response?.message || 'Guardado');
      onUpdated?.();
      return true;
    } catch (err) {
      if (apiErrorCode(err) === 'SCHEDULE_CONFLICT') {
        setConflict({ message: apiErrorMessage(err), details: apiErrorDetails(err), key });
      } else {
        setActionError(apiErrorMessage(err, 'No se pudo completar la acción'));
      }
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return (
      <UiModal open onClose={onClose} title="Servicio" icon={<StoveIcon size={20} />} size="md">
        <div className="hsa-alert hsa-alert--error">{error}</div>
      </UiModal>
    );
  }

  if (!data) {
    return (
      <UiModal open onClose={onClose} title="Cargando servicio…" icon={<StoveIcon size={20} />} size="md">
        <div className="hsa-loading"><span className="hsa-spinner" /> Cargando…</div>
      </UiModal>
    );
  }

  const slots = settings?.time_slots || [];
  const zones = settings?.zone_suggestions || [];
  const status = data.status;
  const isMaintenance = data.service_kind === 'MANTENIMIENTO_REPARACION';
  const canEditPrice = isGerente ? status !== 'CANCELADO' : ['PENDIENTE', 'EN_EVALUACION', 'CONFIRMADO', 'ASIGNADO'].includes(status);
  const canSchedule = ['CONFIRMADO', 'ASIGNADO'].includes(status);
  const canCancel = !['FINALIZADO', 'CANCELADO'].includes(status);
  const canEditDetails = canCancel;
  const paymentStatus = PAYMENT_STATUS[data.payment_status];
  const phone = data.contact_phone || data.customer_phone;
  const wa = whatsappLink(phone, `Hola ${data.customer_name?.split(' ')[0] || ''}, te escribimos de Aló Ganagas por tu servicio de ${kindLabel(data.service_kind).toLowerCase()} ${data.code}.`);
  const tel = telLink(phone);
  const durationDefault = settings?.durations?.[data.service_kind] || (isMaintenance ? 120 : 180);
  const scheduleMinutes = Number(schedule.estimated_minutes) || data.estimated_minutes || durationDefault;
  const showAttention = data.worker_id || ['EN_CAMINO', 'EN_DOMICILIO', 'EN_PROCESO', 'FINALIZADO'].includes(status) || data.return_count > 0;
  const showItems = !['PENDIENTE', 'EN_EVALUACION'].includes(status) || (data.items || []).length > 0;

  const saveSchedule = (force = false) => run('schedule', () => homeServiceService.schedule(data.id, {
    scheduled_date: schedule.scheduled_date,
    scheduled_slot: schedule.scheduled_slot || null,
    scheduled_time: schedule.scheduled_time || null,
    estimated_minutes: schedule.estimated_minutes ? Number(schedule.estimated_minutes) : null,
    service_zone: schedule.service_zone,
    worker_id: schedule.mode === 'ASIGNAR' && schedule.worker_id ? Number(schedule.worker_id) : null,
    publish: schedule.mode === 'PUBLICAR',
    force
  }));

  return (
    <UiModal
      open
      onClose={onClose}
      size="xl"
      busy={Boolean(busy)}
      icon={<StoveIcon size={20} />}
      title={(
        <span className="hsa-modal-title">
          {kindLabel(data.service_kind)} · {data.code}
          <StatusBadge tone={statusTone(status)} size="sm">{statusLabel(status)}</StatusBadge>
          {data.is_available && <StatusBadge tone="sky" variant="outline" size="sm">Publicado</StatusBadge>}
          {data.pending_approvals > 0 && <StatusBadge tone="amber" size="sm">{data.pending_approvals} por aprobar</StatusBadge>}
          {status === 'FINALIZADO' && paymentStatus && <StatusBadge tone={paymentStatus.tone} variant="outline" size="sm">{paymentStatus.label}</StatusBadge>}
        </span>
      )}
      subtitle={`${data.origin === 'OFICINA' ? 'Generado por la oficina' : 'Solicitado desde la App'} el ${formatDateTime(data.date_time_registration)}`}
      className="hsa-modal"
    >
      {notice && <div className="hsa-alert hsa-alert--ok">✓ {notice}</div>}
      {actionError && <div className="hsa-alert hsa-alert--error">⚠️ {actionError}</div>}

      <div className="hsa-detail">
        <div className="hsa-detail__col">
          <Section title="Cliente" icon="👤">
            <CustomerIdentity
              address={data.address}
              district={data.district}
              size="md"
              clamp={false}
              name={<Link to={`/customers/${data.customer_id}?tab=services`} className="hsa-link">{data.customer_name}</Link>}
              details={[
                data.reference ? `Ref.: ${data.reference}` : null,
                !data.uses_registered_address ? 'Dirección distinta a la registrada' : null,
                phone ? `Celular: ${phone}` : null
              ]}
            />
            <div className="hsa-contact">
              {tel && <a className="hsa-contact__btn hsa-contact__btn--call" href={tel}>📞 Llamar</a>}
              {wa && <a className="hsa-contact__btn hsa-contact__btn--wa" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
            </div>
          </Section>

          <Section
            title="Servicio"
            icon={isMaintenance ? '🔧' : '🧽'}
            actions={canEditDetails && !details ? (
              <button
                type="button"
                className="hsa-mini-btn"
                onClick={() => setDetails({
                  work_description: data.work_description || '',
                  notes: data.notes || '',
                  service_zone: data.service_zone || '',
                  contact_phone: data.contact_phone || ''
                })}
              >Editar datos</button>
            ) : null}
          >
            <div className="hsa-grid">
              <Field label="Tipo de servicio">{kindLabel(data.service_kind)}</Field>
              <Field label={isMaintenance ? 'Tipo de trabajo' : 'Tipo de limpieza'}>{workText(data)}</Field>
              {data.kitchen_type_label && <Field label="Tipo de cocina">{kitchenText(data)}</Field>}
              <Field label="Zona de atención">{data.service_zone || data.district}</Field>
              <Field label="Duración estimada">{formatDuration(data.estimated_minutes || durationDefault)}</Field>
              {data.preferred_date && data.origin !== 'OFICINA' && <Field label="Fecha deseada">{formatDay(data.preferred_date)} · {slotShort(data.preferred_slot_label)}</Field>}
              {data.origin !== 'OFICINA' && <Field label="Precio según tarifa">{data.estimated_price !== null ? formatSoles(data.estimated_price) : 'Por cotizar'}</Field>}
            </div>
            {data.work_description && <p className="hsa-quote">Trabajo a realizar: “{data.work_description}”</p>}
            {data.notes && <p className="hsa-quote">{data.origin === 'OFICINA' ? 'Observaciones para el repartidor' : 'Comentario del cliente'}: “{data.notes}”</p>}
            {data.photo_path && <PhotoStrip photos={[{ url: data.photo_path }]} label="Foto del cliente" title={`Cocina ${data.code}`} />}

            {details && (
              <div className="hsa-inline-form">
                <label className="hsa-label">Descripción del trabajo
                  <textarea className="hsa-input hsa-textarea" rows={2} maxLength={1500} value={details.work_description} onChange={(e) => setDetails({ ...details, work_description: e.target.value })} />
                </label>
                <label className="hsa-label">Observaciones para el repartidor
                  <textarea className="hsa-input hsa-textarea" rows={2} maxLength={1000} value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} />
                </label>
                <div className="hsa-form-grid">
                  <label className="hsa-label">Zona de atención
                    <input className="hsa-input" list="hsa-zones-detail" maxLength={80} value={details.service_zone} onChange={(e) => setDetails({ ...details, service_zone: e.target.value })} />
                  </label>
                  <label className="hsa-label">Celular de contacto
                    <input className="hsa-input" maxLength={20} value={details.contact_phone} onChange={(e) => setDetails({ ...details, contact_phone: e.target.value })} />
                  </label>
                </div>
                <div className="hsa-row-actions">
                  <UiButton variant="ghost" size="sm" onClick={() => setDetails(null)}>Volver</UiButton>
                  <UiButton
                    size="sm"
                    loading={busy === 'details'}
                    onClick={async () => {
                      const ok = await run('details', () => homeServiceService.updateDetails(data.id, details), 'Datos del servicio guardados');
                      if (ok) setDetails(null);
                    }}
                  >Guardar datos</UiButton>
                </div>
              </div>
            )}
          </Section>

          {showAttention && (
            <Section title="Atención" icon="🛠️">
              <div className="hsa-grid">
                <Field label="Repartidor">{data.worker_name}{data.accepted_via === 'APP' ? ' (aceptó desde la App)' : ''}</Field>
                <Field label="Programado">{data.scheduled_date ? serviceWhen(data) : '—'}</Field>
                <Field label="Asignado">{data.assigned_at ? formatDateTime(data.assigned_at) : '—'}</Field>
                <Field label="Atención confirmada">{data.attention_confirmed_at ? formatDateTime(data.attention_confirmed_at) : '—'}</Field>
                <Field label="En camino">{data.on_the_way_at ? formatDateTime(data.on_the_way_at) : '—'}</Field>
                <Field label="Llegó al domicilio">{data.arrived_at ? formatDateTime(data.arrived_at) : '—'}</Field>
                <Field label="Iniciado">{data.started_at ? formatDateTime(data.started_at) : '—'}</Field>
                <Field label="Finalizado">{data.finished_at ? formatDateTime(data.finished_at) : '—'}</Field>
              </div>
              {data.return_count > 0 && (
                <p className="hsa-hint hsa-hint--warn">
                  ↩️ Devuelto {data.return_count} vez(es). Último: {data.last_returned_by_name || 'repartidor'} · {formatDateTime(data.last_returned_at)} · “{data.last_return_reason}”
                </p>
              )}
              {data.before_photos?.length > 0 && <PhotoStrip label="Antes" photos={data.before_photos} title={`Antes ${data.code}`} />}
              {data.after_photos?.length > 0 && <PhotoStrip label="Después" tone="green" photos={data.after_photos} title={`Después ${data.code}`} />}
              {data.work_done && <p className="hsa-quote">Trabajo realizado: “{data.work_done}”</p>}
              {data.worker_notes && <p className="hsa-quote">Observaciones del repartidor: “{data.worker_notes}”</p>}
            </Section>
          )}

          {showItems && (
            <Section
              title="Productos e insumos"
              icon="🧰"
              tone={data.pending_approvals > 0 ? 'amber' : undefined}
              actions={data.pending_approvals > 0 ? <StatusBadge tone="amber" size="sm">{data.pending_approvals} esperando aprobación</StatusBadge> : null}
            >
              <ServiceItemsSection request={data} role={role} run={run} busy={busy} />
            </Section>
          )}

          {isGerente && costs && status !== 'CANCELADO' && (
            <Section title="Costos y utilidad del servicio" icon="📊" tone="green">
              <table className="hsa-table hsx-cost-table">
                <tbody>
                  <tr><td>Productos e insumos</td><td className="hsa-num">{formatSoles(data.items_cost)}</td></tr>
                  <tr>
                    <td>
                      Mano de obra
                      <small className="hsx-item-meta">
                        Técnico {formatSoles(data.technician_labor_cost)}{data.helper_name ? ` · Ayudante ${data.helper_name} ${formatSoles(data.helper_labor_cost)}` : ''}{data.labor_hours !== null ? ` · ${data.labor_hours} h` : ''}{data.labor_set_by_manager ? ' · fijada por Gerencia' : ''}
                      </small>
                    </td>
                    <td className="hsa-num">{formatSoles(data.labor_cost)}</td>
                  </tr>
                  <tr><td>Otros costos directos{data.other_costs_note ? <small className="hsx-item-meta">{data.other_costs_note}</small> : null}</td><td className="hsa-num">{formatSoles(data.other_costs)}</td></tr>
                  <tr className="hsx-cost-table__total"><td>Costo total del servicio</td><td className="hsa-num">{formatSoles(data.total_cost)}</td></tr>
                  <tr><td>Precio de venta al cliente</td><td className="hsa-num">{data.final_price !== null ? formatSoles(data.final_price) : 'Por cotizar'}</td></tr>
                  <tr className={`hsx-cost-table__profit ${data.profit !== null && data.profit < 0 ? 'is-negative' : ''}`}>
                    <td>Utilidad del servicio{data.margin !== null ? <small className="hsx-item-meta">Margen {data.margin}%</small> : null}</td>
                    <td className="hsa-num">{data.profit !== null ? formatSoles(data.profit) : '—'}</td>
                  </tr>
                </tbody>
              </table>
              <details className="hsx-costs-edit">
                <summary>Corregir mano de obra y otros costos</summary>
                <div className="hsa-form-grid hsx-form-grid--3">
                  <label className="hsa-label">Mano de obra técnico (S/)
                    <input className="hsa-input" type="number" min="0" step="0.50" value={costs.technician_labor_cost} onChange={(e) => setCosts({ ...costs, technician_labor_cost: e.target.value })} />
                  </label>
                  <label className="hsa-label">Ayudante
                    <input className="hsa-input" maxLength={120} value={costs.helper_name} onChange={(e) => setCosts({ ...costs, helper_name: e.target.value })} placeholder="Nombre (opcional)" />
                  </label>
                  <label className="hsa-label">Mano de obra ayudante (S/)
                    <input className="hsa-input" type="number" min="0" step="0.50" value={costs.helper_labor_cost} onChange={(e) => setCosts({ ...costs, helper_labor_cost: e.target.value })} />
                  </label>
                  <label className="hsa-label">Horas trabajadas
                    <input className="hsa-input" type="number" min="0" max="48" step="0.25" value={costs.labor_hours} onChange={(e) => setCosts({ ...costs, labor_hours: e.target.value })} />
                  </label>
                  <label className="hsa-label">Otros costos directos (S/)
                    <input className="hsa-input" type="number" min="0" step="0.50" value={costs.other_costs} onChange={(e) => setCosts({ ...costs, other_costs: e.target.value })} />
                  </label>
                  <label className="hsa-label">Detalle de otros costos
                    <input className="hsa-input" maxLength={200} value={costs.other_costs_note} onChange={(e) => setCosts({ ...costs, other_costs_note: e.target.value })} placeholder="Movilidad, pasajes…" />
                  </label>
                </div>
                <p className="hsa-hint">Al guardar, la mano de obra queda fijada por Gerencia y no se recalcula con las tarifas al finalizar.</p>
                <div className="hsa-row-actions">
                  <UiButton size="sm" variant="outline" loading={busy === 'costs'} onClick={() => run('costs', () => homeServiceService.saveCosts(data.id, costs), 'Costos guardados')}>Guardar costos</UiButton>
                </div>
              </details>
            </Section>
          )}

          {status === 'FINALIZADO' && (
            <Section title="Pagos" icon="💵" tone="green">
              <div className="hsa-grid">
                <Field label="Precio del servicio">{formatSoles(data.final_price)}</Field>
                <Field label="Pagado">{formatSoles(data.amount_paid)}</Field>
                <Field label="Pendiente">{data.balance_due ? formatSoles(data.balance_due) : 'S/ 0.00'}</Field>
              </div>
              {(data.payments || []).length > 0 ? (
                <div className="hsa-table-wrap">
                  <table className="hsa-table">
                    <thead><tr><th>Fecha</th><th>Método</th><th>Monto</th><th>Caja / recibió</th><th /></tr></thead>
                    <tbody>
                      {data.payments.map((p) => (
                        <tr key={p.id} className={p.status === 'void' ? 'is-void' : ''}>
                          <td>{formatDateTime(p.paid_at)}</td>
                          <td>{PAYMENT_METHOD_LABEL[p.payment_method] || p.payment_method}{p.operation_number ? <small> · Op. {p.operation_number}</small> : null}</td>
                          <td className="hsa-num">{formatSoles(p.amount)}</td>
                          <td>{p.register_number ? `${p.register_number} · ${p.received_by_name || ''}` : 'Directo a la empresa'}<small className="hsx-item-meta">Registró: {p.registered_by_name || '—'}</small>{p.status === 'void' && <small className="hsa-void">Anulado: {p.void_reason}</small>}</td>
                          <td>
                            {isGerente && p.status === 'active' && (
                              <button type="button" className="hsa-mini-btn hsa-mini-btn--danger" onClick={() => setVoiding({ id: p.id, reason: '' })}>Anular</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="hsa-muted">Sin pagos registrados.</p>}

              {voiding && (
                <div className="hsa-inline-form">
                  <label className="hsa-label">Motivo de la anulación
                    <input className="hsa-input" value={voiding.reason} maxLength={300} onChange={(e) => setVoiding({ ...voiding, reason: e.target.value })} placeholder="Ej.: monto equivocado" />
                  </label>
                  <div className="hsa-row-actions">
                    <UiButton variant="ghost" size="sm" onClick={() => setVoiding(null)}>Volver</UiButton>
                    <UiButton
                      size="sm"
                      loading={busy === 'void'}
                      onClick={async () => {
                        const ok = await run('void', () => homeServiceService.voidPayment(voiding.id, voiding.reason), 'Pago anulado');
                        if (ok) setVoiding(null);
                      }}
                    >Anular pago</UiButton>
                  </div>
                </div>
              )}

              {data.balance_due > 0 && (
                <div className="hsa-inline-form">
                  <strong className="hsa-inline-form__title">Registrar pago</strong>
                  <div className="hsa-form-grid">
                    <label className="hsa-label">Monto (S/)
                      <input className="hsa-input" type="number" min="0" step="0.10" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} />
                    </label>
                    <label className="hsa-label">Método
                      <select className="hsa-input" value={payment.payment_method} onChange={(e) => setPayment({ ...payment, payment_method: e.target.value })}>
                        {SERVICE_PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                      </select>
                    </label>
                    <label className="hsa-label">¿A qué caja entra?
                      <select className="hsa-input" value={payment.cash_register_user_id} onChange={(e) => setPayment({ ...payment, cash_register_user_id: e.target.value })}>
                        <option value="">Directo a la empresa (sin caja)</option>
                        {registerWorkers.map((w) => (
                          <option key={w.id} value={w.id} disabled={!w.has_open_register}>
                            Caja de {w.full_name}{w.has_open_register ? '' : ' (cerrada)'}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="hsa-label">N° de operación (opcional)
                      <input className="hsa-input" maxLength={40} value={payment.operation_number} onChange={(e) => setPayment({ ...payment, operation_number: e.target.value })} />
                    </label>
                  </div>
                  <div className="hsa-row-actions">
                    <UiButton
                      size="sm"
                      icon="cash"
                      loading={busy === 'payment'}
                      onClick={() => run('payment', () => homeServiceService.registerPayment(data.id, {
                        amount: payment.amount,
                        payment_method: payment.payment_method,
                        cash_register_user_id: payment.cash_register_user_id || null,
                        operation_number: payment.operation_number,
                        notes: payment.notes
                      }), 'Pago registrado')}
                    >Registrar pago</UiButton>
                  </div>
                </div>
              )}
            </Section>
          )}
        </div>

        <div className="hsa-detail__col hsa-detail__col--side">
          <Section title="Precio" icon="💲" tone="blue">
            <div className="hsa-price">
              <span>{data.agreed_price !== null ? 'Precio coordinado' : (data.estimated_price !== null ? 'Precio según tarifa' : 'Sin precio aún')}</span>
              <strong>{data.final_price !== null ? formatSoles(data.final_price) : 'Por cotizar'}</strong>
              {data.price_accepted_by_customer && <small>✓ Aceptado por el cliente en la App</small>}
            </div>
            {canEditPrice && (
              <div className="hsa-inline-form">
                <label className="hsa-label">{status === 'PENDIENTE' ? 'Cotizar y enviar al cliente (S/)' : 'Precio para este servicio (S/)'}
                  <input className="hsa-input" type="number" min="0" step="0.50" value={price} onChange={(e) => setPrice(e.target.value)} />
                </label>
                <div className="hsa-row-actions">
                  <UiButton size="sm" variant="outline" loading={busy === 'price'} onClick={() => run('price', () => homeServiceService.setPrice(data.id, price), 'Precio guardado')}>
                    {['PENDIENTE', 'EN_EVALUACION'].includes(status) ? 'Enviar precio al cliente' : 'Guardar precio'}
                  </UiButton>
                </div>
                <p className="hsa-hint">Este precio es solo para este servicio. Las tarifas generales las define Gerencia.</p>
              </div>
            )}
          </Section>

          {['PENDIENTE', 'EN_EVALUACION'].includes(status) && (
            <Section title="Coordinación" icon="📋">
              <p className="hsa-hint">Comunícate con el cliente, confirma disponibilidad y el precio.</p>
              <div className="hsa-stack">
                {status === 'PENDIENTE' && (
                  <UiButton variant="outline" loading={busy === 'evaluate'} onClick={() => run('evaluate', () => homeServiceService.evaluate(data.id), 'Solicitud en evaluación')}>
                    Pasar a «En evaluación»
                  </UiButton>
                )}
                <UiButton
                  icon="check"
                  loading={busy === 'confirm'}
                  disabled={price === '' && data.final_price === null}
                  onClick={() => run('confirm', () => homeServiceService.confirm(data.id, price === '' ? undefined : price), 'Servicio confirmado')}
                >
                  Confirmar servicio (cliente aceptó)
                </UiButton>
              </div>
            </Section>
          )}

          {canSchedule && (
            <Section title={status === 'ASIGNADO' ? 'Programación y repartidor' : 'Programar, publicar o asignar'} icon="📅">
              <div className="hsa-form-grid hsa-form-grid--1">
                <div className="hsa-form-grid">
                  <label className="hsa-label">Fecha de atención
                    <input className="hsa-input" type="date" min={limaToday()} value={schedule.scheduled_date} onChange={(e) => setSchedule({ ...schedule, scheduled_date: e.target.value })} />
                  </label>
                  <label className="hsa-label">Hora
                    <input className="hsa-input" type="time" step="900" value={schedule.scheduled_time} onChange={(e) => setSchedule({ ...schedule, scheduled_time: e.target.value })} />
                  </label>
                </div>
                <div className="hsa-form-grid">
                  <label className="hsa-label">Horario (si no hay hora)
                    <select className="hsa-input" value={schedule.scheduled_slot} onChange={(e) => setSchedule({ ...schedule, scheduled_slot: e.target.value })}>
                      <option value="">Según la hora</option>
                      {slots.map((s) => <option key={s.code} value={s.code}>{s.label}{s.range ? ` (${s.range})` : ''}</option>)}
                    </select>
                  </label>
                  <label className="hsa-label">Duración (min)
                    <input className="hsa-input" type="number" min="15" max="720" step="15" value={schedule.estimated_minutes} placeholder={String(durationDefault)} onChange={(e) => setSchedule({ ...schedule, estimated_minutes: e.target.value })} />
                  </label>
                </div>
                <label className="hsa-label">Zona de atención
                  <input className="hsa-input" list="hsa-zones-detail" maxLength={80} value={schedule.service_zone} onChange={(e) => setSchedule({ ...schedule, service_zone: e.target.value })} />
                </label>
                <div className="hsx-dispatch hsx-dispatch--compact" role="radiogroup" aria-label="Asignación">
                  {[
                    { value: 'PUBLICAR', label: 'Publicar para que un repartidor lo tome' },
                    { value: 'ASIGNAR', label: 'Asignar a un repartidor' },
                    { value: 'GUARDAR', label: 'Sin asignar (solo programar)' }
                  ].map((option) => (
                    <label key={option.value} className={`hsx-dispatch__option ${schedule.mode === option.value ? 'is-active' : ''}`}>
                      <input type="radio" name={`hsa-mode-${data.id}`} checked={schedule.mode === option.value} onChange={() => setSchedule({ ...schedule, mode: option.value })} />
                      <span><strong>{option.label}</strong></span>
                    </label>
                  ))}
                </div>
                {schedule.mode === 'ASIGNAR' && (
                  <WorkerAvailabilityPanel
                    date={schedule.scheduled_date}
                    kind={data.service_kind}
                    time={schedule.scheduled_time}
                    minutes={scheduleMinutes}
                    excludeRequestId={data.id}
                    selectedId={schedule.worker_id}
                    onSelect={(w) => setSchedule((prev) => ({ ...prev, worker_id: w ? String(w.id) : '' }))}
                    title="Elige al repartidor"
                  />
                )}
              </div>

              {conflict?.key === 'schedule' && (
                <div className="hsa-alert hsa-alert--error hsx-conflict">
                  <div>
                    <strong>⚠️ Cruce de horario</strong>
                    <p>{conflict.message}</p>
                  </div>
                  <div className="hsa-row-actions">
                    <UiButton size="sm" variant="ghost" onClick={() => setConflict(null)}>Revisar</UiButton>
                    <UiButton size="sm" className="hsa-danger-solid" loading={busy === 'schedule'} onClick={() => saveSchedule(true)}>Asignar de todos modos</UiButton>
                  </div>
                </div>
              )}

              <div className="hsa-row-actions">
                <UiButton
                  icon="calendar"
                  loading={busy === 'schedule'}
                  disabled={schedule.mode === 'ASIGNAR' && !schedule.worker_id}
                  onClick={() => saveSchedule(false)}
                >
                  {schedule.mode === 'ASIGNAR' ? 'Guardar y asignar' : (schedule.mode === 'PUBLICAR' ? 'Guardar y publicar' : 'Guardar programación')}
                </UiButton>
              </div>
            </Section>
          )}

          {status === 'CANCELADO' && (
            <Section title="Cancelado" icon="⛔" tone="red">
              <p className="hsa-quote">{data.cancel_reason}</p>
              <p className="hsa-hint">{formatDateTime(data.cancelled_at)}</p>
            </Section>
          )}

          <Section title="Notas internas" icon="🗒️">
            <textarea className="hsa-input hsa-textarea" rows={3} maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Coordinación interna (no la ven el cliente ni el repartidor)" />
            <div className="hsa-row-actions">
              <UiButton size="sm" variant="ghost" loading={busy === 'notes'} onClick={() => run('notes', () => homeServiceService.saveNotes(data.id, notes), 'Notas guardadas')}>Guardar notas</UiButton>
            </div>
          </Section>

          {canCancel && (
            <Section title="Cancelar servicio" icon="✖️">
              {!cancelOpen ? (
                <UiButton variant="ghost" className="hsa-danger-btn" onClick={() => setCancelOpen(true)}>Cancelar servicio…</UiButton>
              ) : (
                <div className="hsa-inline-form">
                  <label className="hsa-label">Motivo (lo verá el cliente)
                    <input className="hsa-input" maxLength={300} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Ej.: el cliente no respondió, sin disponibilidad…" />
                  </label>
                  <div className="hsa-row-actions">
                    <UiButton variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>Volver</UiButton>
                    <UiButton
                      size="sm"
                      className="hsa-danger-solid"
                      loading={busy === 'cancel'}
                      onClick={async () => {
                        const ok = await run('cancel', () => homeServiceService.cancel(data.id, cancelReason), 'Servicio cancelado');
                        if (ok) setCancelOpen(false);
                      }}
                    >Confirmar cancelación</UiButton>
                  </div>
                </div>
              )}
            </Section>
          )}

          <Section title="Historial" icon="🕘">
            <ol className="hsa-events">
              {(data.events || []).map((e) => (
                <li key={e.id}>
                  <span className="hsa-events__type">{EVENT_LABELS[e.event_type] || e.event_type}</span>
                  <span className="hsa-events__msg">{e.message}</span>
                  <span className="hsa-events__meta">{formatDateTime(e.created_at)} · {e.user_name || '—'}{e.user_role ? ` (${ROLE_LABELS[e.user_role] || e.user_role})` : ''}</span>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
      <datalist id="hsa-zones-detail">{zones.map((z) => <option key={z} value={z} />)}</datalist>
    </UiModal>
  );
};

export default RequestDetailModal;
