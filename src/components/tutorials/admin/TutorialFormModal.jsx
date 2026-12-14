import { useEffect, useMemo, useRef, useState } from 'react';
import { UiModal, UiButton, UiSwitch, UiSegmented, UiIcon } from '../../ui';
import { FilePreviewModal } from '../../common/FilePreviewModal';
import { TutorialCard } from '../TutorialCard';
import { tutorialService } from '../../../services/tutorialService';
import { prepareVoucherFile } from '../../../utils/imageCompression';
import {
  TUTORIAL_LIMITS, TUTORIAL_TEXT_LIMITS, VIDEO_ACCEPT, PDF_ACCEPT, IMAGE_ACCEPT,
  VIDEO_PROVIDER_LABELS, parseVideoUrl, tutorialFileUrl, formatFileSize, formatDuration,
  readVideoDuration, captureVideoFrame
} from '../../../utils/tutorialMedia';
import '../../../styles/components/tutorialsAdmin.css';

const MB = 1024 * 1024;

const TYPE_OPTIONS = [
  { value: 'VIDEO', label: 'Video', icon: 'video' },
  { value: 'PDF', label: 'PDF', icon: 'fileText' },
  { value: 'LINK', label: 'Enlace', icon: 'link' }
];

const SOURCE_OPTIONS = [
  { value: 'FILE', label: 'Subir archivo', icon: 'upload' },
  { value: 'URL', label: 'Enlace de YouTube / Vimeo / Drive', icon: 'link' }
];

const initialForm = (item, sectionId) => (item
  ? {
    section_id: String(item.section_id),
    title: item.title || '',
    description: item.description || '',
    content_type: item.content_type,
    video_source: item.content_type === 'VIDEO' && !item.file_path ? 'URL' : 'FILE',
    external_url: item.external_url || '',
    is_active: item.is_active
  }
  : {
    section_id: sectionId ? String(sectionId) : '',
    title: '',
    description: '',
    content_type: 'VIDEO',
    video_source: 'FILE',
    external_url: '',
    is_active: true
  });

const isVideoFile = (file) => /^video\//.test(file?.type || '') || /\.(mp4|m4v|webm|mov)$/i.test(file?.name || '');
const isPdfFile = (file) => file?.type === 'application/pdf' || /\.pdf$/i.test(file?.name || '');
const isImageFile = (file) => /^image\/(jpe?g|png|webp|gif)$/.test(file?.type || '');
const isHttpUrl = (value) => {
  try {
    return ['http:', 'https:'].includes(new URL(value.trim()).protocol);
  } catch {
    return false;
  }
};

/**
 * Crear o editar un tutorial: sección, título, descripción, contenido (video subido o
 * enlazado, PDF o enlace), portada y si se publica. Sube los archivos con barra de avance.
 */
export const TutorialFormModal = ({ open, item, sections, defaultSectionId, onClose, onSaved }) => {
  const [form, setForm] = useState(() => initialForm(item, defaultSectionId));
  const [media, setMedia] = useState(null); // { file, duration, previewUrl }
  const [cover, setCover] = useState(null); // { file, previewUrl, auto }
  const [removeCover, setRemoveCover] = useState(false);
  const [preparing, setPreparing] = useState(null);
  const [progress, setProgress] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [pdfPreview, setPdfPreview] = useState(false);
  const mediaInputRef = useRef(null);
  const coverInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setForm(initialForm(item, defaultSectionId));
    setMedia(null);
    setCover(null);
    setRemoveCover(false);
    setPreparing(null);
    setProgress(null);
    setErrors([]);
  }, [open, item, defaultSectionId]);

  // Libera las vistas previas locales al cambiarlas o cerrar
  useEffect(() => () => media?.previewUrl && URL.revokeObjectURL(media.previewUrl), [media]);
  useEffect(() => () => cover?.previewUrl && URL.revokeObjectURL(cover.previewUrl), [cover]);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const isVideo = form.content_type === 'VIDEO';
  const usesFile = form.content_type === 'PDF' || (isVideo && form.video_source === 'FILE');
  const usesUrl = form.content_type === 'LINK' || (isVideo && form.video_source === 'URL');
  const existingVideo = item?.content_type === 'VIDEO' && item.file_path && /^video\//.test(item.file_mime || '') ? item : null;
  const existingPdf = item?.content_type === 'PDF' && item.file_path ? item : null;
  const existingFile = form.content_type === 'PDF' ? existingPdf : (isVideo ? existingVideo : null);
  const parsedVideoUrl = isVideo && form.video_source === 'URL' ? parseVideoUrl(form.external_url) : null;
  const existingCoverUrl = !removeCover && item?.cover_path ? tutorialFileUrl(item.cover_path) : null;
  const coverUrl = cover?.previewUrl || existingCoverUrl;
  const youtubeThumb = !coverUrl && parsedVideoUrl?.provider === 'YOUTUBE';

  const changeType = (value) => {
    if (value === form.content_type) return;
    setMedia(null);
    setErrors([]);
    update('content_type', value);
  };

  const makeCoverFromVideo = async (file) => {
    setPreparing('Tomando una imagen del video para la portada…');
    const frame = await captureVideoFrame(file);
    setPreparing(null);
    if (frame) {
      setCover({ file: frame, previewUrl: URL.createObjectURL(frame), auto: true });
      setRemoveCover(false);
    }
    return frame;
  };

  const pickMedia = async (file) => {
    if (!file) return;
    setErrors([]);
    if (form.content_type === 'PDF') {
      if (!isPdfFile(file)) return setErrors(['Elige un documento PDF.']);
      if (file.size > TUTORIAL_LIMITS.pdf) return setErrors([`El PDF pesa ${formatFileSize(file.size)}. El máximo es ${TUTORIAL_LIMITS.pdf / MB} MB.`]);
      setMedia({ file, duration: null, previewUrl: null });
      return undefined;
    }
    if (!isVideoFile(file)) return setErrors(['Elige un video MP4, WEBM o MOV.']);
    if (file.size > TUTORIAL_LIMITS.video) {
      return setErrors([`El video pesa ${formatFileSize(file.size)}. El máximo es ${TUTORIAL_LIMITS.video / MB} MB: comprímelo o súbelo a YouTube y pega el enlace.`]);
    }
    setPreparing('Leyendo el video…');
    const duration = await readVideoDuration(file);
    setPreparing(null);
    setMedia({ file, duration, previewUrl: URL.createObjectURL(file) });
    // Sin portada todavía: se propone un cuadro del video (se puede cambiar)
    if (!cover && !existingCoverUrl) await makeCoverFromVideo(file);
    return undefined;
  };

  const pickCover = async (file) => {
    if (!file) return;
    if (!isImageFile(file)) {
      setErrors(['La portada debe ser una imagen JPG, PNG, WEBP o GIF.']);
      return;
    }
    setErrors([]);
    setPreparing('Preparando la portada…');
    const prepared = await prepareVoucherFile(file, { maxDimension: 1600, quality: 0.86 });
    setPreparing(null);
    if (prepared.size > TUTORIAL_LIMITS.cover) {
      setErrors([`La portada pesa ${formatFileSize(prepared.size)}. El máximo es ${TUTORIAL_LIMITS.cover / MB} MB.`]);
      return;
    }
    setCover({ file: prepared, previewUrl: URL.createObjectURL(prepared), auto: false });
    setRemoveCover(false);
  };

  const clearCover = () => {
    setCover(null);
    if (item?.cover_path) setRemoveCover(true);
  };

  const validate = () => {
    const list = [];
    if (!form.section_id) list.push('Elige la sección.');
    if (!form.title.trim()) list.push('Escribe el título del tutorial.');
    if (isVideo && form.video_source === 'FILE' && !media?.file && !existingVideo) list.push('Sube el archivo de video.');
    if (isVideo && form.video_source === 'URL' && !parsedVideoUrl) {
      list.push('Pega un enlace de YouTube, Vimeo o Google Drive (o sube el archivo de video).');
    }
    if (form.content_type === 'PDF' && !media?.file && !existingPdf) list.push('Sube el documento PDF.');
    if (form.content_type === 'LINK' && !isHttpUrl(form.external_url)) list.push('Escribe un enlace válido que empiece con https://');
    return list;
  };

  const submit = async () => {
    const list = validate();
    setErrors(list);
    if (list.length) return;

    const data = new FormData();
    data.append('section_id', form.section_id);
    data.append('title', form.title.trim());
    data.append('description', form.description.trim());
    data.append('content_type', form.content_type);
    data.append('is_active', String(form.is_active));
    if (isVideo) data.append('video_source', form.video_source);
    if (usesUrl) data.append('external_url', form.external_url.trim());
    if (usesFile && media?.file) {
      data.append('media', media.file, media.file.name);
      if (media.duration) data.append('duration_seconds', String(media.duration));
    }
    if (cover?.file) data.append('cover', cover.file, cover.file.name || 'portada.jpg');
    else if (removeCover) data.append('remove_cover', 'true');

    setSaving(true);
    setProgress(media?.file || cover?.file ? 0 : null);
    try {
      const response = item
        ? await tutorialService.updateItem(item.id, data, setProgress)
        : await tutorialService.createItem(data, setProgress);
      onSaved(response.data, item ? 'Tutorial guardado. Los clientes ya ven los cambios.' : `"${response.data.title}" publicado.`);
    } catch (err) {
      setErrors(err.data?.errors?.length ? err.data.errors : [err.message || 'No se pudo guardar el tutorial']);
      setProgress(null);
    } finally {
      setSaving(false);
    }
  };

  // Tarjeta de muestra: así la verá el cliente en su App
  const previewItem = useMemo(() => ({
    id: 0,
    title: form.title.trim() || 'Título del tutorial',
    description: form.description,
    content_type: form.content_type,
    cover_path: coverUrl,
    file_path: usesFile ? 'local' : null,
    external_url: form.external_url,
    duration_seconds: media?.duration ?? (existingVideo && !media ? existingVideo.duration_seconds : null),
    published_at: item?.published_at || new Date().toISOString()
  }), [form, coverUrl, usesFile, media, existingVideo, item]);

  const uploading = saving && progress !== null;

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={saving}
      size="lg"
      icon="video"
      title={item ? 'Editar tutorial' : 'Nuevo tutorial'}
      subtitle="Lo que publiques aquí lo ven los clientes en su App al instante."
      footer={(
        <>
          {uploading && (
            <div className="tut-adm-progress" role="status" aria-live="polite">
              <div className="tut-adm-progress__bar"><span style={{ width: `${progress}%` }} /></div>
              <span>{progress < 100 ? `Subiendo… ${progress}%` : 'Guardando en el servidor…'}</span>
            </div>
          )}
          <UiButton variant="ghost" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton icon="check" onClick={submit} loading={saving} disabled={Boolean(preparing)}>
            {item ? 'Guardar cambios' : 'Publicar tutorial'}
          </UiButton>
        </>
      )}
    >
      <div className="tut-adm-editor">
        <div className="tut-adm-form">
          <label className="tut-adm-field">
            <span className="tut-adm-field__label">Sección <b>*</b></span>
            <select className="tut-adm-input" value={form.section_id} onChange={(e) => update('section_id', e.target.value)}>
              <option value="">Elige una sección…</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{s.is_active ? '' : ' (oculta)'}</option>
              ))}
            </select>
          </label>

          <label className="tut-adm-field">
            <span className="tut-adm-field__label">Título <b>*</b></span>
            <input
              className="tut-adm-input"
              value={form.title}
              maxLength={TUTORIAL_TEXT_LIMITS.title}
              onChange={(e) => update('title', e.target.value)}
              placeholder="Ej.: Cómo hacer tu pedido desde la App"
            />
            <span className="tut-adm-field__hint">{form.title.length}/{TUTORIAL_TEXT_LIMITS.title}</span>
          </label>

          <label className="tut-adm-field">
            <span className="tut-adm-field__label">Descripción (opcional)</span>
            <textarea
              className="tut-adm-input tut-adm-textarea"
              rows={3}
              value={form.description}
              maxLength={TUTORIAL_TEXT_LIMITS.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Explica en pocas palabras qué aprenderá el cliente o qué beneficio obtiene."
            />
            <span className="tut-adm-field__hint">{form.description.length}/{TUTORIAL_TEXT_LIMITS.description}</span>
          </label>

          <div className="tut-adm-field">
            <span className="tut-adm-field__label">Tipo de contenido</span>
            <UiSegmented block value={form.content_type} onChange={changeType} options={TYPE_OPTIONS} ariaLabel="Tipo de contenido" />
          </div>

          {isVideo && (
            <div className="tut-adm-field">
              <span className="tut-adm-field__label">¿De dónde sale el video?</span>
              <UiSegmented
                block
                size="sm"
                value={form.video_source}
                onChange={(value) => { setErrors([]); update('video_source', value); }}
                options={SOURCE_OPTIONS}
                ariaLabel="Origen del video"
              />
            </div>
          )}

          {usesFile && (
            <div className="tut-adm-field">
              <span className="tut-adm-field__label">{isVideo ? 'Archivo de video' : 'Documento PDF'} <b>*</b></span>
              <input
                ref={mediaInputRef}
                type="file"
                hidden
                accept={isVideo ? VIDEO_ACCEPT : PDF_ACCEPT}
                onChange={(e) => { pickMedia(e.target.files?.[0]); e.target.value = ''; }}
              />
              {media?.file || existingFile ? (
                <div className="tut-adm-file">
                  <span className="tut-adm-file__icon"><UiIcon name={isVideo ? 'video' : 'fileText'} size={20} /></span>
                  <span className="tut-adm-file__text">
                    <strong>{media?.file ? media.file.name : (existingFile.file_name || 'Archivo actual')}</strong>
                    <span>
                      {media?.file ? 'Nuevo · ' : 'Actual · '}
                      {formatFileSize(media?.file ? media.file.size : existingFile.file_size)}
                      {isVideo && formatDuration(media?.file ? media.duration : existingFile.duration_seconds)
                        ? ` · ${formatDuration(media?.file ? media.duration : existingFile.duration_seconds)}`
                        : ''}
                    </span>
                  </span>
                  {!isVideo && !media?.file && existingPdf && (
                    <UiButton size="sm" variant="ghost" icon="eye" onClick={() => setPdfPreview(true)}>Ver</UiButton>
                  )}
                  <UiButton size="sm" variant="outline" icon="upload" onClick={() => mediaInputRef.current?.click()} disabled={saving}>
                    Cambiar
                  </UiButton>
                </div>
              ) : (
                <button type="button" className="tut-adm-drop" onClick={() => mediaInputRef.current?.click()}>
                  <UiIcon name="upload" size={26} />
                  <strong>{isVideo ? 'Elegir video' : 'Elegir PDF'}</strong>
                  <span>
                    {isVideo
                      ? `MP4 recomendado (también WEBM o MOV) · máx. ${TUTORIAL_LIMITS.video / MB} MB`
                      : `Documento PDF · máx. ${TUTORIAL_LIMITS.pdf / MB} MB`}
                  </span>
                </button>
              )}
              {isVideo && (media?.previewUrl || existingVideo) && (
                <video
                  className="tut-adm-video"
                  src={media?.previewUrl || tutorialFileUrl(existingVideo.file_path)}
                  controls
                  preload="metadata"
                  playsInline
                />
              )}
              {isVideo && /\.mov$/i.test(media?.file?.name || '') && (
                <span className="tut-adm-field__hint tut-adm-field__hint--warn">
                  Los videos .MOV (iPhone) pueden no reproducirse en algunos celulares Android. Si puedes, súbelo en MP4.
                </span>
              )}
            </div>
          )}

          {usesUrl && (
            <label className="tut-adm-field">
              <span className="tut-adm-field__label">{isVideo ? 'Enlace del video' : 'Enlace'} <b>*</b></span>
              <input
                className="tut-adm-input"
                type="url"
                inputMode="url"
                value={form.external_url}
                maxLength={1000}
                onChange={(e) => update('external_url', e.target.value)}
                placeholder={isVideo ? 'https://www.youtube.com/watch?v=…' : 'https://…'}
              />
              {isVideo && form.external_url.trim() && (
                parsedVideoUrl
                  ? <span className="tut-adm-field__hint tut-adm-field__hint--ok"><UiIcon name="check" size={13} strokeWidth={3} /> Video de {VIDEO_PROVIDER_LABELS[parsedVideoUrl.provider]}: se verá dentro de la App.</span>
                  : <span className="tut-adm-field__hint tut-adm-field__hint--warn">Ese enlace no se puede reproducir dentro de la App. Usa YouTube, Vimeo o Google Drive (compartido como “Cualquier persona con el enlace”).</span>
              )}
              {!isVideo && (
                <span className="tut-adm-field__hint">Se abre fuera de la App (navegador o la app correspondiente). Ideal para promociones en Facebook, formularios o páginas web.</span>
              )}
            </label>
          )}
        </div>

        <aside className="tut-adm-side">
          <div className="tut-adm-field">
            <span className="tut-adm-field__label">Portada</span>
            <input
              ref={coverInputRef}
              type="file"
              hidden
              accept={IMAGE_ACCEPT}
              onChange={(e) => { pickCover(e.target.files?.[0]); e.target.value = ''; }}
            />
            <div className="tut-adm-cover-actions">
              <UiButton size="sm" variant="outline" icon="image" onClick={() => coverInputRef.current?.click()} disabled={saving}>
                {coverUrl ? 'Cambiar imagen' : 'Subir imagen'}
              </UiButton>
              {isVideo && media?.file && (
                <UiButton size="sm" variant="ghost" icon="camera" onClick={() => makeCoverFromVideo(media.file)} disabled={saving}>
                  Tomar del video
                </UiButton>
              )}
              {coverUrl && (
                <UiButton size="sm" variant="ghost" icon="trash" onClick={clearCover} disabled={saving}>Quitar</UiButton>
              )}
            </div>
            <span className="tut-adm-field__hint">
              {cover?.auto
                ? 'Imagen tomada del video. Puedes subir otra.'
                : youtubeThumb
                  ? 'Sin imagen: se usará la miniatura de YouTube.'
                  : 'Imagen horizontal (16:9), por ejemplo 1280 × 720. JPG o PNG.'}
            </span>
          </div>

          <div className="tut-adm-field">
            <span className="tut-adm-field__label">Así lo verá el cliente</span>
            <div className="tut-adm-card-preview" aria-hidden="true">
              <TutorialCard key={previewItem.cover_path || previewItem.external_url || 'none'} item={previewItem} />
            </div>
          </div>

          <div className="tut-adm-field">
            <UiSwitch
              checked={form.is_active}
              onChange={(value) => update('is_active', value)}
              label={form.is_active ? 'Publicado (visible en la App)' : 'Borrador (oculto en la App)'}
            />
          </div>
        </aside>
      </div>

      {preparing && <p className="tut-adm-note" role="status"><span className="tut-adm-spinner" aria-hidden="true" /> {preparing}</p>}
      {errors.length > 0 && (
        <div className="tut-adm-alert" role="alert">
          {errors.length === 1 ? errors[0] : <ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}

      {pdfPreview && existingPdf && (
        <FilePreviewModal
          isOpen
          onClose={() => setPdfPreview(false)}
          fileUrl={tutorialFileUrl(existingPdf.file_path)}
          fileName={existingPdf.file_name || 'documento.pdf'}
          contentType="application/pdf"
          title={existingPdf.title}
        />
      )}
    </UiModal>
  );
};

export default TutorialFormModal;
