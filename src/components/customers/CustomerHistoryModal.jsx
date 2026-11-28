import { useEffect } from 'react';
import { CustomerHistoryTimeline } from './CustomerHistoryTimeline';

/**
 * Modal "Historial" de un cliente (botón de la tabla de Gestión de clientes).
 */
export const CustomerHistoryModal = ({ customer, isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEscape = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen || !customer) return null;

  return (
    <div className="customers-modal-overlay" onClick={onClose}>
      <div className="customers-modal customers-modal--lg" onClick={(e) => e.stopPropagation()}>
        <div className="customers-modal-header">
          <div>
            <h2 className="customers-modal-title">
              <span className="customers-modal-title-icon">🕘</span>
              Historial de modificaciones
            </h2>
            <p className="cp-modal-subtitle">{customer.full_name}</p>
          </div>
          <button onClick={onClose} className="customers-modal-close" aria-label="Cerrar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="customers-modal-body">
          <CustomerHistoryTimeline customerId={customer.id} />
        </div>
      </div>
    </div>
  );
};
