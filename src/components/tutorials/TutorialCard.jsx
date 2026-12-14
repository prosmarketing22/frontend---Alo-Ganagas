import { useState } from 'react';
import { UiIcon } from '../ui/UiIcon';
import { isNativePlatform } from '../../utils/nativeFile';
import {
  CONTENT_TYPES, tutorialCoverUrl, formatDuration, isNewTutorial
} from '../../utils/tutorialMedia';
import '../../styles/components/tutorials.css';

/** Portada 16:9 con tipo, duración, "Nuevo" y botón de reproducir */
export const TutorialCover = ({ item, showBadges = true }) => {
  const [failed, setFailed] = useState(false);
  const cover = failed ? null : tutorialCoverUrl(item);
  const type = CONTENT_TYPES[item.content_type] || CONTENT_TYPES.VIDEO;
  const duration = item.content_type === 'VIDEO' ? formatDuration(item.duration_seconds) : '';

  return (
    <span className={`tuto-cover tuto-cover--${String(item.content_type).toLowerCase()}`}>
      {cover ? (
        <img src={cover} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span className="tuto-cover__placeholder" aria-hidden="true">
          <UiIcon name={type.icon === 'play' ? 'video' : type.icon} size={34} strokeWidth={1.8} />
        </span>
      )}
      {item.content_type === 'VIDEO' && (
        <span className="tuto-cover__play" aria-hidden="true"><UiIcon name="play" size={20} /></span>
      )}
      {showBadges && (
        <>
          <span className="tuto-cover__type">
            <UiIcon name={type.icon} size={11} strokeWidth={2.4} />
            {type.label}
          </span>
          {duration && <span className="tuto-cover__duration">{duration}</span>}
          {isNewTutorial(item) && <span className="tuto-cover__new">Nuevo</span>}
        </>
      )}
    </span>
  );
};

/**
 * Tarjeta de un tutorial: portada + título (y descripción en las vistas de lista).
 * Video y PDF se abren dentro de la App (onOpen). Un enlace es un <a> real: en el
 * APK la navegación a otro sitio la entrega Capacitor al navegador del sistema;
 * en web se abre en otra pestaña.
 */
export const TutorialCard = ({ item, onOpen, onLinkOpen, showDescription = false, sectionName, className = '' }) => {
  const type = CONTENT_TYPES[item.content_type] || CONTENT_TYPES.VIDEO;
  const content = (
    <>
      <TutorialCover item={item} />
      <span className="tuto-card__body">
        {sectionName && <span className="tuto-card__section">{sectionName}</span>}
        <strong className="tuto-card__title">{item.title}</strong>
        {showDescription && item.description && <span className="tuto-card__desc">{item.description}</span>}
        <span className="tuto-card__action">
          {type.action}
          <UiIcon name={item.content_type === 'LINK' ? 'externalLink' : 'chevronRight'} size={13} strokeWidth={2.6} />
        </span>
      </span>
    </>
  );

  if (item.content_type === 'LINK') {
    return (
      <a
        className={`tuto-card ${className}`}
        href={item.external_url}
        {...(isNativePlatform() ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
        onClick={() => onLinkOpen?.(item)}
        aria-label={`${item.title} (se abre fuera de la App)`}
      >
        {content}
      </a>
    );
  }

  return (
    <button type="button" className={`tuto-card ${className}`} onClick={() => onOpen?.(item)}>
      {content}
    </button>
  );
};

export default TutorialCard;
