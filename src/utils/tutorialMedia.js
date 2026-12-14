// ============================================================
// VIDEOTUTORIALES Y BENEFICIOS - reglas compartidas del frontend
// Copia de backend utils/tutorialMedia.js (límites y enlaces de video)
// más lo que necesita la pantalla: URL de archivos, reproductor
// integrado, miniaturas, duración e insignia "Nuevo".
// ============================================================
import { BASE_URL } from '../config/api.config';

export const CONTENT_TYPES = {
  VIDEO: { label: 'Video', action: 'Ver video', icon: 'play' },
  PDF: { label: 'PDF', action: 'Abrir PDF', icon: 'fileText' },
  LINK: { label: 'Enlace', action: 'Abrir enlace', icon: 'link' }
};

const MB = 1024 * 1024;
export const TUTORIAL_LIMITS = {
  video: 300 * MB,
  pdf: 30 * MB,
  cover: 8 * MB
};

export const TUTORIAL_TEXT_LIMITS = {
  sectionName: 80,
  sectionDescription: 300,
  title: 120,
  description: 1000
};

export const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.m4v,.webm,.mov';
export const PDF_ACCEPT = 'application/pdf,.pdf';
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

// Cuántos contenidos se muestran por sección antes de "Ver todos"
export const SECTION_PREVIEW_LIMIT = 4;

// Días que un contenido lleva la insignia "Nuevo"
const NEW_BADGE_DAYS = 15;

/** URL pública de un archivo guardado (clave "tutorials/…", servida en /uploads/…) */
export const tutorialFileUrl = (key) => {
  if (!key) return null;
  // URL completa o vista previa local de un archivo recién elegido
  if (/^(https?:\/\/|blob:|data:)/i.test(key)) return key;
  return `${BASE_URL}/uploads/${String(key).replace(/^\/+/, '').replace(/^uploads\//, '')}`;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;

/**
 * Reconoce un enlace de video que se puede ver dentro de la App.
 * @returns {{ provider: 'YOUTUBE'|'VIMEO'|'DRIVE'|'DIRECT', id?: string } | null}
 */
export const parseVideoUrl = (value) => {
  let url;
  try {
    url = new URL(String(value || '').trim());
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' && YOUTUBE_ID.test(parts[0] || '')) return { provider: 'YOUTUBE', id: parts[0] };
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
    const v = url.searchParams.get('v');
    if (v && YOUTUBE_ID.test(v)) return { provider: 'YOUTUBE', id: v };
    if (['shorts', 'embed', 'live', 'v'].includes(parts[0]) && YOUTUBE_ID.test(parts[1] || '')) {
      return { provider: 'YOUTUBE', id: parts[1] };
    }
    return null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parts.find((p) => /^\d{5,}$/.test(p));
    return id ? { provider: 'VIMEO', id } : null;
  }
  if (host === 'drive.google.com') {
    const index = parts.indexOf('d');
    const id = index >= 0 ? parts[index + 1] : url.searchParams.get('id');
    return id && /^[A-Za-z0-9_-]{10,}$/.test(id) ? { provider: 'DRIVE', id } : null;
  }
  if (/\.(mp4|m4v|webm)$/i.test(url.pathname)) return { provider: 'DIRECT' };
  return null;
};

export const VIDEO_PROVIDER_LABELS = {
  YOUTUBE: 'YouTube',
  VIMEO: 'Vimeo',
  DRIVE: 'Google Drive',
  DIRECT: 'Archivo de video'
};

/**
 * Cómo se reproduce un contenido de video:
 * - { kind: 'file', src }   reproductor de video propio (<video>)
 * - { kind: 'embed', src, provider, watchUrl }  reproductor integrado del proveedor (iframe)
 */
export const resolveVideoPlayback = (item) => {
  if (!item || item.content_type !== 'VIDEO') return null;
  if (item.file_path) return { kind: 'file', src: tutorialFileUrl(item.file_path) };
  const parsed = parseVideoUrl(item.external_url);
  if (!parsed) return null;
  if (parsed.provider === 'DIRECT') return { kind: 'file', src: item.external_url };
  const embeds = {
    YOUTUBE: `https://www.youtube-nocookie.com/embed/${parsed.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`,
    VIMEO: `https://player.vimeo.com/video/${parsed.id}?autoplay=1&title=0&byline=0`,
    DRIVE: `https://drive.google.com/file/d/${parsed.id}/preview`
  };
  return { kind: 'embed', src: embeds[parsed.provider], provider: parsed.provider, watchUrl: item.external_url };
};

/** Portada a mostrar: la subida por Gerencia o, si es de YouTube, su miniatura */
export const tutorialCoverUrl = (item) => {
  if (item?.cover_path) return tutorialFileUrl(item.cover_path);
  if (item?.content_type === 'VIDEO' && !item.file_path) {
    const parsed = parseVideoUrl(item.external_url);
    if (parsed?.provider === 'YOUTUBE') return `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg`;
  }
  return null;
};

/** 95 → "1:35" · 3725 → "1:02:05" */
export const formatDuration = (seconds) => {
  const total = Math.round(Number(seconds));
  if (!Number.isFinite(total) || total <= 0) return '';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

export const formatFileSize = (bytes) => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < MB) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / MB).toFixed(n < 10 * MB ? 1 : 0)} MB`;
};

export const isNewTutorial = (item, now = Date.now()) => {
  const published = new Date(item?.published_at).getTime();
  return Number.isFinite(published) && now - published < NEW_BADGE_DAYS * 24 * 60 * 60 * 1000;
};

/** Duración de un archivo de video elegido en el formulario (segundos o null) */
export const readVideoDuration = (file) => new Promise((resolve) => {
  if (!file) return resolve(null);
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  const done = (value) => {
    URL.revokeObjectURL(url);
    resolve(value);
  };
  video.preload = 'metadata';
  video.muted = true;
  video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? Math.round(video.duration) : null);
  video.onerror = () => done(null);
  video.src = url;
});

/**
 * Toma un cuadro del video elegido para usarlo como portada (JPG 1280 px máx.).
 * @returns {Promise<File|null>}
 */
export const captureVideoFrame = (file, atSeconds = 1.5) => new Promise((resolve) => {
  if (!file) return resolve(null);
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  let settled = false;
  const done = (value) => {
    if (settled) return;
    settled = true;
    URL.revokeObjectURL(url);
    resolve(value);
  };
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.onloadedmetadata = () => {
    const target = Number.isFinite(video.duration) ? Math.min(atSeconds, video.duration / 2) : atSeconds;
    video.currentTime = target;
  };
  video.onseeked = () => {
    try {
      const scale = Math.min(1, 1280 / (video.videoWidth || 1280));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round((video.videoWidth || 1280) * scale);
      canvas.height = Math.round((video.videoHeight || 720) * scale);
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        done(blob ? new File([blob], 'portada.jpg', { type: 'image/jpeg' }) : null);
      }, 'image/jpeg', 0.86);
    } catch {
      done(null);
    }
  };
  video.onerror = () => done(null);
  setTimeout(() => done(null), 15000);
  video.src = url;
});
