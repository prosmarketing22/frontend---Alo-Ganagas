import { useEffect, useState } from 'react';
import { UiModal, UiButton, UiIcon } from '../ui';
import { FilePreviewModal } from '../common/FilePreviewModal';
import { VoucherAttachField } from '../payments/VoucherAttachField';
import { purchaseService } from '../../services/purchaseService';
import { getUploadUrl } from '../../config/api.config';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getPaymentMethodLabel, methodTakesVoucher, getVoucherHint } from '../../utils/purchaseLabels';

/**
 * Comprobantes de los pagos a proveedores (purchase_payments.voucher_path):
 *  - PaymentVoucherCell        celda "Comprobante" de las tablas de pagos (Ver / Adjuntar / Cambiar)
 *  - usePaymentVoucherActions  visor en pantalla completa + modal para adjuntar después
 */

const isSupplierBatch = (payment) => String(payment?.batch_code || '').startsWith('PG-');

const describePayment = (payment) => [
  getPaymentMethodLabel(payment.payment_method),
  formatCurrency(payment.amount),
  formatDate(payment.payment_date),
  payment.operation_number ? `Op. ${payment.operation_number}` : null
].filter(Boolean).join(' · ');

/**
 * @param {boolean} canEdit  El pago está vigente y su compra activa: se puede adjuntar o cambiar
 */
export const PaymentVoucherCell = ({ payment, canEdit = false, onView, onAttach }) => {
  if (payment.voucher_path) {
    return (
      <span className="pv-cell">
        <button type="button" className="pv-chip" onClick={() => onView(payment)} title="Ver comprobante">
          <UiIcon name="image" size={13} /> Ver
        </button>
        {canEdit && (
          <button type="button" className="pv-icon" onClick={() => onAttach(payment)} title="Cambiar comprobante" aria-label="Cambiar comprobante">
            <UiIcon name="edit" size={13} />
          </button>
        )}
      </span>
    );
  }
  if (canEdit && methodTakesVoucher(payment.payment_method)) {
    return (
      <button type="button" className="pv-chip pv-chip--attach" onClick={() => onAttach(payment)} title="Adjuntar comprobante">
        <UiIcon name="paperclip" size={13} /> Adjuntar
      </button>
    );
  }
  return <span className="pt-muted">—</span>;
};

/** Modal para adjuntar (o cambiar) el comprobante de un pago ya registrado. */
const VoucherUploadModal = ({ payment, onClose, onSaved }) => {
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setFile(null);
    setError('');
    setSaving(false);
  }, [payment]);

  if (!payment) return null;
  const replacing = Boolean(payment.voucher_path);

  const handleSave = async () => {
    if (!file) return setError('Adjunta la imagen o el PDF del comprobante.');
    setSaving(true);
    setError('');
    try {
      const response = await purchaseService.attachVoucher(payment.id, file);
      onSaved?.(response, payment);
    } catch (err) {
      setError(err.message || 'No se pudo subir el comprobante.');
      setSaving(false);
    }
  };

  return (
    <UiModal
      open
      onClose={onClose}
      busy={saving}
      size="sm"
      icon="paperclip"
      title={replacing ? 'Cambiar comprobante' : 'Adjuntar comprobante'}
      subtitle={describePayment(payment)}
      footer={(
        <>
          <UiButton variant="outline" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton icon="check" onClick={handleSave} loading={saving} disabled={!file}>
            {replacing ? 'Guardar cambio' : 'Guardar comprobante'}
          </UiButton>
        </>
      )}
    >
      <div className="pm">
        <VoucherAttachField
          label={`Comprobante de ${getPaymentMethodLabel(payment.payment_method)}`}
          file={file}
          onChange={setFile}
          required
          disabled={saving}
          hint={getVoucherHint(payment.payment_method)}
        />
        {isSupplierBatch(payment) && (
          <p className="pv-note">Este pago se aplicó a varias compras ({payment.batch_code}): el comprobante quedará en todas.</p>
        )}
        {replacing && <p className="pv-note">El comprobante anterior se reemplaza.</p>}
        {error && <p className="pm-error" role="alert">{error}</p>}
      </div>
    </UiModal>
  );
};

/**
 * Visor + modal de carga para las tablas de pagos.
 * @param {Function} onAttached  (response, payment) => void, tras guardar un comprobante
 * @returns {{ viewVoucher: Function, attachVoucher: Function, voucherModals: JSX.Element }}
 */
export const usePaymentVoucherActions = (onAttached) => {
  const [preview, setPreview] = useState(null);
  const [attachTarget, setAttachTarget] = useState(null);

  // Escape cierra primero el visor y no el modal que está debajo
  useEffect(() => {
    if (!preview) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setPreview(null);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [preview]);

  const voucherModals = (
    <>
      {/* Solo se monta con un comprobante elegido (FilePreviewModal no admite una ruta vacía) */}
      {preview?.voucher_path && (
        <FilePreviewModal
          isOpen
          onClose={() => setPreview(null)}
          fileUrl={getUploadUrl(preview.voucher_path)}
          fileName={preview.voucher_path.split('/').pop()}
          title={`Comprobante de ${getPaymentMethodLabel(preview.payment_method)}`}
          description={[preview.purchase_number, describePayment(preview)].filter(Boolean).join(' · ')}
        />
      )}
      <VoucherUploadModal
        payment={attachTarget}
        onClose={() => setAttachTarget(null)}
        onSaved={(response, payment) => {
          setAttachTarget(null);
          onAttached?.(response, payment);
        }}
      />
    </>
  );

  return {
    viewVoucher: setPreview,
    attachVoucher: setAttachTarget,
    voucherModals
  };
};
