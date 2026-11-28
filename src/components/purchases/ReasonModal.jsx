import { useEffect, useState } from 'react';
import { UiModal, UiButton, UiIcon } from '../ui';

/**
 * Confirmación con motivo obligatorio (anular compra / anular pago).
 */
export const ReasonModal = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  consequences = [],
  confirmText = 'Anular',
  placeholder = 'Ej: Se registró por error'
}) => {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
      setSaving(false);
    }
  }, [open]);

  const handleConfirm = async () => {
    const text = reason.trim();
    if (text.length < 5) {
      setError('Escribe el motivo (mínimo 5 caracteres).');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onConfirm(text);
    } catch (err) {
      setError(err.message || 'No se pudo completar la anulación.');
      setSaving(false);
    }
  };

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={saving}
      size="sm"
      icon={<UiIcon name="alert" size={20} />}
      className="pm-reason"
      title={title}
      footer={(
        <>
          <UiButton variant="outline" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton variant="danger" icon="ban" onClick={handleConfirm} loading={saving}>{confirmText}</UiButton>
        </>
      )}
    >
      {description && <p className="pm-reason__text">{description}</p>}
      {consequences.length > 0 && (
        <ul className="pm-reason__list">
          {consequences.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
      <label className="pf-field">
        <span className="pf-label">Motivo <em>*</em></span>
        <textarea
          className="ui-control__input pf-textarea"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={placeholder}
          maxLength={255}
          autoFocus
        />
      </label>
      {error && <p className="pm-error" role="alert">{error}</p>}
    </UiModal>
  );
};

export default ReasonModal;
