import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { UiModal, UiButton, StatusBadge } from '../../ui';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { PhotoStrip } from '../PhotoStrip';
import { StoveIcon } from '../HomeServiceIcons';
import { homeServiceService } from '../../../services/homeServiceService';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  SERVICE_PAYMENT_METHODS,
  formatDateTime,
  formatDay,
  formatSoles,
  kitchenText,
  limaToday,
  serviceWhen,
  slotShort,
  statusLabel,
  statusTone,
  telLink,
  whatsappLink
} from '../../../utils/homeServiceLabels';

const EVENT_LABELS = {
  CREADO: 'Solicitud',
  ESTADO: 'Estado',
  PRECIO: 'Precio',
  PROGRAMACION: 'Programación',
  ASIGNACION: 'Asignación',
  PAGO: 'Pago',
  COSTOS: 'Gastos'
};

const ROLE_LABELS = { CLIENTE: 'Cliente', BASE: 'Base', GERENTE: 'Gerencia', REPARTIDOR: 'Trabajador' };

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

/**
 * Detalle y coordinación de una solicitud de Lavado de Cocina.
 * Base: evalúa, coordina el precio, confirma, programa y asigna, cancela, registra pagos.
 * Gerencia: además corrige precios en atención, gastos del servicio y anula pagos.
 */
export const RequestDetailModal = ({ requestId, role, settings, workers, liveTick = 0, onClose, onUpdated }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [price, setPrice] = useState('');
  const [schedule, setSchedule] = useState({ scheduled_date: '', scheduled_slot: '', scheduled_time: '', worker_id: '' });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [notes, setNotes] = useState('');
  const [payment, setPayment] = useState({ amount: '', payment_method: 'EFECTIVO', cash_register_user_id: '', operation_number: '', notes: '' });
  const [costs, setCosts] = useState({ materials: [], other_costs: '', other_costs_note: '' });
  const [voiding, setVoiding] = useState(null); // { id, reason }

  const isGerente = role === 'GERENTE';

  const hydrate = (detail) => {
    setData(detail);
    setPrice(detail.agreed_price ?? detail.estimated_price ?? '');
    setSchedule({
      scheduled_date: detail.scheduled_date || (detail.preferred_date >= limaToday() ? detail.preferred_date : limaToday()),
      scheduled_slot: detail.scheduled_slot || detail.preferred_slot || '',
      scheduled_time: detail.scheduled_time || '',
      worker_id: detail.worker_id ? String(detail.worker_id) : ''
    });
    setNotes(detail.staff_notes || '');
    setPayment((prev) => ({
      ...prev,
      amount: detail.balance_due ? String(detail.balance_due) : '',
      cash_register_user_id: detail.worker_id ? String(detail.worker_id) : ''
    }));
    setCosts({
      materials: (detail.materials || []).map((m) => ({ ...m, cost: m.cost ?? '' })),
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

  // Otro usuario (o el trabajador) cambió esta solicitud: se recarga sin perder lo que se escribe
  useEffect(() => {
    if (!liveTick) return;
    homeServiceService.getDetail(requestId).then((r) => setData(r.data)).catch(() => {});
  }, [liveTick, requestId]);

  const run = async (key, fn, successMessage) => {
    setBusy(key);
    setActionError(null);
    setNotice(null);
    try {
      const response = await fn();
      if (response?.data) hydrate(response.data);
      setNotice(successMessage || response?.message || 'Guardado');
      onUpdated?.();
      return true;
    } catch (err) {
      setActionError(err.message || 'No se pudo completar la acción');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const slots = settings?.time_slots || [];
  const selectedWorker = workers.find((w) => String(w.id) === String(schedule.worker_id));
  const materialsTotal = useMemo(
    () => costs.materials.reduce((sum, m) => sum + (Number(m.cost) || 0), 0),
    [costs.materials]
  );

  if (error) {
    return (
      <UiModal open onClose={onClose} title="Solicitud" icon={<StoveIcon size={20} />} size="md">
        <div className="hsa-alert hsa-alert--error">{error}</div>
      </UiModal>
    );
  }

  if (!data) {
    return (
      <UiModal open onClose={onClose} title="Cargando solicitud…" icon={<StoveIcon size={20} />} size="md">
        <div className="hsa-loading"><span className="hsa-spinner" /> Cargando…</div>
      </UiModal>
    );
  }

  const status = data.status;
  const canEditPrice = isGerente ? status !== 'CANCELADO' : ['PENDIENTE', 'EN_EVALUACION', 'CONFIRMADO', 'ASIGNADO'].includes(status);
  const canSchedule = ['CONFIRMADO', 'ASIGNADO'].includes(status);
  const canCancel = !['FINALIZADO', 'CANCELADO'].includes(status);
  const paymentStatus = PAYMENT_STATUS[data.payment_status];
  const phone = data.contact_phone || data.customer_phone;
  const wa = whatsappLink(phone, `Hola ${data.customer_name?.split(' ')[0] || ''}, te escribimos de Aló Ganagas por tu solicitud de lavado de cocina ${data.code}.`);
  const tel = telLink(phone);

  return (
    <UiModal
      open
      onClose={onClose}
      size="xl"
      busy={Boolean(busy)}
      icon={<StoveIcon size={20} />}
      title={(
        <span className="hsa-modal-title">
          Lavado de Cocina · {data.code}
          <StatusBadge tone={statusTone(status)} size="sm">{statusLabel(status)}</StatusBadge>
          {status === 'FINALIZADO' && paymentStatus && <StatusBadge tone={paymentStatus.tone} variant="outline" size="sm">{paymentStatus.label}</StatusBadge>}
        </span>
      )}
      subtitle={`Registrada el ${formatDateTime(data.date_time_registration)}`}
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

          <Section title="Servicio solicitado" icon="🧽">
            <div className="hsa-grid">
              <Field label="Tipo de cocina">{kitchenText(data)}</Field>
              <Field label="Tipo de limpieza">{data.cleaning_type_label}</Field>
              <Field label="Fecha deseada">{formatDay(data.preferred_date)} · {slotShort(data.preferred_slot_label)}</Field>
              <Field label="Precio según tarifa">{data.estimated_price !== null ? formatSoles(data.estimated_price) : 'Por cotizar'}</Field>
            </div>
            {data.notes && <p className="hsa-quote">“{data.notes}”</p>}
            {data.photo_path && <PhotoStrip photos={[{ url: data.photo_path }]} label="Foto del cliente" title={`Cocina ${data.code}`} />}
          </Section>

          {(data.worker_id || ['EN_CAMINO', 'EN_PROCESO', 'FINALIZADO'].includes(status)) && (
            <Section title="Atención" icon="🛠️">
              <div className="hsa-grid">
                <Field label="Trabajador">{data.worker_name}</Field>
                <Field label="Programado">{data.scheduled_date ? serviceWhen(data) : '—'}</Field>
                <Field label="En camino">{data.on_the_way_at ? formatDateTime(data.on_the_way_at) : '—'}</Field>
                <Field label="Iniciado">{data.started_at ? formatDateTime(data.started_at) : '—'}</Field>
                <Field label="Finalizado">{data.finished_at ? formatDateTime(data.finished_at) : '—'}</Field>
              </div>
              {data.before_photos?.length > 0 && <PhotoStrip label="Antes" photos={data.before_photos} title={`Antes ${data.code}`} />}
              {data.after_photos?.length > 0 && <PhotoStrip label="Después" tone="green" photos={data.after_photos} title={`Después ${data.code}`} />}
              {data.worker_notes && <p className="hsa-quote">Observaciones del trabajador: “{data.worker_notes}”</p>}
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
                <table className="hsa-table">
                  <thead><tr><th>Fecha</th><th>Método</th><th>Monto</th><th>Caja / recibió</th><th /></tr></thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className={p.status === 'void' ? 'is-void' : ''}>
                        <td>{formatDateTime(p.paid_at)}</td>
                        <td>{PAYMENT_METHOD_LABEL[p.payment_method] || p.payment_method}{p.operation_number ? <small> · Op. {p.operation_number}</small> : null}</td>
                        <td className="hsa-num">{formatSoles(p.amount)}</td>
                        <td>{p.register_number ? `${p.register_number} · ${p.received_by_name || ''}` : 'Directo a la empresa'}{p.status === 'void' && <small className="hsa-void">Anulado: {p.void_reason}</small>}</td>
                        <td>
                          {isGerente && p.status === 'active' && (
                            <button type="button" className="hsa-mini-btn hsa-mini-btn--danger" onClick={() => setVoiding({ id: p.id, reason: '' })}>Anular</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                        {workers.map((w) => (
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

          {(status === 'FINALIZADO' || costs.materials.length > 0) && (
            <Section title="Materiales y gastos" icon="🧴">
              {isGerente ? (
                <>
                  <table className="hsa-table hsa-table--edit">
                    <thead><tr><th>Material</th><th>Cantidad</th><th>Costo (S/)</th><th /></tr></thead>
                    <tbody>
                      {costs.materials.map((m, i) => (
                        <tr key={i}>
                          <td><input className="hsa-input" value={m.name} maxLength={80} onChange={(e) => setCosts((c) => ({ ...c, materials: c.materials.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} /></td>
                          <td><input className="hsa-input" value={m.quantity || ''} maxLength={30} onChange={(e) => setCosts((c) => ({ ...c, materials: c.materials.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)) }))} /></td>
                          <td><input className="hsa-input" type="number" min="0" step="0.10" value={m.cost} onChange={(e) => setCosts((c) => ({ ...c, materials: c.materials.map((x, j) => (j === i ? { ...x, cost: e.target.value } : x)) }))} /></td>
                          <td><button type="button" className="hsa-mini-btn hsa-mini-btn--danger" onClick={() => setCosts((c) => ({ ...c, materials: c.materials.filter((_, j) => j !== i) }))}>Quitar</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <button type="button" className="hsa-mini-btn" onClick={() => setCosts((c) => ({ ...c, materials: [...c.materials, { name: '', quantity: '', cost: '' }] }))}>+ Agregar material</button>
                  <div className="hsa-form-grid">
                    <label className="hsa-label">Otros costos (S/)
                      <input className="hsa-input" type="number" min="0" step="0.10" value={costs.other_costs} onChange={(e) => setCosts({ ...costs, other_costs: e.target.value })} placeholder="Movilidad, pago al trabajador…" />
                    </label>
                    <label className="hsa-label">Detalle de otros costos
                      <input className="hsa-input" maxLength={200} value={costs.other_costs_note} onChange={(e) => setCosts({ ...costs, other_costs_note: e.target.value })} />
                    </label>
                  </div>
                  <div className="hsa-costs-summary">
                    <span>Materiales: <strong>{formatSoles(materialsTotal)}</strong></span>
                    <span>Otros: <strong>{formatSoles(Number(costs.other_costs) || 0)}</strong></span>
                    {data.final_price !== null && (
                      <span>Utilidad: <strong>{formatSoles((data.final_price || 0) - materialsTotal - (Number(costs.other_costs) || 0))}</strong></span>
                    )}
                  </div>
                  <div className="hsa-row-actions">
                    <UiButton
                      size="sm"
                      variant="outline"
                      loading={busy === 'costs'}
                      onClick={() => run('costs', () => homeServiceService.saveCosts(data.id, {
                        materials: costs.materials.filter((m) => m.name?.trim()),
                        other_costs: costs.other_costs,
                        other_costs_note: costs.other_costs_note
                      }), 'Gastos guardados')}
                    >Guardar gastos</UiButton>
                  </div>
                </>
              ) : (
                <>
                  {(data.materials || []).length > 0 ? (
                    <ul className="hsa-list">
                      {data.materials.map((m, i) => <li key={i}>{m.name}{m.quantity ? ` · ${m.quantity}` : ''}{Number(m.cost) ? ` · ${formatSoles(m.cost)}` : ''}</li>)}
                    </ul>
                  ) : <p className="hsa-muted">Sin materiales registrados.</p>}
                </>
              )}
            </Section>
          )}
        </div>

        <div className="hsa-detail__col hsa-detail__col--side">
          {/* Precio */}
          <Section title="Precio" icon="💲" tone="blue">
            <div className="hsa-price">
              <span>{data.agreed_price !== null ? 'Precio coordinado' : (data.estimated_price !== null ? 'Precio según tarifa' : 'Sin precio aún')}</span>
              <strong>{data.final_price !== null ? formatSoles(data.final_price) : 'Por cotizar'}</strong>
              {data.price_accepted_by_customer && <small>✓ Aceptado por el cliente en la App</small>}
            </div>
            {canEditPrice && (
              <div className="hsa-inline-form">
                <label className="hsa-label">{status === 'PENDIENTE' ? 'Cotizar y enviar al cliente (S/)' : 'Precio para esta solicitud (S/)'}
                  <input className="hsa-input" type="number" min="0" step="0.50" value={price} onChange={(e) => setPrice(e.target.value)} />
                </label>
                <div className="hsa-row-actions">
                  <UiButton size="sm" variant="outline" loading={busy === 'price'} onClick={() => run('price', () => homeServiceService.setPrice(data.id, price), 'Precio guardado')}>
                    {['PENDIENTE', 'EN_EVALUACION'].includes(status) ? 'Enviar precio al cliente' : 'Guardar precio'}
                  </UiButton>
                </div>
                <p className="hsa-hint">Este precio es solo para esta solicitud. Las tarifas generales las define Gerencia.</p>
              </div>
            )}
          </Section>

          {/* Siguiente paso */}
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
            <Section title={status === 'ASIGNADO' ? 'Programación y trabajador' : 'Programar y asignar'} icon="📅">
              <div className="hsa-form-grid hsa-form-grid--1">
                <label className="hsa-label">Fecha de atención
                  <input className="hsa-input" type="date" min={limaToday()} value={schedule.scheduled_date} onChange={(e) => setSchedule({ ...schedule, scheduled_date: e.target.value })} />
                </label>
                <div className="hsa-form-grid">
                  <label className="hsa-label">Horario
                    <select className="hsa-input" value={schedule.scheduled_slot} onChange={(e) => setSchedule({ ...schedule, scheduled_slot: e.target.value })}>
                      <option value="">Selecciona…</option>
                      {slots.map((s) => <option key={s.code} value={s.code}>{s.label}{s.range ? ` (${s.range})` : ''}</option>)}
                    </select>
                  </label>
                  <label className="hsa-label">Hora (opcional)
                    <input className="hsa-input" type="time" value={schedule.scheduled_time} onChange={(e) => setSchedule({ ...schedule, scheduled_time: e.target.value })} />
                  </label>
                </div>
                <label className="hsa-label">Trabajador responsable
                  <select className="hsa-input" value={schedule.worker_id} onChange={(e) => setSchedule({ ...schedule, worker_id: e.target.value })}>
                    <option value="">Sin asignar</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.full_name}{w.active_services ? ` · ${w.active_services} servicio(s) en curso` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {selectedWorker && !selectedWorker.has_open_register && (
                  <p className="hsa-hint hsa-hint--warn">⚠️ {selectedWorker.full_name} tiene la caja cerrada: para registrar el cobro al finalizar deberá abrirla.</p>
                )}
              </div>
              <div className="hsa-row-actions">
                <UiButton
                  icon="calendar"
                  loading={busy === 'schedule'}
                  onClick={() => run('schedule', () => homeServiceService.schedule(data.id, {
                    scheduled_date: schedule.scheduled_date,
                    scheduled_slot: schedule.scheduled_slot,
                    scheduled_time: schedule.scheduled_time || null,
                    worker_id: schedule.worker_id ? Number(schedule.worker_id) : null
                  }), schedule.worker_id ? 'Programado y asignado: el trabajador ya lo ve en su App' : 'Programación guardada')}
                >
                  {schedule.worker_id ? 'Guardar y asignar' : 'Guardar programación'}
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
            <textarea className="hsa-input hsa-textarea" rows={3} maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Coordinación con el cliente (no lo ve el cliente)" />
            <div className="hsa-row-actions">
              <UiButton size="sm" variant="ghost" loading={busy === 'notes'} onClick={() => run('notes', () => homeServiceService.saveNotes(data.id, notes), 'Notas guardadas')}>Guardar notas</UiButton>
            </div>
          </Section>

          {canCancel && (
            <Section title="Cancelar servicio" icon="✖️">
              {!cancelOpen ? (
                <UiButton variant="ghost" className="hsa-danger-btn" onClick={() => setCancelOpen(true)}>Cancelar solicitud…</UiButton>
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
                        const ok = await run('cancel', () => homeServiceService.cancel(data.id, cancelReason), 'Solicitud cancelada');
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
    </UiModal>
  );
};

export default RequestDetailModal;
