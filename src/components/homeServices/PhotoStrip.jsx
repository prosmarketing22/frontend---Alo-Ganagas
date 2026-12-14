import { useState } from 'react';
import { getUploadUrl } from '../../config/api.config';
import { FilePreviewModal } from '../common/FilePreviewModal';
import '../../styles/components/homeServices.css';

/**
 * Fila de fotos (antes / después / foto del cliente). Al tocar una se abre en pantalla
 * completa con FilePreviewModal (en el APK nunca se descarga sola).
 * @param {Array<{url:string}>} photos
 * @param {string} label  Etiqueta opcional ("Antes", "Después")
 * @param {'blue'|'green'} tone
 * @param {(photo) => void} onRemove  Si se pasa, cada foto muestra un botón para quitarla
 */
export const PhotoStrip = ({ photos = [], label, tone = 'blue', title = 'Foto', onRemove, removing = null }) => {
  const [preview, setPreview] = useState(null);
  if (!photos.length) return null;
  return (
    <div className="hs-photos">
      {label && <span className={`hs-photos__label hs-photos__label--${tone}`}>{label}</span>}
      <div className="hs-photos__row">
        {photos.map((photo, index) => (
          <div key={photo.url} className="hs-photos__item">
            <button type="button" className="hs-photos__thumb" onClick={() => setPreview({ url: getUploadUrl(photo.url), name: `${title}-${index + 1}.jpg` })}>
              <img src={getUploadUrl(photo.url)} alt={`${title} ${index + 1}`} loading="lazy" />
            </button>
            {onRemove && (
              <button
                type="button"
                className="hs-photos__remove"
                onClick={() => onRemove(photo)}
                disabled={removing === photo.url}
                aria-label="Quitar foto"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      <FilePreviewModal
        isOpen={Boolean(preview)}
        onClose={() => setPreview(null)}
        fileUrl={preview?.url}
        fileName={preview?.name}
        title={title}
        contentType="image/jpeg"
      />
    </div>
  );
};

export default PhotoStrip;
