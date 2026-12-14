import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { UiIcon } from '../ui/UiIcon';
import { FilePreviewModal } from '../common/FilePreviewModal';
import { isNativePlatform } from '../../utils/nativeFile';
import {
  resolveVideoPlayback, tutorialCoverUrl, tutorialFileUrl, VIDEO_PROVIDER_LABELS
} from '../../utils/tutorialMedia';
import '../../styles/components/tutorials.css';

// Girar a horizontal solo tiene sentido en un celular en vertical
const useCanRotate = () => {
  const query = '(orientation: portrait) and (pointer: coarse)';
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const onChange = () => setMatches(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return matches;
};

/**
 * Reproductor a pantalla completa dentro de la App.
 * - Video subido: <video> propio (con portada mientras carga).
 * - YouTube / Vimeo / Drive: reproductor integrado del proveedor.
 * El WebView del APK no permite la pantalla completa nativa del video, por eso
 * el botón "Ver en horizontal" gira el reproductor para ocupar toda la pantalla.
 */
export const TutorialVideoViewer = ({ item, sectionName, onClose }) => {
  const playback = resolveVideoPlayback(item);
  const canRotate = useCanRotate();
  const [landscape, setLandscape] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // Al girar el celular de verdad ya no hace falta el giro simulado
  useEffect(() => {
    if (!canRotate) setLandscape(false);
  }, [canRotate]);

  const native = isNativePlatform();

  return createPortal(
    <div className={`tuto-viewer ${landscape ? 'tuto-viewer--landscape' : ''}`} role="dialog" aria-modal="true" aria-label={item.title}>
      <header className="tuto-viewer__bar">
        <button ref={closeRef} type="button" className="tuto-viewer__icon-btn" onClick={onClose} aria-label="Cerrar video">
          <UiIcon name="chevronLeft" size={26} strokeWidth={2.6} />
        </button>
        <h2 className="tuto-viewer__bar-title">{item.title}</h2>
      </header>

      <div className="tuto-viewer__stage">
        {!playback && (
          <div className="tuto-viewer__error">
            <UiIcon name="alert" size={36} />
            <p>Este video no está disponible.</p>
          </div>
        )}

        {playback?.kind === 'file' && !videoError && (
          <video
            key={attempt}
            className="tuto-viewer__video"
            src={playback.src}
            poster={tutorialCoverUrl(item) || undefined}
            controls
            autoPlay
            playsInline
            preload="metadata"
            controlsList={native ? 'nodownload nofullscreen' : 'nodownload'}
            onError={() => setVideoError(true)}
          >
            Tu dispositivo no puede reproducir este video.
          </video>
        )}

        {playback?.kind === 'file' && videoError && (
          <div className="tuto-viewer__error">
            <UiIcon name="alert" size={36} />
            <p>No se pudo reproducir el video. Revisa tu conexión a internet.</p>
            <button type="button" className="tuto-viewer__retry" onClick={() => { setVideoError(false); setAttempt((n) => n + 1); }}>
              <UiIcon name="refresh" size={16} strokeWidth={2.4} /> Reintentar
            </button>
          </div>
        )}

        {playback?.kind === 'embed' && (
          <iframe
            className="tuto-viewer__frame"
            src={playback.src}
            title={item.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}

        {landscape && (
          <button type="button" className="tuto-viewer__unrotate" onClick={() => setLandscape(false)} aria-label="Volver a vertical">
            <UiIcon name="close" size={20} strokeWidth={2.6} />
          </button>
        )}
      </div>

      <div className="tuto-viewer__info">
        {canRotate && playback && (
          <button type="button" className="tuto-viewer__rotate" onClick={() => setLandscape(true)}>
            <UiIcon name="rotate" size={20} strokeWidth={2.2} />
            Ver en horizontal
          </button>
        )}
        {sectionName && <span className="tuto-viewer__section">{sectionName}</span>}
        <h3 className="tuto-viewer__title">{item.title}</h3>
        {item.description && <p className="tuto-viewer__desc">{item.description}</p>}
        {playback?.kind === 'embed' && playback.watchUrl && (
          <a
            className="tuto-viewer__watch"
            href={playback.watchUrl}
            {...(native ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
          >
            <UiIcon name="externalLink" size={15} strokeWidth={2.4} />
            ¿No carga? Ábrelo en {VIDEO_PROVIDER_LABELS[playback.provider]}
          </a>
        )}
      </div>
    </div>,
    document.body
  );
};

/**
 * Abre un tutorial dentro de la App: video en el reproductor, PDF en el visor de
 * documentos (también en el APK, sin descargarlo). Los enlaces no pasan por aquí.
 */
export const TutorialViewer = ({ item, sectionName, onClose }) => {
  if (!item) return null;
  if (item.content_type === 'PDF') {
    return (
      <FilePreviewModal
        isOpen
        onClose={onClose}
        fileUrl={tutorialFileUrl(item.file_path)}
        fileName={item.file_name || `${item.title}.pdf`}
        contentType="application/pdf"
        title={item.title}
        description={sectionName || item.description}
      />
    );
  }
  if (item.content_type === 'VIDEO') {
    return <TutorialVideoViewer item={item} sectionName={sectionName} onClose={onClose} />;
  }
  return null;
};

export default TutorialViewer;
