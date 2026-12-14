import { useState } from 'react';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { AppPaymentBadge } from '../common/AppPaymentBadge';
import { blocksDelivererAssignment } from '../../utils/appPaymentLabels';
import './AssignDelivererModal.css';

export const AssignDelivererModal = ({ order, deliverers = [], onAssign, onClose, loading = false, onVerifyPayment }) => {
  const [selectedDeliverer, setSelectedDeliverer] = useState('');
  // Pago desde la App en verificación: primero se confirma u observa
  const paymentBlocked = blocksDelivererAssignment(order);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedDeliverer) {
      alert('Seleccione un repartidor');
      return;
    }
    onAssign(order.id, selectedDeliverer);
  };

  return (
    <div className="assign-modal__overlay">
      <div className="assign-modal">
        <div className="assign-modal__header">
          <h3>Asignar Repartidor</h3>
          <button onClick={onClose} className="assign-modal__close">&times;</button>
        </div>

        <div className="assign-modal__info">
          <p><strong>Pedido:</strong> {order.order_number}</p>
          <CustomerIdentity
            address={order.delivery_address}
            addressFallback="Sin dirección"
            name={order.customer_name}
            size="lg"
            clamp={false}
          />
        </div>

        {paymentBlocked ? (
          <div className="assign-modal__blocked" role="alert">
            <div className="assign-modal__blocked-head">
              <strong>Pago desde la App en verificación</strong>
              <AppPaymentBadge payment={order.app_payment} withMethod />
            </div>
            <p>
              {onVerifyPayment
                ? 'Antes de asignar un repartidor verifica que el dinero ingresó a la cuenta: confírmalo si llegó u obsérvalo si hay un problema.'
                : 'Gerencia debe verificar este pago antes de asignar un repartidor.'}
            </p>
            <div className="assign-modal__actions">
              <button type="button" onClick={onClose} className="assign-modal__btn assign-modal__btn--cancel">
                Cerrar
              </button>
              {onVerifyPayment && (
                <button type="button" onClick={() => onVerifyPayment(order)} className="assign-modal__btn assign-modal__btn--verify">
                  Verificar pago
                </button>
              )}
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="assign-modal__form">
          <div className="assign-modal__field">
            <label>Repartidor *</label>
            <select
              value={selectedDeliverer}
              onChange={(e) => setSelectedDeliverer(e.target.value)}
              className="assign-modal__select"
              required
            >
              <option value="">Seleccione un repartidor...</option>
              {deliverers.map(d => (
                <option key={d.id} value={d.id}>
                  {d.full_name} - {d.phone || 'Sin telefono'}
                </option>
              ))}
            </select>
          </div>

          <div className="assign-modal__actions">
            <button
              type="button"
              onClick={onClose}
              className="assign-modal__btn assign-modal__btn--cancel"
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="assign-modal__btn assign-modal__btn--submit"
              disabled={loading || !selectedDeliverer}
            >
              {loading ? 'Asignando...' : 'Asignar'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};

export default AssignDelivererModal;
