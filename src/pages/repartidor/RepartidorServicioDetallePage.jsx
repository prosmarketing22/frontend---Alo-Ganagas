import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { UiIcon } from '../../components/ui';
import { CustomerIdentity } from '../../components/common/CustomerIdentity';
import { PhotoStrip } from '../../components/homeServices/PhotoStrip';
import { homeServiceService } from '../../services/homeServiceService';
import { useSocket } from '../../features/socket/SocketContext';
import { prepareVoucherFile } from '../../utils/imageCompression';
import { KindIcon } from './RepartidorServiciosPage';
import {
  APPROVAL_STATUS,
  ITEM_SOURCE_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  SERVICE_PAYMENT_METHODS,
  WORKER_STEPS,
  apiErrorCode,
  apiErrorMessage,
  formatClock,
  formatDateTime,
  formatDay,
  formatDuration,
  formatSoles,
  kindLabel,
  kitchenText,
  mapsLink,
  serviceWhen,
  slotShort,
  statusLabel,
  statusTone,
  telLink,
  whatsappLink,
  workText
} from '../../utils/homeServiceLabels';
import './RepartidorServicios.css';

const MAX_PHOTOS = 6;
const SLOTS = [
  { key: 'ANTES', field: 'before_photos', label: 'Antes', hint: 'Cómo encontraste la cocina', tone: 'blue' },
  { key: 'DESPUES', field: 'after_photos', label: 'Después', hint: 'Cómo quedó (obligatoria al menos 1)', tone: 'green' }
];
const ON_SITE = ['EN_DOMICILIO', 'EN_PROCESO'];
const RETURNABLE = ['ASIGNADO', 'EN_CAMINO', 'EN_DOMICILIO'];
const qty = (n) => (Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(3).replace(/0+$/, '').replace(/\.$/, ''));

const emptyItem = () => ({ source: 'INVENTARIO', product_id: '', name: '', quantity: '1', unit_cost: '', note: '' });

/** Vista previa de un servicio disponible (antes de aceptarlo) */
const AvailablePreview = ({ request, onAccept, accepting, onBack }) => {
  const conflict = request.conflict?.status;
  return (
    <>
      <section className={`hsw-hero hsw-tone--sky`}>
        <span className="hsw-hero__icon"><KindIcon kind={request.service_kind} size={26} /></span>
        <div>
          <span className="hsw-hero__code">{kindLabel(request.service_kind)} · {request.code}</span>
          <strong>Disponible para aceptar</strong>
          <span>{formatDay(request.scheduled_date || request.preferred_date)} · {request.scheduled_time ? formatClock(request.scheduled_time) : slotShort(request.scheduled_slot_label || request.preferred_slot_label)}</span>
        </div>
      </section>

      <section className="hsw-card">
        <h2 className="hsw-card__title">Servicio</h2>
        <dl className="hsw-facts">
          <div><dt>Cliente</dt><dd>{request.customer_name}</dd></div>
          <div><dt>Zona</dt><dd>{request.service_zone || request.district || '—'}</dd></div>
          <div><dt>{request.service_kind === 'LAVADO_COCINA' ? 'Tipo de limpieza' : 'Tipo de trabajo'}</dt><dd>{workText(request)}</dd></div>
          {request.kitchen_type_label && <div><dt>Cocina</dt><dd>{kitchenText(request)}</dd></div>}
          <div><dt>Duración estimada</dt><dd>{formatDuration(request.estimated_minutes) || '—'}</dd></div>
          <div><dt>Precio del servicio</dt><dd className="hsw-facts__price">{request.final_price !== null ? formatSoles(request.final_price) : 'Por confirmar'}</dd></div>
        </dl>
        {request.work_description && <p className="hsw-note">Trabajo: “{request.work_description}”</p>}
        {request.notes && <p className="hsw-note">Observaciones: “{request.notes}”</p>}
        <p className="hsw-muted">La dirección exacta y el celular del cliente se muestran al aceptar el servicio.</p>
      </section>

      {conflict === 'OCUPADO' && (
        <div className="hsw-alert">⚠️ Este servicio se cruza con otro trabajo tuyo{request.conflict.items?.[0] ? `: ${request.conflict.items[0].label} (${request.conflict.items[0].when})` : ''}. No puedes aceptarlo.</div>
      )}
      {conflict === 'POSIBLE_CRUCE' && (
        <div className="hsw-alert hsw-alert--warn">Revisa tu agenda: ese día tienes un trabajo sin hora definida{request.conflict.items?.[0] ? ` (${request.conflict.items[0].label})` : ''}.</div>
      )}

      <div className="hsw-steps">
        <button type="button" className="hsw-btn hsw-btn--accept" disabled={accepting || conflict === 'OCUPADO'} onClick={onAccept}>
          {accepting ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="checkCircle" size={20} />} Aceptar servicio
        </button>
        <button type="button" className="hsw-btn hsw-btn--outline" onClick={onBack}>Volver a disponibles</button>
      </div>
    </>
  );
};

/**
 * Atención de un servicio por el repartidor (Mantenimiento y Reparación o Lavado de Cocina):
 * confirmar atención → en camino → llegué al domicilio → servicio iniciado → productos e insumos,
 * fotos antes/después, trabajo realizado, mano de obra → cobro → finalizado. También puede
 * devolver el servicio (con motivo) mientras no lo haya iniciado.
 */
export const RepartidorServicioDetallePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { socket } = useSocket() || {};
  const [request, setRequest] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || null);
  const [uploading, setUploading] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [closing, setClosing] = useState({ work_done: '', worker_notes: '', helper_name: '', labor_hours: '' });
  const [payment, setPayment] = useState({ received: null, payment_method: 'EFECTIVO', amount: '', operation_number: '' });
  const [item, setItem] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [returning, setReturning] = useState(null); // { reason }
  const cameraRefs = useRef({});
  const galleryRefs = useRef({});

  const load = useCallback(async () => {
    try {
      const response = await homeServiceService.getWorkerRequest(id);
      const data = response.data;
      setRequest(data);
      setPayment((prev) => (prev.amount ? prev : { ...prev, amount: data.balance_due ? String(data.balance_due) : '' }));
      setClosing((prev) => (prev.labor_hours || !data.suggested_hours ? prev : { ...prev, labor_hours: String(data.suggested_hours) }));
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'No se pudo cargar el servicio'));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = (data) => { if (Number(data?.id) === Number(id)) load(); };
    socket.on('home_service_changed', onChanged);
    return () => socket.off('home_service_changed', onChanged);
  }, [socket, id, load]);

  const run = async (key, fn, { scroll = true } = {}) => {
    setBusy(key);
    setActionError(null);
    setNotice(null);
    try {
      const response = await fn();
      if (response?.data) setRequest(response.data);
      if (response?.message) setNotice(response.message);
      if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
      return response || true;
    } catch (err) {
      setActionError(apiErrorMessage(err, 'No se pudo completar la acción'));
      if (['TAKEN', 'NOT_AVAILABLE'].includes(apiErrorCode(err))) load();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handlePhoto = async (slot, event) => {
    const original = event.target.files?.[0];
    event.target.value = '';
    if (!original) return;
    setUploading(slot.key);
    setActionError(null);
    try {
      const file = await prepareVoucherFile(original, { maxDimension: 1600, quality: 0.8 });
      const response = await homeServiceService.uploadPhoto(id, slot.key, file);
      setRequest((prev) => ({ ...prev, [slot.field]: response.data.photos }));
    } catch (err) {
      setActionError(apiErrorMessage(err, 'No se pudo subir la foto'));
    } finally {
      setUploading(null);
    }
  };

  const removePhoto = async (slot, photo) => {
    setRemoving(photo.url);
    setActionError(null);
    try {
      const response = await homeServiceService.removePhoto(id, slot.key, photo.url);
      setRequest((prev) => ({ ...prev, [slot.field]: response.data.photos }));
    } catch (err) {
      setActionError(apiErrorMessage(err, 'No se pudo quitar la foto'));
    } finally {
      setRemoving(null);
    }
  };

  const openItemForm = async () => {
    setItem(emptyItem());
    if (!catalog) {
      try {
        const response = await homeServiceService.getWorkerItemsCatalog();
        setCatalog(response.data);
      } catch {
        setCatalog({ warehouse: null, products: [] });
      }
    }
  };

  const saveItem = async () => {
    const ok = await run('item', () => homeServiceService.addWorkerItem(id, {
      source: item.source,
      product_id: item.source === 'INVENTARIO' ? item.product_id : undefined,
      name: item.source === 'EXTERNO' ? item.name : undefined,
      quantity: item.quantity,
      unit_cost: item.source === 'EXTERNO' ? item.unit_cost : undefined,
      note: item.note
    }), { scroll: false });
    if (ok) setItem(null);
  };

  const finish = async () => {
    if (!(request.after_photos?.length > 0)) {
      setActionError('Agrega al menos una foto de cómo quedó la cocina (después)');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (request.can_collect && payment.received === null) {
      setActionError('Indica si cobraste el servicio o no');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    await run('finish', () => homeServiceService.finishService(id, {
      work_done: closing.work_done,
      worker_notes: closing.worker_notes,
      helper_name: closing.helper_name,
      labor_hours: closing.labor_hours === '' ? null : closing.labor_hours,
      payment: request.can_collect && payment.received
        ? { received: true, payment_method: payment.payment_method, amount: payment.amount, operation_number: payment.operation_number }
        : { received: false }
    }));
  };

  if (error) {
    return (
      <div className="hsw-page"><div className="hsw-container">
        <button type="button" className="hsw-back" onClick={() => navigate('/repartidor/servicios')}><UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Servicios</button>
        <div className="hsw-alert">⚠️ {error}</div>
      </div></div>
    );
  }

  if (!request) {
    return <div className="hsw-page"><div className="hsw-container"><div className="hsw-loading"><span className="hsw-spinner" /> Cargando…</div></div></div>;
  }

  if (request.is_preview) {
    return (
      <div className="hsw-page">
        <div className="hsw-container">
          <button type="button" className="hsw-back" onClick={() => navigate('/repartidor/servicios?tab=available')}>
            <UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Disponibles
          </button>
          {actionError && <div className="hsw-alert">⚠️ {actionError}</div>}
          <AvailablePreview
            request={request}
            accepting={busy === 'accept'}
            onBack={() => navigate('/repartidor/servicios?tab=available')}
            onAccept={() => run('accept', () => homeServiceService.acceptService(id))}
          />
        </div>
      </div>
    );
  }

  const status = request.status;
  const isMaintenance = request.service_kind === 'MANTENIMIENTO_REPARACION';
  const phone = request.contact_phone || request.customer_phone;
  const tel = telLink(phone);
  const wa = whatsappLink(phone, `Hola ${request.customer_name?.split(' ')[0] || ''}, soy de Aló Ganagas, voy por tu servicio de ${kindLabel(request.service_kind).toLowerCase()} (${request.code}).`);
  const maps = mapsLink(request);
  const inProcess = status === 'EN_PROCESO';
  const onSite = ON_SITE.includes(status);
  const paymentStatus = PAYMENT_STATUS[request.payment_status];
  const cajaClosed = actionError && /caja está cerrada/i.test(actionError);
  const items = (request.items || []).filter((i) => i.status === 'active');
  const pending = items.filter((i) => i.approval_status === 'PENDIENTE');
  const selectedProduct = catalog?.products?.find((p) => String(p.id) === String(item?.product_id));
  const needsNote = item && (item.source === 'EXTERNO' || request.requires_inventory_approval);

  return (
    <div className="hsw-page">
      <div className="hsw-container">
        <button type="button" className="hsw-back" onClick={() => navigate(`/repartidor/servicios?tab=${['FINALIZADO', 'CANCELADO'].includes(status) ? 'history' : 'active'}`)}>
          <UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Mis servicios
        </button>

        <section className={`hsw-hero hsw-tone--${statusTone(status)}`}>
          <span className="hsw-hero__icon"><KindIcon kind={request.service_kind} size={26} /></span>
          <div>
            <span className="hsw-hero__code">{kindLabel(request.service_kind)} · {request.code}</span>
            <strong>{statusLabel(status)}</strong>
            <span>{serviceWhen(request)}{request.estimated_minutes ? ` · ${formatDuration(request.estimated_minutes)}` : ''}</span>
          </div>
        </section>

        {notice && <div className="hsw-alert hsw-alert--ok">✓ {notice}</div>}
        {actionError && (
          <div className="hsw-alert">
            ⚠️ {actionError}
            {cajaClosed && <Link to="/repartidor/caja" className="hsw-alert__link">Ir a Mi Caja</Link>}
          </div>
        )}

        {/* Línea de tiempo de la atención */}
        {status !== 'CANCELADO' && (
          <ol className="hsw-timeline">
            {WORKER_STEPS.map((step) => (
              <li key={step.key} className={request[step.at] ? 'is-done' : ''}>
                <span className="hsw-timeline__dot" />
                <span className="hsw-timeline__label">{step.label}</span>
                <span className="hsw-timeline__time">{request[step.at] ? formatDateTime(request[step.at]) : ''}</span>
              </li>
            ))}
          </ol>
        )}

        {/* Cliente: dirección primero */}
        <section className="hsw-card">
          <h2 className="hsw-card__title">Cliente</h2>
          <CustomerIdentity
            address={request.address}
            district={request.district}
            size="lg"
            clamp={false}
            name={request.customer_name}
            details={[request.reference ? `Ref.: ${request.reference}` : null, phone ? `Celular: ${phone}` : null]}
          />
          {!['FINALIZADO', 'CANCELADO'].includes(status) && (
            <div className="hsw-contact">
              {tel && <a className="hsw-contact__btn hsw-contact__btn--call" href={tel}><UiIcon name="phone" size={16} /> Llamar</a>}
              {wa && <a className="hsw-contact__btn hsw-contact__btn--wa" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
              {maps && <a className="hsw-contact__btn hsw-contact__btn--map" href={maps} target="_blank" rel="noreferrer"><UiIcon name="pin" size={16} /> Cómo llegar</a>}
            </div>
          )}
        </section>

        {/* Servicio */}
        <section className="hsw-card">
          <h2 className="hsw-card__title">Servicio</h2>
          <dl className="hsw-facts">
            <div><dt>{isMaintenance ? 'Tipo de trabajo' : 'Tipo de limpieza'}</dt><dd>{workText(request)}</dd></div>
            {request.kitchen_type_label && <div><dt>Cocina</dt><dd>{kitchenText(request)}</dd></div>}
            <div><dt>Programado</dt><dd>{serviceWhen(request)}</dd></div>
            {(request.service_zone || request.district) && <div><dt>Zona</dt><dd>{request.service_zone || request.district}</dd></div>}
            <div><dt>Precio a cobrar</dt><dd className="hsw-facts__price">{request.final_price !== null ? formatSoles(request.final_price) : 'Por confirmar'}</dd></div>
          </dl>
          {request.work_description && <p className="hsw-note">Trabajo: “{request.work_description}”</p>}
          {request.notes && <p className="hsw-note">{request.origin === 'OFICINA' ? 'Observaciones de la oficina' : 'Cliente'}: “{request.notes}”</p>}
          {request.photo_path && <PhotoStrip photos={[{ url: request.photo_path }]} label="Foto del cliente" title={`Cocina ${request.code}`} />}
        </section>

        {/* Pasos */}
        {status === 'ASIGNADO' && (
          <div className="hsw-steps">
            {!request.attention_confirmed_at && (
              <button type="button" className="hsw-btn hsw-btn--outline" disabled={Boolean(busy)} onClick={() => run('confirm', () => homeServiceService.confirmAttention(id))}>
                {busy === 'confirm' ? <span className="hsw-spinner" /> : <UiIcon name="checkCircle" size={20} />} Confirmar atención
              </button>
            )}
            <button type="button" className="hsw-btn hsw-btn--primary" disabled={Boolean(busy)} onClick={() => run('way', () => homeServiceService.markOnTheWay(id))}>
              {busy === 'way' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="truck" size={20} />} En camino
            </button>
            <button type="button" className="hsw-btn hsw-btn--outline" disabled={Boolean(busy)} onClick={() => run('arrived', () => homeServiceService.markArrived(id))}>
              <UiIcon name="pin" size={20} /> Ya llegué al domicilio
            </button>
          </div>
        )}
        {status === 'EN_CAMINO' && (
          <div className="hsw-steps">
            <button type="button" className="hsw-btn hsw-btn--primary" disabled={Boolean(busy)} onClick={() => run('arrived', () => homeServiceService.markArrived(id))}>
              {busy === 'arrived' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="pin" size={20} />} Llegué al domicilio
            </button>
          </div>
        )}
        {status === 'EN_DOMICILIO' && (
          <div className="hsw-steps">
            <button type="button" className="hsw-btn hsw-btn--primary" disabled={Boolean(busy)} onClick={() => run('start', () => homeServiceService.startService(id))}>
              {busy === 'start' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="play" size={20} />} Servicio iniciado
            </button>
            <p className="hsw-muted">Toma las fotos del «antes» y registra los productos que vas a usar.</p>
          </div>
        )}

        {/* Fotos antes / después */}
        {(onSite || status === 'FINALIZADO') && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Fotos del servicio</h2>
            {SLOTS.map((slot) => {
              const photos = request[slot.field] || [];
              return (
                <div key={slot.key} className="hsw-photo-slot">
                  <div className="hsw-photo-slot__head">
                    <span className={`hsw-chip hsw-tone--${slot.tone === 'green' ? 'green' : 'blue'}`}>{slot.label}</span>
                    {onSite && <span className="hsw-muted">{slot.hint}</span>}
                  </div>
                  <PhotoStrip
                    photos={photos}
                    tone={slot.tone}
                    title={`${slot.label} ${request.code}`}
                    onRemove={onSite ? (photo) => removePhoto(slot, photo) : undefined}
                    removing={removing}
                  />
                  {onSite && photos.length < MAX_PHOTOS && (
                    <div className="hsw-photo-slot__add">
                      <input ref={(el) => { cameraRefs.current[slot.key] = el; }} type="file" accept="image/*" capture="environment" hidden onChange={(e) => handlePhoto(slot, e)} />
                      <input ref={(el) => { galleryRefs.current[slot.key] = el; }} type="file" accept="image/*" hidden onChange={(e) => handlePhoto(slot, e)} />
                      <button type="button" className="hsw-btn hsw-btn--soft" disabled={uploading === slot.key} onClick={() => cameraRefs.current[slot.key]?.click()}>
                        {uploading === slot.key ? <span className="hsw-spinner" /> : <UiIcon name="camera" size={18} />} Tomar foto
                      </button>
                      <button type="button" className="hsw-btn hsw-btn--soft" disabled={uploading === slot.key} onClick={() => galleryRefs.current[slot.key]?.click()}>
                        <UiIcon name="image" size={18} /> Galería
                      </button>
                    </div>
                  )}
                  {status === 'FINALIZADO' && photos.length === 0 && <p className="hsw-muted">Sin fotos.</p>}
                </div>
              );
            })}
          </section>
        )}

        {/* Productos e insumos */}
        {(onSite || items.length > 0) && status !== 'CANCELADO' && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Productos e insumos utilizados</h2>
            {items.length === 0 ? (
              <p className="hsw-muted">Aún no registraste productos.</p>
            ) : (
              <ul className="hsw-items">
                {items.map((i) => {
                  const approval = APPROVAL_STATUS[i.approval_status] || APPROVAL_STATUS.APROBADO;
                  return (
                    <li key={i.id} className={`hsw-items__row ${i.approval_status === 'RECHAZADO' ? 'is-rejected' : ''}`}>
                      <div>
                        <strong>{i.name}</strong>
                        <span className="hsw-muted">{qty(i.quantity)}{i.unit_name ? ` ${i.unit_name}` : ''} · {ITEM_SOURCE_LABEL[i.source]} · {formatSoles(i.total_cost)}</span>
                        {i.decision_note && <span className="hsw-muted">Oficina: “{i.decision_note}”</span>}
                      </div>
                      <span className={`hsw-chip hsw-tone--${approval.tone}`}>{approval.label}</span>
                      {onSite && i.user_id_registration === request.worker_id && (
                        <button
                          type="button"
                          className="hsw-icon-btn"
                          aria-label={`Quitar ${i.name}`}
                          disabled={busy === `void-${i.id}`}
                          onClick={() => run(`void-${i.id}`, () => homeServiceService.voidWorkerItem(id, i.id, 'Quitado por el repartidor'), { scroll: false })}
                        >
                          <UiIcon name="trash" size={16} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {pending.length > 0 && <p className="hsw-muted">⏳ {pending.length} producto(s) esperando la aprobación de la oficina. Te avisaremos al responder.</p>}

            {onSite && !item && (
              <button type="button" className="hsw-link-btn" onClick={openItemForm}>+ Registrar producto o insumo</button>
            )}
            {onSite && item && (
              <div className="hsw-item-form">
                <div className="hsw-toggle">
                  <button type="button" className={item.source === 'INVENTARIO' ? 'is-active is-green' : ''} onClick={() => setItem({ ...item, source: 'INVENTARIO' })}>Del inventario</button>
                  <button type="button" className={item.source === 'EXTERNO' ? 'is-active is-amber' : ''} onClick={() => setItem({ ...item, source: 'EXTERNO' })}>Comprado afuera</button>
                </div>
                {item.source === 'INVENTARIO' ? (
                  <>
                    <label className="hsw-label">Producto{catalog?.warehouse ? ` (${catalog.warehouse.name})` : ''}
                      <select className="hsw-input" value={item.product_id} onChange={(e) => setItem({ ...item, product_id: e.target.value })}>
                        <option value="">{catalog ? 'Selecciona…' : 'Cargando…'}</option>
                        {(catalog?.products || []).map((p) => (
                          <option key={p.id} value={p.id} disabled={p.stock <= 0}>{p.name}{p.brand ? ` · ${p.brand}` : ''} (stock {p.stock})</option>
                        ))}
                      </select>
                    </label>
                    <label className="hsw-label">Cantidad{selectedProduct?.unit_name ? ` (${selectedProduct.unit_name})` : ''}
                      <input className="hsw-input" type="number" min="0" inputMode="decimal" step={selectedProduct?.allows_decimals ? '0.01' : '1'} value={item.quantity} onChange={(e) => setItem({ ...item, quantity: e.target.value })} />
                    </label>
                    {request.requires_inventory_approval && <p className="hsw-muted">La oficina debe aprobarlo antes de descontarlo del almacén.</p>}
                  </>
                ) : (
                  <>
                    <label className="hsw-label">Insumo
                      <input className="hsw-input" maxLength={120} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} placeholder="Ej.: válvula de paso" />
                    </label>
                    <div className="hsw-pay">
                      <label className="hsw-label">Cantidad
                        <input className="hsw-input" type="number" min="0" step="0.01" inputMode="decimal" value={item.quantity} onChange={(e) => setItem({ ...item, quantity: e.target.value })} />
                      </label>
                      <label className="hsw-label">Costo unitario (S/)
                        <input className="hsw-input" type="number" min="0" step="0.10" inputMode="decimal" value={item.unit_cost} onChange={(e) => setItem({ ...item, unit_cost: e.target.value })} />
                      </label>
                    </div>
                    <p className="hsw-muted">Los insumos comprados afuera requieren la aprobación de la oficina.</p>
                  </>
                )}
                <label className="hsw-label">{needsNote ? 'Motivo (lo verá la oficina)' : 'Nota (opcional)'}
                  <input className="hsw-input" maxLength={300} value={item.note} onChange={(e) => setItem({ ...item, note: e.target.value })} placeholder={needsNote ? 'Ej.: la manguera estaba rota' : ''} />
                </label>
                <div className="hsw-item-form__actions">
                  <button type="button" className="hsw-btn hsw-btn--soft" onClick={() => setItem(null)}>Cancelar</button>
                  <button type="button" className="hsw-btn hsw-btn--primary" disabled={busy === 'item'} onClick={saveItem}>
                    {busy === 'item' ? <span className="hsw-spinner hsw-spinner--light" /> : null} {needsNote ? 'Enviar para aprobación' : 'Registrar'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Cierre del servicio */}
        {inProcess && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Finalizar servicio</h2>

            <h3 className="hsw-subtitle">Trabajo realizado{isMaintenance ? '' : ' (opcional)'}</h3>
            <textarea className="hsw-input hsw-textarea" rows={3} maxLength={1500} value={closing.work_done} onChange={(e) => setClosing({ ...closing, work_done: e.target.value })} placeholder={isMaintenance ? 'Ej.: se cambió la válvula de la hornilla 2 y se probó sin fugas' : 'Ej.: lavado profundo de hornillas, parrillas y horno'} />

            <h3 className="hsw-subtitle">Mano de obra</h3>
            <div className="hsw-pay">
              <label className="hsw-label">Ayudante (opcional)
                <input className="hsw-input" maxLength={120} value={closing.helper_name} onChange={(e) => setClosing({ ...closing, helper_name: e.target.value })} placeholder="Nombre del ayudante" />
              </label>
              <label className="hsw-label">Horas trabajadas
                <input className="hsw-input" type="number" min="0" max="48" step="0.25" inputMode="decimal" value={closing.labor_hours} onChange={(e) => setClosing({ ...closing, labor_hours: e.target.value })} />
              </label>
            </div>

            <h3 className="hsw-subtitle">Observaciones</h3>
            <textarea className="hsw-input hsw-textarea" rows={2} maxLength={1500} value={closing.worker_notes} onChange={(e) => setClosing({ ...closing, worker_notes: e.target.value })} placeholder="Recomendaciones al cliente, algo que deba saber la oficina…" />

            <h3 className="hsw-subtitle">Cobro del servicio</h3>
            {request.can_collect ? (
              <>
                <div className="hsw-toggle">
                  <button type="button" className={payment.received === true ? 'is-active is-green' : ''} onClick={() => setPayment({ ...payment, received: true })}>Cobré</button>
                  <button type="button" className={payment.received === false ? 'is-active is-amber' : ''} onClick={() => setPayment({ ...payment, received: false })}>No cobré</button>
                </div>
                {payment.received === true && (
                  <div className="hsw-pay">
                    <label className="hsw-label">Método
                      <select className="hsw-input" value={payment.payment_method} onChange={(e) => setPayment({ ...payment, payment_method: e.target.value })}>
                        {SERVICE_PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                      </select>
                    </label>
                    <label className="hsw-label">Monto (S/)
                      <input className="hsw-input" type="number" min="0" step="0.10" inputMode="decimal" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} />
                    </label>
                    {payment.payment_method !== 'EFECTIVO' && (
                      <label className="hsw-label hsw-label--full">N° de operación (opcional)
                        <input className="hsw-input" maxLength={40} value={payment.operation_number} onChange={(e) => setPayment({ ...payment, operation_number: e.target.value })} />
                      </label>
                    )}
                    <p className="hsw-muted hsw-label--full">El cobro entra a tu caja abierta como «Servicio · {request.code}».</p>
                  </div>
                )}
                {payment.received === false && <p className="hsw-muted">La oficina registrará el pago cuando el cliente lo haga.</p>}
              </>
            ) : (
              <p className="hsw-muted">No estás autorizado para cobrar servicios: la oficina registrará el pago del cliente.</p>
            )}

            {pending.length > 0 && <p className="hsw-alert hsw-alert--warn">Espera la respuesta de la oficina sobre {pending.length} producto(s) o quítalos para poder finalizar.</p>}
            <button type="button" className="hsw-btn hsw-btn--finish" disabled={Boolean(busy) || pending.length > 0} onClick={finish}>
              {busy === 'finish' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="check" size={22} strokeWidth={3} />} Finalizar servicio
            </button>
          </section>
        )}

        {/* Devolver el servicio */}
        {(request.can_return ?? RETURNABLE.includes(status)) && (
          <section className="hsw-card hsw-card--muted">
            {!returning ? (
              <button type="button" className="hsw-link-btn hsw-link-btn--danger" onClick={() => setReturning({ reason: '' })}>No puedo atender este servicio (devolverlo)</button>
            ) : (
              <>
                <h2 className="hsw-card__title">Devolver el servicio</h2>
                <label className="hsw-label">Motivo (lo verá la oficina para reasignarlo)
                  <textarea className="hsw-input hsw-textarea" rows={2} maxLength={300} value={returning.reason} onChange={(e) => setReturning({ reason: e.target.value })} placeholder="Ej.: se me malogró la moto, el cliente no está…" />
                </label>
                <div className="hsw-item-form__actions">
                  <button type="button" className="hsw-btn hsw-btn--soft" onClick={() => setReturning(null)}>Volver</button>
                  <button
                    type="button"
                    className="hsw-btn hsw-btn--danger"
                    disabled={busy === 'return'}
                    onClick={async () => {
                      const ok = await run('return', () => homeServiceService.returnService(id, returning.reason));
                      if (ok) navigate('/repartidor/servicios?tab=active', { replace: true });
                    }}
                  >
                    {busy === 'return' ? <span className="hsw-spinner hsw-spinner--light" /> : null} Devolver servicio
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {status === 'FINALIZADO' && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Resumen</h2>
            <dl className="hsw-facts">
              <div><dt>Finalizado</dt><dd>{formatDateTime(request.finished_at)}</dd></div>
              <div><dt>Pago</dt><dd>{paymentStatus?.label || '—'} · {formatSoles(request.amount_paid)}</dd></div>
              {request.helper_name && <div><dt>Ayudante</dt><dd>{request.helper_name}</dd></div>}
              {request.labor_hours !== null && request.labor_hours !== undefined && <div><dt>Horas</dt><dd>{request.labor_hours} h</dd></div>}
            </dl>
            {(request.payments || []).map((p) => (
              <p key={p.id} className="hsw-muted">{PAYMENT_METHOD_LABEL[p.payment_method] || p.payment_method} {formatSoles(p.amount)} · {formatDateTime(p.paid_at)}</p>
            ))}
            {request.work_done && <p className="hsw-note">Trabajo realizado: {request.work_done}</p>}
            {request.worker_notes && <p className="hsw-note">{request.worker_notes}</p>}
          </section>
        )}

        {status === 'CANCELADO' && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Servicio cancelado</h2>
            <p className="hsw-note">{request.cancel_reason}</p>
          </section>
        )}
      </div>
    </div>
  );
};

export default RepartidorServicioDetallePage;
