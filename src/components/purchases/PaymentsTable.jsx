import { UiIcon, StatusBadge } from '../ui';
import { formatCurrency, formatDate, formatTime } from '../../utils/formatters';
import { getDocumentLabel, getPaymentMethodLabel, describePaymentBatch } from '../../utils/purchaseLabels';
import { PaymentVoucherCell } from './PaymentVoucher';

/**
 * Historial de pagos a proveedores.
 */
export const PaymentsTable = ({
  payments = [], loading = false, total = null, onViewPurchase, onAnnul, onViewVoucher, onAttachVoucher
}) => {
  if (!loading && payments.length === 0) {
    return (
      <div className="pt-empty">
        <UiIcon name="coins" size={34} />
        <p>No hay pagos con los filtros seleccionados.</p>
      </div>
    );
  }

  return (
    <div className={`pt-wrap ${loading ? 'pt-wrap--loading' : ''}`}>
      <table className="pt-table pt-table--payments">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Proveedor</th>
            <th>Compra</th>
            <th>Método</th>
            <th>N° operación</th>
            <th>Comprobante</th>
            <th>Detalle</th>
            <th>Registrado por</th>
            <th className="is-num">Monto</th>
            <th>Estado</th>
            <th className="is-center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((payment, index) => {
            const active = payment.status === 'active';
            return (
              <tr key={payment.id} className={`${index % 2 ? 'is-alt' : ''} ${active ? '' : 'is-annulled'}`}>
                <td>
                  <strong>{formatDate(payment.payment_date)}</strong>
                  <small>Reg. {formatDate(payment.date_time_registration)} {formatTime(payment.date_time_registration)}</small>
                </td>
                <td><strong>{payment.supplier_trade_name || payment.supplier_name}</strong></td>
                <td>
                  <button type="button" className="pt-link" onClick={() => onViewPurchase(payment)}>{payment.purchase_number}</button>
                  <small>{getDocumentLabel(payment.document_type, payment.document_number)}</small>
                </td>
                <td>{getPaymentMethodLabel(payment.payment_method)}</td>
                <td>{payment.operation_number || <span className="pt-muted">—</span>}</td>
                <td>
                  <PaymentVoucherCell
                    payment={payment}
                    canEdit={active && payment.purchase_status === 'ACTIVA'}
                    onView={onViewVoucher}
                    onAttach={onAttachVoucher}
                  />
                </td>
                <td>
                  {payment.notes || (payment.is_initial ? 'Pago inicial' : 'Abono')}
                  {payment.batch_code && <small>{describePaymentBatch(payment.batch_code)}</small>}
                  {!active && <small className="is-overdue">Anulado: {payment.annul_reason}</small>}
                </td>
                <td>{payment.registered_by_name || '-'}</td>
                <td className="is-num"><strong>{formatCurrency(payment.amount)}</strong></td>
                <td>
                  {active
                    ? <StatusBadge tone="green" size="sm">Vigente</StatusBadge>
                    : <StatusBadge tone="gray" size="sm">Anulado</StatusBadge>}
                </td>
                <td className="is-center">
                  {active && payment.purchase_status === 'ACTIVA' && (
                    <button type="button" className="pt-action pt-action--danger" onClick={() => onAnnul(payment)} title="Anular pago">
                      <UiIcon name="ban" size={16} />
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        {total && (
          <tfoot>
            <tr>
              <td colSpan={8}>Total pagado ({total.count} registro{total.count === 1 ? '' : 's'}, sin anulados)</td>
              <td className="is-num">{formatCurrency(total.amount)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default PaymentsTable;
