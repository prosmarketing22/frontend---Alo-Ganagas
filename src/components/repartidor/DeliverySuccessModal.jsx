import { useEffect, useMemo } from 'react';
import { ProductThumb } from '../customers/PurchaseHabits';
import { PAYMENT_METHOD_LABELS } from '../../utils/customerProfile';
import './DeliverySuccessModal.css';

const formatMoney = (value) => `S/ ${(Number(value) || 0).toFixed(2)}`;

const formatDateTime = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  const day = d.toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' });
  const time = d.toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day} - ${time}`;
};

/**
 * Resumen de la entrega recién confirmada por el repartidor.
 * @param {object} delivery - pedido entregado (datos de la lista del repartidor)
 * @param {object} deliveryData - lo enviado al confirmar (método, comprobantes, intercambio, puntos)
 * @param {Date} deliveredAt - momento de la confirmación
 */
export const DeliverySuccessModal = ({ delivery, deliveryData, deliveredAt, onClose }) => {
  const details = delivery?.details || [];
  const method = deliveryData?.actual_payment_method;
  const ganagasUsed = Number(deliveryData?.ganagas_amount) || 0;
  const totalPaid = Math.max((Number(delivery?.total) || 0) - ganagasUsed, 0);
  const mixed = Array.isArray(deliveryData?.mixed_payment_details) ? deliveryData.mixed_payment_details : [];

  const emptiesReceived = useMemo(() => {
    const fromExchange = (deliveryData?.details_received || [])
      .reduce((sum, item) => sum + (Number(item.empty_received) || 0), 0);
    const fromReturns = (deliveryData?.additional_returns || [])
      .reduce((sum, item) => sum + (Number(item.quantity_returned) || 0), 0);
    return fromExchange + fromReturns;
  }, [deliveryData]);

  // Miniatura del comprobante subido (archivo local)
  const voucherFile = useMemo(() => {
    const files = Object.values(deliveryData?.vouchers || {}).filter((f) => f instanceof Blob);
    return files[0] || null;
  }, [deliveryData]);
  const voucherUrl = useMemo(() => (voucherFile ? URL.createObjectURL(voucherFile) : null), [voucherFile]);
  useEffect(() => () => { if (voucherUrl) URL.revokeObjectURL(voucherUrl); }, [voucherUrl]);

  const methodLabel = method === 'MIXTO' && mixed.length > 0
    ? mixed.map((p) => `${PAYMENT_METHOD_LABELS[p.method] || p.method} ${formatMoney(p.amount)}`).join(' + ')
    : PAYMENT_METHOD_LABELS[method] || method || '—';

  return (
    <div className="ds-overlay" role="dialog" aria-modal="true" aria-labelledby="ds-title">
      <div className="ds-modal">
        <div className="ds-check" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h2 id="ds-title" className="ds-title">¡Entrega Confirmada!</h2>
        <p className="ds-subtitle">El pedido se ha entregado correctamente.</p>

        <dl className="ds-summary">
          <div><dt>Cliente:</dt><dd className="ds-strong">{delivery?.customer_name || 'Cliente'}</dd></div>
          <div><dt>Pedido:</dt><dd className="ds-strong">{delivery?.order_number || `#${delivery?.id}`}</dd></div>
          <div><dt>Fecha y hora:</dt><dd className="ds-strong">{formatDateTime(deliveredAt || new Date())}</dd></div>
          <div><dt>Total pagado:</dt><dd className="ds-strong ds-amount">{formatMoney(totalPaid)}</dd></div>
          {ganagasUsed > 0 && <div><dt>Puntos Ganagas:</dt><dd>- {formatMoney(ganagasUsed)}</dd></div>}
          <div><dt>Método de pago:</dt><dd><span className="ds-method">{methodLabel}</span></dd></div>
        </dl>

        {details.length > 0 && (
          <ul className="ds-products">
            {details.map((detail, index) => (
              <li key={detail.id || index}>
                <ProductThumb imagePath={detail.image_path} name={detail.product_name} size="md" />
                <div className="ds-products__info">
                  <strong>{detail.product_name}</strong>
                  <span>Cantidad: {Number(detail.quantity)}</span>
                </div>
                <span className="ds-products__amount">{formatMoney(detail.subtotal)}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="ds-row">
          <span className="ds-row__icon" aria-hidden="true">⇄</span>
          <span>Balones vacíos recibidos</span>
          <strong>{emptiesReceived}</strong>
        </div>

        <div className="ds-voucher">
          <span className="ds-voucher__icon" aria-hidden="true">🧾</span>
          <div className="ds-voucher__body">
            <span>Comprobante de pago</span>
            {voucherUrl ? (
              <div className="ds-voucher__preview">
                <img src={voucherUrl} alt="Comprobante de pago" />
                <span className="ds-voucher__ok">✓ Foto adjunta</span>
              </div>
            ) : (
              <span className="ds-voucher__none">
                {method === 'EFECTIVO' ? 'No requerido (efectivo)' : 'Sin foto adjunta'}
              </span>
            )}
          </div>
        </div>

        <div className="ds-thanks">
          <span aria-hidden="true">✓</span>
          <div>
            <strong>Entrega registrada correctamente.</strong>
            <span>Gracias por tu trabajo. 👍</span>
          </div>
        </div>

        <button type="button" className="ds-accept" onClick={onClose} autoFocus>Aceptar</button>
      </div>
    </div>
  );
};
