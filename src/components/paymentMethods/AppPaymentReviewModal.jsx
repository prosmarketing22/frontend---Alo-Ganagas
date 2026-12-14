import { useCallback, useEffect, useState } from 'react';
import '../../styles/components/appPayments.css';
import { appPaymentService } from '../../services/appPaymentService';
import { getUploadUrl } from '../../config/api.config';
import { UiModal, UiButton, UiIcon, StatusBadge } from '../ui';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { FilePreviewModal } from '../common/FilePreviewModal';
import { PaymentBrandIcon } from '../common/PaymentBrandIcon';
import { formatCurrency, formatDate, formatTime12 } from '../../utils/formatters';
import { getOrderStatusConfig } from '../../utils/orderLabels';
import {
  getAppPaymentStatus,
  APP_PAYMENT_EVENT_LABELS,
  ACCOUNT_TYPE_LABELS
} from '../../utils/appPaymentLabels';

const dateTime = (value) => (value ? `${formatDate(value)} · ${formatTime12(value)}` : '—');
const isPdf = (path) => /\.pdf($|\?)/i.test(path || '');

const Row = ({ label, children }) => (
  <div className="app-pay-review__row">
    <span>{label}</span>
    <strong>{children || '—'}</strong>
  </div>
);

const Destination = ({ payment }) => {
  const dest = payment.destination || {};
  if (payment.payment_method === 'TRANSFERENCIA') {
    const account = dest.bank_account;
    if (!account) return <Row label="Cuenta de destino">El cliente no indicó la cuenta</Row>;
    return (
      <>
        <Row label="Cuenta de destino">
          {account.bank_name} · {ACCOUNT_TYPE_LABELS[account.account_type] || account.account_type}
        </Row>
        <Row label="N° de cuenta">{account.account_number}</Row>
        {account.cci_number && <Row label="CCI">{account.cci_number}</Row>}
      </>
    );
  }
  return (
    <>
      <Row label={`${payment.method_label} de destino`}>{dest.phone_number}</Row>
      <Row label="Titular">{dest.holder_name}</Row>
    </>
  );
};

/**
 * Detalle de un pago desde la App para Gerencia: datos del cliente y del pedido,
 * comprobante, alertas de duplicados y acciones (confirmar, observar, anular).
 * Confirmar exige declarar que el dinero ingresó y anotar el N° de operación.
 */
export const AppPaymentReviewModal = ({ paymentId, open, onClose, onChanged }) => {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null); // 'confirm' | 'observe' | 'annul'
  const [form, setForm] = useState({ verified: false, operation: '', note: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    if (!paymentId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await appPaymentService.getById(paymentId);
      setPayment(response.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [paymentId]);

  useEffect(() => {
    if (!open) return;
    setPayment(null);
    setMode(null);
    setSuccess(null);
    setActionError(null);
    load();
  }, [open, load]);

  const openMode = (next) => {
    setMode(next);
    setActionError(null);
    setSuccess(null);
    setForm({
      verified: false,
      operation: payment?.verified_operation_number || payment?.operation_number || '',
      note: '',
      reason: ''
    });
  };

  const runAction = async () => {
    setBusy(true);
    setActionError(null);
    try {
      let response;
      if (mode === 'confirm') {
        response = await appPaymentService.confirm(payment.id, {
          money_verified: form.verified,
          verified_operation_number: form.operation.trim(),
          note: form.note.trim()
        });
      } else if (mode === 'observe') {
        response = await appPaymentService.observe(payment.id, form.reason.trim());
      } else {
        response = await appPaymentService.annul(payment.id, form.reason.trim());
      }
      setPayment(response.data);
      setSuccess(response.message);
      setMode(null);
      onChanged?.(response.data);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const status = payment ? getAppPaymentStatus(payment.status) : null;
  const orderStatus = payment ? getOrderStatusConfig(payment.order_status) : null;
  const orderClosed = payment && ['ENTREGADO', 'CANCELADO'].includes(payment.order_status);
  const applied = Boolean(payment?.applied_at);
  const canConfirm = payment && ['PENDIENTE', 'EN_VERIFICACION', 'OBSERVADO'].includes(payment.status) && !orderClosed;
  const canObserve = payment && ['PENDIENTE', 'EN_VERIFICACION', 'PAGADO'].includes(payment.status) && !applied && payment.order_status !== 'ENTREGADO';
  const canAnnul = payment && payment.status !== 'ANULADO' && !(payment.status === 'PAGADO' && applied);

  const actionValid = mode === 'confirm'
    ? form.verified && form.operation.trim().length > 0
    : form.reason.trim().length >= 5;

  const footer = payment && (
    mode ? (
      <>
        <UiButton variant="outline" onClick={() => setMode(null)} disabled={busy}>Volver</UiButton>
        <UiButton
          icon={mode === 'confirm' ? 'checkCircle' : mode === 'observe' ? 'alert' : 'ban'}
          className={mode === 'annul' ? 'app-pay-btn--danger' : mode === 'observe' ? 'app-pay-btn--warn' : 'app-pay-btn--ok'}
          onClick={runAction}
          loading={busy}
          disabled={!actionValid}
        >
          {mode === 'confirm' ? 'Confirmar pago' : mode === 'observe' ? 'Observar pago' : 'Anular pago'}
        </UiButton>
      </>
    ) : (
      <>
        <UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>
        {canAnnul && <UiButton variant="ghost" icon="ban" className="app-pay-btn--ghost-danger" onClick={() => openMode('annul')}>Anular</UiButton>}
        {canObserve && <UiButton variant="outline" icon="alert" className="app-pay-btn--outline-warn" onClick={() => openMode('observe')}>{payment.status === 'PAGADO' ? 'Revertir y observar' : 'Observar'}</UiButton>}
        {canConfirm && <UiButton icon="checkCircle" className="app-pay-btn--ok" onClick={() => openMode('confirm')}>Confirmar pago</UiButton>}
      </>
    )
  );

  const voucherUrl = payment?.voucher_path ? getUploadUrl(payment.voucher_path) : null;

  return (
    <>
      <UiModal
        open={open}
        onClose={onClose}
        busy={busy}
        size="lg"
        icon="creditCard"
        title={payment ? `Pago ${payment.code}` : 'Pago desde la App'}
        subtitle={payment ? `Pedido ${payment.order_number} · ${payment.customer_name}` : undefined}
        footer={footer}
        className="app-pay-review"
      >
        {loading && !payment && <div className="app-pay-review__state"><span className="app-pay-spinner" /> Cargando pago...</div>}
        {error && <div className="app-pay-alert app-pay-alert--red"><UiIcon name="alert" size={18} /><span>{error}</span></div>}

        {payment && (
          <div className="app-pay-review__body">
            {/* Resumen */}
            <div className="app-pay-review__summary">
              <PaymentBrandIcon method={payment.payment_method} size="lg" />
              <div className="app-pay-review__summary-main">
                <span className="app-pay-review__amount">{formatCurrency(payment.amount)}</span>
                <span className="app-pay-review__method">{payment.method_label}</span>
              </div>
              <StatusBadge tone={status.tone} icon={status.icon}>{status.label}</StatusBadge>
            </div>

            {success && <div className="app-pay-alert app-pay-alert--green"><UiIcon name="checkCircle" size={18} /><span>{success}</span></div>}

            {payment.needs_refund && (
              <div className="app-pay-alert app-pay-alert--red">
                <UiIcon name="alert" size={18} />
                <span>
                  El pedido {payment.order_status === 'CANCELADO' ? <>fue <b>cancelado</b></> : <>ya se <b>entregó y se cobró en la entrega</b></>} y este pago sigue abierto.
                  Revisa tu cuenta: si el dinero ingresó, devuélvelo al cliente y luego anula el pago.
                </span>
              </div>
            )}
            {payment.amount_mismatch && payment.status !== 'ANULADO' && (
              <div className="app-pay-alert app-pay-alert--amber">
                <UiIcon name="alert" size={18} />
                <span>El monto del pago ({formatCurrency(payment.amount)}) no coincide con el total actual del pedido ({formatCurrency(payment.order_total)}). Obsérvalo para que el cliente lo corrija.</span>
              </div>
            )}
            {payment.duplicates?.length > 0 && (
              <div className="app-pay-alert app-pay-alert--red">
                <UiIcon name="alert" size={18} />
                <div>
                  <b>Posible pago repetido.</b> {payment.duplicates.some(d => d.same_voucher) ? 'La misma captura' : 'El mismo N° de operación'} aparece en:
                  <ul className="app-pay-review__dups">
                    {payment.duplicates.map(d => (
                      <li key={d.id}>
                        PA-{String(d.id).padStart(6, '0')} · Pedido {d.order_number} · {d.customer_name} · {getAppPaymentStatus(d.status).label}
                        {d.same_voucher && ' · misma captura'}{d.same_operation && ' · mismo N° de operación'}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            {payment.status === 'OBSERVADO' && payment.review_note && (
              <div className="app-pay-alert app-pay-alert--amber">
                <UiIcon name="alert" size={18} />
                <span><b>Motivo de la observación (lo ve el cliente):</b> {payment.review_note}</span>
              </div>
            )}
            {payment.status === 'ANULADO' && payment.review_note && (
              <div className="app-pay-alert app-pay-alert--blue">
                <UiIcon name="ban" size={18} />
                <span><b>Motivo de la anulación:</b> {payment.review_note}</span>
              </div>
            )}
            {payment.status === 'PAGADO' && applied && (
              <div className="app-pay-alert app-pay-alert--green">
                <UiIcon name="truck" size={18} />
                <span>Se aplicó a la entrega el {dateTime(payment.applied_at)}: el repartidor no cobró y la venta quedó registrada como {payment.method_label}.</span>
              </div>
            )}

            <div className="app-pay-review__grid">
              <section className="app-pay-review__card">
                <h4><UiIcon name="user" size={16} /> Cliente</h4>
                <CustomerIdentity
                  address={payment.customer_address}
                  district={payment.customer_district}
                  name={payment.customer_name}
                  details={[
                    payment.customer_phone && `Cel. ${payment.customer_phone}`,
                    payment.customer_dni && `DNI ${payment.customer_dni}`
                  ]}
                  clamp={false}
                />
              </section>

              <section className="app-pay-review__card">
                <h4><UiIcon name="cart" size={16} /> Pedido</h4>
                <Row label="N° de pedido">{payment.order_number}</Row>
                <Row label="Estado">
                  <StatusBadge tone={orderStatus.tone} size="sm">{orderStatus.label}</StatusBadge>
                </Row>
                <Row label="Total del pedido">{formatCurrency(payment.order_total)}</Row>
                {payment.scheduled_at && <Row label="Programado">{dateTime(payment.scheduled_at)}</Row>}
                <Row label="Repartidor">{payment.deliverer_name || 'Sin asignar'}</Row>
              </section>

              <section className="app-pay-review__card">
                <h4><UiIcon name="creditCard" size={16} /> Datos del pago</h4>
                <Destination payment={payment} />
                <Row label="N° de operación (cliente)">{payment.operation_number}</Row>
                <Row label="Pagó a nombre de">{payment.payer_name}</Row>
                <Row label="Enviado">{dateTime(payment.submitted_at)}</Row>
                {payment.submit_count > 1 && <Row label="Envíos">{payment.submit_count} (corrigió tras una observación)</Row>}
                {payment.customer_note && <Row label="Nota del cliente">{payment.customer_note}</Row>}
              </section>

              <section className="app-pay-review__card">
                <h4><UiIcon name="image" size={16} /> Comprobante</h4>
                {voucherUrl ? (
                  <button type="button" className="app-pay-review__voucher" onClick={() => setPreview(true)}>
                    {isPdf(payment.voucher_path) ? (
                      <span className="app-pay-review__pdf"><UiIcon name="fileText" size={30} />Ver PDF</span>
                    ) : (
                      <img src={voucherUrl} alt="Comprobante del cliente" />
                    )}
                    <span className="app-pay-review__voucher-hint"><UiIcon name="eye" size={14} /> Ver en grande</span>
                  </button>
                ) : (
                  <p className="app-pay-empty">El cliente no adjuntó captura; solo escribió el N° de operación.</p>
                )}
                <p className="app-pay-review__caution">
                  <UiIcon name="info" size={14} /> Una captura puede ser falsa: confirma solo si ves el ingreso en la cuenta.
                </p>
              </section>
            </div>

            {payment.status === 'PAGADO' && (
              <section className="app-pay-review__card app-pay-review__card--ok">
                <h4><UiIcon name="checkCircle" size={16} /> Verificación</h4>
                <Row label="Verificado por">{payment.verified_by_name}</Row>
                <Row label="Fecha">{dateTime(payment.verified_at)}</Row>
                <Row label="N° de operación verificado">{payment.verified_operation_number}</Row>
                {payment.review_note && <Row label="Nota interna">{payment.review_note}</Row>}
              </section>
            )}

            {/* Formulario de la acción */}
            {mode && (
              <section className={`app-pay-action app-pay-action--${mode}`}>
                {mode === 'confirm' && (
                  <>
                    <h4>Confirmar el ingreso del dinero</h4>
                    <p>Revisa tu {payment.payment_method === 'TRANSFERENCIA' ? 'banca por internet' : `app de ${payment.method_label}`} y busca un ingreso de <b>{formatCurrency(payment.amount)}</b>.</p>
                    <label className="app-pay-field">
                      <span>N° de operación que ves en tu cuenta *</span>
                      <input
                        type="text"
                        value={form.operation}
                        maxLength={40}
                        onChange={(e) => setForm(f => ({ ...f, operation: e.target.value }))}
                        placeholder="Ej. 12345678"
                      />
                    </label>
                    <label className="app-pay-field">
                      <span>Nota interna (opcional)</span>
                      <input
                        type="text"
                        value={form.note}
                        maxLength={300}
                        onChange={(e) => setForm(f => ({ ...f, note: e.target.value }))}
                        placeholder="Ej. Visto en el estado de cuenta BCP"
                      />
                    </label>
                    <label className="app-pay-check">
                      <input
                        type="checkbox"
                        checked={form.verified}
                        onChange={(e) => setForm(f => ({ ...f, verified: e.target.checked }))}
                      />
                      <span>Verifiqué que el dinero <b>ingresó a la cuenta de Aló Ganagas</b>. No me baso solo en la captura.</span>
                    </label>
                  </>
                )}
                {mode !== 'confirm' && (
                  <>
                    <h4>{mode === 'observe' ? 'Observar el pago' : 'Anular el pago'}</h4>
                    <p>
                      {mode === 'observe'
                        ? 'El cliente verá este motivo y podrá corregir su pago (adjuntar otra captura o el N° correcto).'
                        : 'El pago se descarta y el cliente podrá pagar de nuevo o pagar al recibir su pedido. Si recibiste dinero, devuélvelo.'}
                    </p>
                    <label className="app-pay-field">
                      <span>{mode === 'observe' ? 'Motivo (lo verá el cliente) *' : 'Motivo de la anulación *'}</span>
                      <textarea
                        rows={3}
                        value={form.reason}
                        maxLength={300}
                        onChange={(e) => setForm(f => ({ ...f, reason: e.target.value }))}
                        placeholder={mode === 'observe' ? 'Ej. No encontramos el ingreso con ese N° de operación.' : 'Ej. El cliente pagó en efectivo al repartidor.'}
                      />
                    </label>
                  </>
                )}
                {actionError && <div className="app-pay-alert app-pay-alert--red"><UiIcon name="alert" size={18} /><span>{actionError}</span></div>}
              </section>
            )}

            {/* Historial */}
            <section className="app-pay-review__card">
              <h4><UiIcon name="clock" size={16} /> Historial</h4>
              <ol className="app-pay-timeline">
                {payment.events.map(event => (
                  <li key={event.id} className={`app-pay-timeline__item app-pay-timeline__item--${(event.to_status || '').toLowerCase()}`}>
                    <span className="app-pay-timeline__dot" />
                    <div>
                      <strong>{APP_PAYMENT_EVENT_LABELS[event.action] || event.action}</strong>
                      <span className="app-pay-timeline__meta">
                        {dateTime(event.created_at)} · {event.user_name || 'Sistema'}{event.user_role ? ` (${event.user_role === 'CLIENTE' ? 'cliente' : event.user_role === 'GERENTE' ? 'gerencia' : event.user_role.toLowerCase()})` : ''}
                      </span>
                      {event.note && <span className="app-pay-timeline__note">{event.note}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </UiModal>

      {preview && voucherUrl && (
        <FilePreviewModal
          isOpen={preview}
          onClose={() => setPreview(false)}
          fileUrl={voucherUrl}
          fileName={payment.voucher_path.split('/').pop()}
          title={`Comprobante ${payment.code}`}
          description={`Pedido ${payment.order_number} · ${formatCurrency(payment.amount)}`}
        />
      )}
    </>
  );
};

export default AppPaymentReviewModal;
