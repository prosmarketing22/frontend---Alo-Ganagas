import { useState } from 'react';
import { UiButton } from '../../ui/UiButton';
import { UiModal } from '../../ui/UiModal';
import { appAccessService } from '../../../services/appAccessService';
import { ERROR_REASONS } from '../../../utils/appAccess';
import '../../../styles/components/appAccess.css';

/**
 * Ventana para registrar por qué no se pudo enviar el mensaje.
 */
export const ErrorReasonModal = ({ open, onClose, onSubmit, busy = false }) => {
  const [preset, setPreset] = useState('');
  const [other, setOther] = useState('');
  const reason = preset === 'OTRO' ? other.trim() : preset;

  const close = () => {
    if (busy) return;
    setPreset('');
    setOther('');
    onClose();
  };

  return (
    <UiModal
      open={open}
      onClose={close}
      busy={busy}
      size="sm"
      icon="alert"
      title="No se pudo enviar"
      subtitle="Indica qué pasó para tenerlo en el historial."
      footer={(
        <>
          <UiButton variant="ghost" onClick={close} disabled={busy}>Cancelar</UiButton>
          <UiButton className="aa-btn-danger" onClick={() => onSubmit(reason)} disabled={!reason} loading={busy}>
            Registrar error de envío
          </UiButton>
        </>
      )}
    >
      <div className="aa-reasons" role="radiogroup" aria-label="Motivo">
        {[...ERROR_REASONS, 'OTRO'].map((item) => (
          <label key={item} className={`aa-reason ${preset === item ? 'is-selected' : ''}`}>
            <input type="radio" name="aa-reason" value={item} checked={preset === item} onChange={() => setPreset(item)} />
            <span>{item === 'OTRO' ? 'Otro motivo' : item}</span>
          </label>
        ))}
      </div>
      {preset === 'OTRO' && (
        <textarea
          className="aa-input aa-textarea"
          rows={3}
          maxLength={255}
          autoFocus
          value={other}
          onChange={(e) => setOther(e.target.value)}
          placeholder="Describe el problema"
        />
      )}
    </UiModal>
  );
};

/**
 * Botones para confirmar lo que muestra WhatsApp de un envío:
 * ✓ Enviado · ✓✓ Entregado · ✕ No se pudo. Muestra solo los cambios permitidos.
 * @param {Object} send   { id, status }
 * @param {(result) => void} onConfirmed  recibe { send, access }
 * @param {'sm'|'md'} size
 */
export const SendStatusActions = ({ send, onConfirmed, onError, size = 'sm', className = '' }) => {
  const [busy, setBusy] = useState(null);
  const [reasonOpen, setReasonOpen] = useState(false);
  if (!send || send.status === 'ENTREGADO') return null;

  const confirm = async (status, reason) => {
    setBusy(status);
    try {
      const res = await appAccessService.confirm(send.id, status, reason);
      setReasonOpen(false);
      onConfirmed?.(res.data);
    } catch (err) {
      onError?.(err.message || 'No se pudo confirmar el envío');
    } finally {
      setBusy(null);
    }
  };

  const options = [
    send.status !== 'ENVIADO' && { status: 'ENVIADO', label: '✓ Enviado', title: 'WhatsApp muestra un check (✓): recibió el mensaje' },
    { status: 'ENTREGADO', label: '✓✓ Entregado', title: 'WhatsApp muestra doble check (✓✓): llegó al celular del cliente' },
    send.status !== 'ERROR' && { status: 'ERROR', label: '✕ No se pudo', title: 'No se pudo enviar el mensaje' }
  ].filter(Boolean);

  return (
    <div className={`aa-confirm-actions aa-confirm-actions--${size} ${className}`}>
      {options.map((option) => (
        <button
          key={option.status}
          type="button"
          className={`aa-confirm-btn aa-confirm-btn--${option.status.toLowerCase()}`}
          title={option.title}
          disabled={Boolean(busy)}
          onClick={() => (option.status === 'ERROR' ? setReasonOpen(true) : confirm(option.status))}
        >
          {busy === option.status ? '…' : option.label}
        </button>
      ))}
      <ErrorReasonModal
        open={reasonOpen}
        busy={busy === 'ERROR'}
        onClose={() => setReasonOpen(false)}
        onSubmit={(reason) => confirm('ERROR', reason)}
      />
    </div>
  );
};

export default SendStatusActions;
