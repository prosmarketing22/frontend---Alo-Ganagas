import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { UiIcon } from '../../components/ui';
import { CustomerIdentity } from '../../components/common/CustomerIdentity';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { PhotoStrip } from '../../components/homeServices/PhotoStrip';
import { homeServiceService } from '../../services/homeServiceService';
import { useSocket } from '../../features/socket/SocketContext';
import { prepareVoucherFile } from '../../utils/imageCompression';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  SERVICE_PAYMENT_METHODS,
  formatDateTime,
  formatSoles,
  kitchenText,
  mapsLink,
  serviceWhen,
  statusLabel,
  statusTone,
  telLink,
  whatsappLink
} from '../../utils/homeServiceLabels';
import './RepartidorServicios.css';

const MAX_PHOTOS = 6;
const SLOTS = [
  { key: 'ANTES', field: 'before_photos', label: 'Antes', hint: 'Cómo encontraste la cocina', tone: 'blue' },
  { key: 'DESPUES', field: 'after_photos', label: 'Después', hint: 'Cómo quedó (obligatoria al menos 1)', tone: 'green' }
];

const emptyMaterial = () => ({ name: '', quantity: '', cost: '' });

/**
 * Atención de un Lavado de Cocina por el trabajador: datos del cliente (dirección primero),
 * En camino → Servicio iniciado → fotos antes/después → materiales, observaciones, cobro → Finalizado.
 */
export const RepartidorServicioLavadoPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket() || {};
  const [request, setRequest] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [uploading, setUploading] = useState(null); // slot
  const [removing, setRemoving] = useState(null); // url
  const [materials, setMaterials] = useState([emptyMaterial()]);
  const [workerNotes, setWorkerNotes] = useState('');
  const [payment, setPayment] = useState({ received: null, payment_method: 'EFECTIVO', amount: '', operation_number: '' });
  const cameraRefs = useRef({});
  const galleryRefs = useRef({});

  const load = useCallback(async () => {
    try {
      const response = await homeServiceService.getWorkerRequest(id);
      setRequest(response.data);
      setPayment((prev) => (prev.amount ? prev : { ...prev, amount: response.data.balance_due ? String(response.data.balance_due) : '' }));
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el servicio');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = (data) => { if (Number(data?.id) === Number(id)) load(); };
    socket.on('home_service_changed', onChanged);
    return () => socket.off('home_service_changed', onChanged);
  }, [socket, id, load]);

  const run = async (key, fn) => {
    setBusy(key);
    setActionError(null);
    setNotice(null);
    try {
      const response = await fn();
      if (response?.data) setRequest(response.data);
      if (response?.message) setNotice(response.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (err) {
      setActionError(err.message || 'No se pudo completar la acción');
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
      setActionError(err.message || 'No se pudo subir la foto');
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
      setActionError(err.message || 'No se pudo quitar la foto');
    } finally {
      setRemoving(null);
    }
  };

  const updateMaterial = (index, patch) => setMaterials((list) => list.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  const finish = async () => {
    if (payment.received === null) {
      setActionError('Indica si cobraste el servicio o no');
      return;
    }
    if (!(request.after_photos?.length > 0)) {
      setActionError('Agrega al menos una foto de cómo quedó la cocina (después)');
      return;
    }
    await run('finish', () => homeServiceService.finishService(id, {
      materials: materials.filter((m) => m.name.trim()).map((m) => ({ name: m.name.trim(), quantity: m.quantity.trim(), cost: m.cost === '' ? null : m.cost })),
      worker_notes: workerNotes,
      payment: payment.received
        ? { received: true, payment_method: payment.payment_method, amount: payment.amount, operation_number: payment.operation_number }
        : { received: false }
    }));
  };

  if (error) {
    return (
      <div className="hsw-page"><div className="hsw-container">
        <button type="button" className="hsw-back" onClick={() => navigate('/repartidor/servicios')}><UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Mis servicios</button>
        <div className="hsw-alert">⚠️ {error}</div>
      </div></div>
    );
  }

  if (!request) {
    return <div className="hsw-page"><div className="hsw-container"><div className="hsw-loading"><span className="hsw-spinner" /> Cargando…</div></div></div>;
  }

  const status = request.status;
  const phone = request.contact_phone || request.customer_phone;
  const tel = telLink(phone);
  const wa = whatsappLink(phone, `Hola ${request.customer_name?.split(' ')[0] || ''}, soy de Aló Ganagas, voy por el lavado de tu cocina (${request.code}).`);
  const maps = mapsLink(request);
  const inProcess = status === 'EN_PROCESO';
  const paymentStatus = PAYMENT_STATUS[request.payment_status];
  const cajaClosed = actionError && /caja está cerrada/i.test(actionError);

  return (
    <div className="hsw-page">
      <div className="hsw-container">
        <button type="button" className="hsw-back" onClick={() => navigate('/repartidor/servicios')}>
          <UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Mis servicios
        </button>

        <section className={`hsw-hero hsw-tone--${statusTone(status)}`}>
          <span className="hsw-hero__icon"><StoveIcon size={26} strokeWidth={2} /></span>
          <div>
            <span className="hsw-hero__code">Lavado de Cocina · {request.code}</span>
            <strong>{statusLabel(status)}</strong>
            <span>{serviceWhen(request)}</span>
          </div>
        </section>

        {notice && <div className="hsw-alert hsw-alert--ok">✓ {notice}</div>}
        {actionError && (
          <div className="hsw-alert">
            ⚠️ {actionError}
            {cajaClosed && <Link to="/repartidor/caja" className="hsw-alert__link">Ir a Mi Caja</Link>}
          </div>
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
          <div className="hsw-contact">
            {tel && <a className="hsw-contact__btn hsw-contact__btn--call" href={tel}><UiIcon name="phone" size={16} /> Llamar</a>}
            {wa && <a className="hsw-contact__btn hsw-contact__btn--wa" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
            {maps && <a className="hsw-contact__btn hsw-contact__btn--map" href={maps} target="_blank" rel="noreferrer"><UiIcon name="pin" size={16} /> Cómo llegar</a>}
          </div>
        </section>

        {/* Servicio */}
        <section className="hsw-card">
          <h2 className="hsw-card__title">Servicio</h2>
          <dl className="hsw-facts">
            <div><dt>Tipo de limpieza</dt><dd>{request.cleaning_type_label}</dd></div>
            <div><dt>Cocina</dt><dd>{kitchenText(request)}</dd></div>
            <div><dt>Programado</dt><dd>{serviceWhen(request)}</dd></div>
            <div><dt>Precio a cobrar</dt><dd className="hsw-facts__price">{request.final_price !== null ? formatSoles(request.final_price) : 'Por confirmar'}</dd></div>
          </dl>
          {request.notes && <p className="hsw-note">Cliente: “{request.notes}”</p>}
          {request.photo_path && <PhotoStrip photos={[{ url: request.photo_path }]} label="Foto del cliente" title={`Cocina ${request.code}`} />}
        </section>

        {/* Pasos */}
        {status === 'ASIGNADO' && (
          <div className="hsw-steps">
            <button type="button" className="hsw-btn hsw-btn--primary" disabled={Boolean(busy)} onClick={() => run('way', () => homeServiceService.markOnTheWay(id))}>
              {busy === 'way' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="truck" size={20} />} Voy en camino
            </button>
            <button type="button" className="hsw-btn hsw-btn--outline" disabled={Boolean(busy)} onClick={() => run('start', () => homeServiceService.startService(id))}>
              Ya estoy en el domicilio: iniciar
            </button>
          </div>
        )}
        {status === 'EN_CAMINO' && (
          <div className="hsw-steps">
            <button type="button" className="hsw-btn hsw-btn--primary" disabled={Boolean(busy)} onClick={() => run('start', () => homeServiceService.startService(id))}>
              {busy === 'start' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="play" size={20} />} Servicio iniciado
            </button>
          </div>
        )}

        {/* Fotos antes / después */}
        {(inProcess || status === 'FINALIZADO') && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Fotos del servicio</h2>
            {SLOTS.map((slot) => {
              const photos = request[slot.field] || [];
              return (
                <div key={slot.key} className="hsw-photo-slot">
                  <div className="hsw-photo-slot__head">
                    <span className={`hsw-chip hsw-tone--${slot.tone === 'green' ? 'green' : 'blue'}`}>{slot.label}</span>
                    {inProcess && <span className="hsw-muted">{slot.hint}</span>}
                  </div>
                  <PhotoStrip
                    photos={photos}
                    tone={slot.tone}
                    title={`${slot.label} ${request.code}`}
                    onRemove={inProcess ? (photo) => removePhoto(slot, photo) : undefined}
                    removing={removing}
                  />
                  {inProcess && photos.length < MAX_PHOTOS && (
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

        {/* Cierre del servicio */}
        {inProcess && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Finalizar servicio</h2>

            <h3 className="hsw-subtitle">Materiales utilizados</h3>
            {materials.map((m, index) => (
              <div key={index} className="hsw-material">
                <input className="hsw-input" placeholder="Material (ej. desengrasante)" maxLength={80} value={m.name} onChange={(e) => updateMaterial(index, { name: e.target.value })} />
                <input className="hsw-input hsw-input--sm" placeholder="Cant." maxLength={30} value={m.quantity} onChange={(e) => updateMaterial(index, { quantity: e.target.value })} />
                <input className="hsw-input hsw-input--sm" placeholder="Costo S/" type="number" min="0" step="0.10" inputMode="decimal" value={m.cost} onChange={(e) => updateMaterial(index, { cost: e.target.value })} />
                <button type="button" className="hsw-icon-btn" aria-label="Quitar material" onClick={() => setMaterials((list) => (list.length === 1 ? [emptyMaterial()] : list.filter((_, i) => i !== index)))}>
                  <UiIcon name="trash" size={16} />
                </button>
              </div>
            ))}
            <button type="button" className="hsw-link-btn" onClick={() => setMaterials((list) => [...list, emptyMaterial()])}>+ Agregar material</button>

            <h3 className="hsw-subtitle">Observaciones</h3>
            <textarea className="hsw-input hsw-textarea" rows={3} maxLength={1500} value={workerNotes} onChange={(e) => setWorkerNotes(e.target.value)} placeholder="Cómo quedó, recomendaciones al cliente, algo que deba saber la oficina…" />

            <h3 className="hsw-subtitle">Pago del cliente</h3>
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
                <p className="hsw-muted hsw-label--full">El cobro entra a tu caja abierta como «Servicio de Lavado».</p>
              </div>
            )}
            {payment.received === false && <p className="hsw-muted">La oficina registrará el pago cuando el cliente lo haga.</p>}

            <button type="button" className="hsw-btn hsw-btn--finish" disabled={Boolean(busy)} onClick={finish}>
              {busy === 'finish' ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="check" size={22} strokeWidth={3} />} Finalizar servicio
            </button>
          </section>
        )}

        {status === 'FINALIZADO' && (
          <section className="hsw-card">
            <h2 className="hsw-card__title">Resumen</h2>
            <dl className="hsw-facts">
              <div><dt>Finalizado</dt><dd>{formatDateTime(request.finished_at)}</dd></div>
              <div><dt>Pago</dt><dd>{paymentStatus?.label || '—'} · {formatSoles(request.amount_paid)}</dd></div>
            </dl>
            {(request.payments || []).map((p) => (
              <p key={p.id} className="hsw-muted">{PAYMENT_METHOD_LABEL[p.payment_method] || p.payment_method} {formatSoles(p.amount)} · {formatDateTime(p.paid_at)}</p>
            ))}
            {(request.materials || []).length > 0 && (
              <ul className="hsw-list-plain">
                {request.materials.map((m, i) => <li key={i}>{m.name}{m.quantity ? ` · ${m.quantity}` : ''}{Number(m.cost) ? ` · ${formatSoles(m.cost)}` : ''}</li>)}
              </ul>
            )}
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

export default RepartidorServicioLavadoPage;
