import { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { OrderTopBar } from '../../components/portal/order/OrderChrome';
import { StoveIcon, ToolsIcon } from '../../components/homeServices/HomeServiceIcons';
import { PhotoStrip } from '../../components/homeServices/PhotoStrip';
import { UiIcon } from '../../components/ui/UiIcon';
import { homeServiceService } from '../../services/homeServiceService';
import { SocketContext } from '../../features/socket';
import {
  CANCEL_REASONS_CUSTOMER,
  CUSTOMER_STEPS,
  HOME_SERVICE_STATUS,
  PAYMENT_STATUS,
  formatDateTime,
  formatDay,
  formatSoles,
  kindLabel,
  kitchenText,
  serviceWhen,
  slotShort,
  telLink,
  workText
} from '../../utils/homeServiceLabels';
import './CreateOrderPage.css';
import './HomeServices.css';

const STEP_INDEX = Object.fromEntries(CUSTOMER_STEPS.map((s, i) => [s.status, i]));

/** Línea de tiempo con los pasos del servicio */
const Timeline = ({ request }) => {
  const current = STEP_INDEX[request.status] ?? 0;
  return (
    <ol className="hsv-timeline">
      {CUSTOMER_STEPS.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'next';
        const at = step.at ? request[step.at] : null;
        return (
          <li key={step.status} className={`hsv-timeline__step is-${state}`}>
            <span className="hsv-timeline__dot">{state === 'done' ? <UiIcon name="check" size={12} strokeWidth={3.2} /> : null}</span>
            <span className="hsv-timeline__text">
              <strong>{step.label}</strong>
              {at && state !== 'next' && <small>{formatDateTime(at)}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

const Row = ({ icon, label, children }) => (
  <div className="hsv-row">
    <span className="hsv-row__icon"><UiIcon name={icon} size={16} /></span>
    <span className="hsv-row__label">{label}</span>
    <span className="hsv-row__value">{children}</span>
  </div>
);

/**
 * Detalle de un servicio a domicilio para el cliente (Lavado de Cocina o Mantenimiento y
 * Reparación generado por la oficina): estado en tiempo real,
 * precio (aceptar la cotización), programación, trabajador, fotos del antes y después.
 */
export const HomeServiceDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const socket = useContext(SocketContext)?.socket;
  const [request, setRequest] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelOther, setCancelOther] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await homeServiceService.getMyRequest(id);
      setRequest(response.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la solicitud');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = (data) => { if (Number(data?.id) === Number(id)) load(); };
    socket.on('home_service_changed', onChanged);
    return () => socket.off('home_service_changed', onChanged);
  }, [socket, id, load]);

  const accept = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const response = await homeServiceService.acceptPrice(id);
      setRequest(response.data);
    } catch (err) {
      setActionError(err.message);
      load();
    } finally {
      setBusy(false);
    }
  };

  const confirmCancel = async () => {
    const reason = cancelReason === 'OTRO' ? cancelOther.trim() : cancelReason;
    if (!reason || reason.length < 3) {
      setActionError('Cuéntanos el motivo de la cancelación');
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const response = await homeServiceService.cancelMyRequest(id, reason);
      setRequest(response.data);
      setCancelOpen(false);
    } catch (err) {
      setActionError(err.message);
      load();
    } finally {
      setBusy(false);
    }
  };

  let content;
  if (error) {
    content = (
      <div className="hsv-empty">
        <p>{error}</p>
        <button type="button" className="hsv-btn hsv-btn--outline" onClick={() => navigate('/portal/services')}>Volver</button>
      </div>
    );
  } else if (!request) {
    content = <div className="hsv-loading"><span className="hsv-spinner" /> Cargando…</div>;
  } else {
    const status = HOME_SERVICE_STATUS[request.status] || {};
    const payment = PAYMENT_STATUS[request.payment_status];
    const workerPhone = telLink(request.worker_phone);
    const isMaintenance = request.service_kind === 'MANTENIMIENTO_REPARACION';
    const HeroIcon = isMaintenance ? ToolsIcon : StoveIcon;
    content = (
      <div className="hsv-detail">
        <section className={`hsv-hero hsv-tone--${status.tone || 'gray'}`}>
          <span className="hsv-hero__icon"><HeroIcon size={28} strokeWidth={2.1} /></span>
          <div className="hsv-hero__text">
            <span className="hsv-hero__code">{kindLabel(request.service_kind)} · {request.code}</span>
            <strong>{status.label}</strong>
            <span>
              {request.status === 'PENDIENTE' && (request.requires_quote ? 'Recibimos tu solicitud. Te contactaremos con el precio.' : 'Recibimos tu solicitud. Pronto la confirmaremos.')}
              {request.status === 'EN_EVALUACION' && (request.can_accept_price ? 'Revisa el precio y confírmalo para programar tu servicio.' : 'Estamos revisando tu cocina y el precio.')}
              {request.status === 'CONFIRMADO' && 'Tu servicio está confirmado. Pronto te asignaremos un trabajador.'}
              {request.status === 'ASIGNADO' && `Te atenderá ${request.worker_name || 'nuestro trabajador'} el ${serviceWhen(request)}.`}
              {request.status === 'EN_CAMINO' && `${request.worker_name || 'Nuestro trabajador'} va en camino a tu domicilio.`}
              {request.status === 'EN_DOMICILIO' && `${request.worker_name || 'Nuestro trabajador'} llegó a tu domicilio.`}
              {request.status === 'EN_PROCESO' && (isMaintenance ? 'Estamos trabajando en tu cocina.' : 'Estamos lavando tu cocina.')}
              {request.status === 'FINALIZADO' && (isMaintenance ? '¡Listo! Terminamos el trabajo en tu cocina.' : '¡Listo! Tu cocina quedó como nueva.')}
              {request.status === 'CANCELADO' && (request.cancel_reason || 'La solicitud fue cancelada.')}
            </span>
          </div>
        </section>

        {request.can_accept_price && (
          <section className="hsv-quote">
            <span className="hsv-quote__label">Precio del servicio</span>
            <strong className="hsv-quote__value">{formatSoles(request.agreed_price)}</strong>
            <p>Si estás de acuerdo, confirma y programaremos la visita.</p>
            <button type="button" className="hsv-submit hsv-submit--sm" onClick={accept} disabled={busy}>
              {busy ? <span className="hsv-spinner hsv-spinner--light" /> : <UiIcon name="check" size={20} strokeWidth={3} />}
              Aceptar precio y confirmar
            </button>
          </section>
        )}

        {actionError && <div className="hsv-alert"><UiIcon name="alert" size={16} /> {actionError}</div>}

        {request.status !== 'CANCELADO' && (
          <section className="hsv-card-block">
            <h3 className="hsv-card-block__title">Seguimiento</h3>
            <Timeline request={request} />
          </section>
        )}

        <section className="hsv-card-block">
          <h3 className="hsv-card-block__title">Detalle del servicio</h3>
          <Row icon="pin" label="Dirección">{[request.address, request.district].filter(Boolean).join(' - ')}{request.reference ? <small>Ref.: {request.reference}</small> : null}</Row>
          {request.kitchen_type_label && <Row icon="box" label="Cocina">{kitchenText(request)}</Row>}
          <Row icon="star" label={isMaintenance ? 'Trabajo' : 'Limpieza'}>{workText(request)}{request.work_description ? <small>{request.work_description}</small> : null}</Row>
          {request.preferred_date && <Row icon="calendar" label="Fecha deseada">{formatDay(request.preferred_date)}{request.preferred_slot_label ? ` · ${slotShort(request.preferred_slot_label)}` : ''}</Row>}
          {request.scheduled_date && <Row icon="clock" label="Programado">{serviceWhen(request)}</Row>}
          {request.worker_name && (
            <Row icon="user" label="Trabajador">
              {request.worker_name}
              {workerPhone && ['ASIGNADO', 'EN_CAMINO', 'EN_DOMICILIO', 'EN_PROCESO'].includes(request.status) && (
                <a className="hsv-link-btn" href={workerPhone}><UiIcon name="phone" size={14} /> Llamar</a>
              )}
            </Row>
          )}
          <Row icon="dollar" label="Precio">
            {request.final_price !== null ? formatSoles(request.final_price) : 'Por cotizar'}
            {request.agreed_price === null && request.estimated_price !== null && request.status !== 'FINALIZADO' ? <small>Precio estimado según tarifa</small> : null}
          </Row>
          {request.status === 'FINALIZADO' && payment && (
            <Row icon="wallet" label="Pago">
              <span className={`hsv-chip hsv-tone--${payment.tone}`}>{payment.label}</span>
              {request.amount_paid > 0 && <small>Pagado: {formatSoles(request.amount_paid)}</small>}
            </Row>
          )}
          {request.notes && <Row icon="fileText" label="Tus observaciones">{request.notes}</Row>}
          <Row icon="clock" label="Solicitado">{formatDateTime(request.created_at)}</Row>
        </section>

        {request.photo_path && (
          <section className="hsv-card-block">
            <h3 className="hsv-card-block__title">Foto que enviaste</h3>
            <PhotoStrip photos={[{ url: request.photo_path }]} title="Foto de la cocina" />
          </section>
        )}

        {request.status === 'FINALIZADO' && (request.before_photos?.length > 0 || request.after_photos?.length > 0) && (
          <section className="hsv-card-block">
            <h3 className="hsv-card-block__title">Antes y después</h3>
            {request.before_photos?.length > 0 && <PhotoStrip label="Antes" photos={request.before_photos} title="Antes del servicio" />}
            {request.after_photos?.length > 0 && <PhotoStrip label="Después" tone="green" photos={request.after_photos} title="Después del servicio" />}
            {request.work_done && <p className="hsv-note"><UiIcon name="check" size={15} /> {request.work_done}</p>}
            {request.worker_notes && <p className="hsv-note"><UiIcon name="info" size={15} /> {request.worker_notes}</p>}
          </section>
        )}

        {request.can_cancel && !cancelOpen && (
          <button type="button" className="hsv-btn hsv-btn--danger-ghost" onClick={() => { setCancelOpen(true); setActionError(null); }}>
            Cancelar solicitud
          </button>
        )}

        {cancelOpen && (
          <section className="hsv-card-block hsv-cancel">
            <h3 className="hsv-card-block__title">¿Por qué cancelas?</h3>
            <div className="hsv-options">
              {[...CANCEL_REASONS_CUSTOMER, 'OTRO'].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className={`hsv-option ${cancelReason === reason ? 'is-selected' : ''}`}
                  onClick={() => setCancelReason(reason)}
                >
                  <span className={`hsv-radio ${cancelReason === reason ? 'is-checked' : ''}`}><span /></span>
                  <span className="hsv-option__label">{reason === 'OTRO' ? 'Otro motivo' : reason}</span>
                </button>
              ))}
            </div>
            {cancelReason === 'OTRO' && (
              <input className="hsv-input" maxLength={200} placeholder="Escribe el motivo" value={cancelOther} onChange={(e) => setCancelOther(e.target.value)} />
            )}
            <div className="hsv-actions hsv-actions--row">
              <button type="button" className="hsv-btn hsv-btn--outline" onClick={() => setCancelOpen(false)} disabled={busy}>Volver</button>
              <button type="button" className="hsv-btn hsv-btn--danger" onClick={confirmCancel} disabled={busy}>
                {busy ? 'Cancelando…' : 'Cancelar solicitud'}
              </button>
            </div>
          </section>
        )}

        {!isMaintenance && (
          <button type="button" className="hsv-btn hsv-btn--outline" onClick={() => navigate('/portal/services/kitchen-cleaning')}>
            Solicitar otro lavado
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="of-page hsv-page">
      <OrderTopBar title={request ? `Solicitud ${request.code}` : 'Mi solicitud'} onBack={() => navigate('/portal/services')} />
      <main className="of-main hsv-main">{content}</main>
    </div>
  );
};

export default HomeServiceDetailPage;
