import { useEffect, useRef, useState } from 'react';
import { UiIcon } from '../ui';
import { prepareVoucherFile } from '../../utils/imageCompression';
import '../../styles/components/voucherAttach.css';

// Mismo límite y formatos que acepta el backend (utils/purchaseVouchers.js)
const MAX_VOUCHER_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp|pdf)$/i;

const isAcceptedVoucher = (file) => {
  const type = String(file?.type || '').toLowerCase();
  if (ACCEPTED_TYPES.includes(type)) return true;
  // Algunos celulares entregan el archivo sin tipo: se decide por la extensión
  return (!type || type === 'application/octet-stream') && ACCEPTED_EXTENSIONS.test(file?.name || '');
};

const isPdfFile = (file) => file?.type === 'application/pdf' || /\.pdf$/i.test(file?.name || '');

const formatSize = (bytes = 0) => (bytes >= 1024 * 1024
  ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
  : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// En celulares y tablets se ofrece además abrir la cámara directamente
const isTouchDevice = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

/**
 * Lógica común del selector: prepara la foto (recomprime), valida formato y peso, y da la
 * vista previa del archivo elegido. La usan el campo completo y el botón compacto.
 */
const useVoucherPicker = ({ file, onChange, disabled }) => {
  const [preview, setPreview] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file || isPdfFile(file)) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const processFile = async (raw) => {
    if (!raw || disabled) return;
    setError('');
    setProcessing(true);
    try {
      const prepared = await prepareVoucherFile(raw);
      if (!isAcceptedVoucher(prepared)) {
        setError('Formato no admitido: adjunta una imagen (JPG, PNG, WEBP) o un PDF.');
        return;
      }
      if (prepared.size > MAX_VOUCHER_BYTES) {
        setError('El archivo pesa más de 10 MB.');
        return;
      }
      onChange?.(prepared);
    } finally {
      setProcessing(false);
    }
  };

  const handleInput = (event) => {
    const raw = event.target.files?.[0];
    event.target.value = '';
    processFile(raw);
  };

  const remove = () => {
    setError('');
    onChange?.(null);
  };

  return { preview, processing, error, processFile, handleInput, remove };
};

/**
 * Adjuntar el comprobante de un pago (captura de Yape/Plin, voucher de transferencia o depósito).
 * Foto con la cámara (celular), imagen de la galería o PDF; en computadora también se puede
 * arrastrar el archivo. Las fotos se recomprimen antes de subir (utils/imageCompression).
 *
 * @param {File|null} file      Archivo elegido (controlado)
 * @param {Function}  onChange  (file|null) => void
 */
export const VoucherAttachField = ({
  label = 'Comprobante de pago',
  file = null,
  onChange,
  hint,
  required = false,
  disabled = false
}) => {
  const cameraRef = useRef(null);
  const fileRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [touch] = useState(isTouchDevice);
  const { preview, processing, error, processFile, handleInput, remove } = useVoucherPicker({ file, onChange, disabled });

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    processFile(event.dataTransfer?.files?.[0]);
  };

  const busy = disabled || processing;

  return (
    <div className={`va ${file ? 'va--filled' : ''}`}>
      <span className="va__label">
        <UiIcon name="paperclip" size={13} /> {label}
        {required ? <em>*</em> : <small>(opcional)</small>}
      </span>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleInput} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={handleInput} />

      {file ? (
        <div className="va__file">
          {preview
            ? <img className="va__thumb" src={preview} alt="Vista previa del comprobante" />
            : <span className="va__thumb va__thumb--doc"><UiIcon name="fileText" size={22} /></span>}
          <div className="va__meta">
            <strong title={file.name}>{file.name}</strong>
            <small>{isPdfFile(file) ? 'PDF' : 'Imagen'} · {formatSize(file.size)}</small>
          </div>
          <button type="button" className="va__change" onClick={() => fileRef.current?.click()} disabled={busy}>
            Cambiar
          </button>
          <button
            type="button"
            className="va__remove"
            onClick={remove}
            disabled={busy}
            aria-label="Quitar comprobante"
            title="Quitar comprobante"
          >
            <UiIcon name="trash" size={15} />
          </button>
        </div>
      ) : (
        <div
          className={`va__drop ${dragging ? 'is-dragging' : ''}`}
          onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          {touch && (
            <button type="button" className="va__action" onClick={() => cameraRef.current?.click()} disabled={busy}>
              <UiIcon name="camera" size={17} /> Tomar foto
            </button>
          )}
          <button type="button" className="va__action" onClick={() => fileRef.current?.click()} disabled={busy}>
            <UiIcon name="image" size={17} /> {touch ? 'Galería o PDF' : 'Adjuntar imagen o PDF'}
          </button>
          {!touch && <span className="va__drop-hint">o arrastra el archivo aquí</span>}
        </div>
      )}

      {processing && <small className="va__hint">Preparando la imagen…</small>}
      {error
        ? <small className="va__error" role="alert">{error}</small>
        : (!file && !processing && hint ? <small className="va__hint">{hint}</small> : null)}
    </div>
  );
};

/**
 * Versión compacta para una fila (p. ej. cada método de un pago mixto): un botón "Adjuntar"
 * que abre el selector del sistema (en el celular ofrece cámara, galería o archivos) y,
 * con archivo, una ficha con miniatura, nombre y botón para quitarlo.
 */
export const VoucherAttachButton = ({ label = 'Comprobante', file = null, onChange, disabled = false }) => {
  const fileRef = useRef(null);
  const { preview, processing, error, handleInput, remove } = useVoucherPicker({ file, onChange, disabled });
  const busy = disabled || processing;

  return (
    <div className="va-c">
      <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={handleInput} />
      {file ? (
        <div className="va-c__file">
          <button
            type="button"
            className="va-c__pick"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            title={`${file.name} · clic para cambiar`}
            aria-label={`Cambiar ${label.toLowerCase()}`}
          >
            {preview
              ? <img className="va-c__thumb" src={preview} alt="" />
              : <span className="va-c__thumb va-c__thumb--doc"><UiIcon name="fileText" size={14} /></span>}
            <span className="va-c__name">{file.name}</span>
          </button>
          <button type="button" className="va-c__remove" onClick={remove} disabled={busy} aria-label={`Quitar ${label.toLowerCase()}`} title="Quitar">
            <UiIcon name="close" size={13} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="va-c__btn"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          aria-label={`Adjuntar ${label.toLowerCase()}`}
          title={`Adjuntar ${label.toLowerCase()} (imagen o PDF)`}
        >
          <UiIcon name="paperclip" size={14} />
          {processing ? 'Preparando…' : <span>Adjuntar<span className="va-c__extra"> comprobante</span></span>}
        </button>
      )}
      {error && <small className="va__error" role="alert">{error}</small>}
    </div>
  );
};

export default VoucherAttachField;
