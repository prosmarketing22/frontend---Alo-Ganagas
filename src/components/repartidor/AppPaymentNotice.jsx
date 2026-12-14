const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <path d="M22 4 12 14.01l-3-3" />
  </svg>
);

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
);

const AlertIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <path d="M12 9v4M12 17h.01" />
  </svg>
);

const METHOD = { YAPE: 'Yape', PLIN: 'Plin', TRANSFERENCIA: 'Transferencia' };

/**
 * Aviso del pago hecho por el cliente desde su App, para el repartidor:
 * pagado (no cobrar), en verificación (no cobrar aún) u observado (cobrar normal).
 * No muestra nada si no hay pago o si el pedido ya se entregó.
 * available: pedido en "Disponibles" (aún sin repartidor).
 */
export const AppPaymentNotice = ({ order, available = false }) => {
  const payment = order?.app_payment;
  const status = order?.order_status || order?.status;
  if (!payment || status === 'ENTREGADO' || status === 'CANCELADO') return null;
  const method = METHOD[payment.payment_method] || payment.payment_method;
  const amount = `S/ ${(Number(payment.amount) || 0).toFixed(2)}`;

  if (payment.status === 'PAGADO') {
    return (
      <div className="dc-banner dc-banner--prereg dc-banner--app-paid" role="status">
        <CheckIcon />
        <span><strong>Pagado desde la App</strong> · {method} {amount}</span>
        <span className="dc-banner__tag">No cobrar</span>
      </div>
    );
  }
  if (payment.status === 'EN_VERIFICACION') {
    return (
      <div className="dc-banner dc-banner--app-review" role="status">
        <ClockIcon />
        <span>
          <strong>Pago desde la App en verificación</strong> · {method} {amount}.{' '}
          {available ? 'Podrás tomar este pedido cuando Gerencia lo verifique.' : 'Gerencia lo está revisando.'}
        </span>
        <span className="dc-banner__tag">{available ? 'Esperar' : 'No cobrar aún'}</span>
      </div>
    );
  }
  if (payment.status === 'OBSERVADO') {
    return (
      <div className="dc-banner dc-banner--app-observed" role="status">
        <AlertIcon />
        <span><strong>Pago de la App observado</strong> por Gerencia: cobra normalmente.</span>
        <span className="dc-banner__tag">Cobrar</span>
      </div>
    );
  }
  return null;
};

export default AppPaymentNotice;
