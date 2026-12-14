import { useEffect, useMemo, useRef, useState } from 'react';
import { UiModal } from '../../ui/UiModal';
import { UiButton } from '../../ui/UiButton';
import { UiIcon } from '../../ui/UiIcon';
import { UiSwitch } from '../../ui/UiSwitch';
import { WhatsAppPreview } from './WhatsAppPreview';
import {
  PLACEHOLDERS,
  SAMPLE_CUSTOMER,
  includesCredentials,
  unknownPlaceholders,
  renderTemplate
} from '../../../utils/appAccess';
import '../../../styles/components/appAccess.css';

const MAX_BODY = 3000;

/**
 * Crear / editar una plantilla del mensaje de acceso (solo Gerencia).
 * @param {Object|null} template  null = nueva
 * @param {string} suggestedBody  texto sugerido (el predeterminado)
 * @param {string} downloadUrl    enlace para la vista previa
 * @param {(data) => Promise} onSave
 */
export const TemplateEditorModal = ({ open, template, suggestedBody, downloadUrl, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [withPassword, setWithPassword] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setName(template?.name || '');
    setBody(template?.body ?? suggestedBody ?? '');
    setIsActive(template ? template.is_active : true);
    setWithPassword(true);
    setError(null);
  }, [open, template, suggestedBody]);

  const hasCredentials = includesCredentials(body);
  const unknown = useMemo(() => unknownPlaceholders(body), [body]);
  const hasLink = /\[\s*enlace\s+de\s+descarga\s*\]/i.test(body);
  const preview = useMemo(() => renderTemplate(body, {
    ...SAMPLE_CUSTOMER,
    download_url: downloadUrl,
    password: withPassword ? SAMPLE_CUSTOMER.password : null
  }), [body, downloadUrl, withPassword]);

  /** Inserta el marcador donde está el cursor */
  const insert = (label) => {
    const area = textareaRef.current;
    if (!area) {
      setBody((prev) => `${prev}${label}`);
      return;
    }
    const start = area.selectionStart ?? body.length;
    const end = area.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${label}${body.slice(end)}`;
    setBody(next);
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(start + label.length, start + label.length);
    });
  };

  const canSave = name.trim() && body.trim() && hasCredentials && body.length <= MAX_BODY;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), body, is_active: template?.is_default ? true : isActive });
    } catch (err) {
      setError(err.message || 'No se pudo guardar la plantilla');
    } finally {
      setSaving(false);
    }
  };

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={saving}
      size="xl"
      icon="edit"
      title={template ? 'Editar plantilla' : 'Nueva plantilla'}
      subtitle="Escribe el mensaje y usa los marcadores: se reemplazan con los datos de cada cliente al enviar."
      className="aa-modal"
      footer={(
        <>
          <UiButton variant="ghost" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton icon="check" onClick={handleSave} disabled={!canSave} loading={saving}>Guardar plantilla</UiButton>
        </>
      )}
    >
      <div className="aa-send-grid">
        <div className="aa-send-form">
          <div className="aa-field">
            <label className="aa-label" htmlFor="aa-tpl-name">Nombre de la plantilla</label>
            <input
              id="aa-tpl-name"
              className="aa-input"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej.: Bienvenida y acceso a la App"
            />
          </div>

          <div className="aa-field">
            <div className="aa-label">
              Mensaje
              <span className={`aa-counter ${body.length > MAX_BODY ? 'is-over' : ''}`}>{body.length} / {MAX_BODY}</span>
            </div>
            <div className="aa-placeholders" aria-label="Insertar marcador">
              {PLACEHOLDERS.map((p) => (
                <button key={p.key} type="button" className="aa-placeholder" title={p.description} onClick={() => insert(p.label)}>
                  <UiIcon name="plus" size={11} strokeWidth={2.6} /> {p.label}
                </button>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              className="aa-input aa-textarea aa-textarea--tall"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={14}
              spellCheck
            />
            <div className="aa-checks">
              <span className={hasCredentials ? 'is-ok' : 'is-bad'}>
                <UiIcon name={hasCredentials ? 'checkCircle' : 'xCircle'} size={14} />
                {hasCredentials ? 'Incluye las credenciales del cliente' : 'Falta [CREDENCIALES] (o [USUARIO] y [CONTRASEÑA]): es obligatorio'}
              </span>
              <span className={hasLink ? 'is-ok' : 'is-warn'}>
                <UiIcon name={hasLink ? 'checkCircle' : 'alert'} size={14} />
                {hasLink ? 'Incluye el enlace de descarga' : 'Sugerencia: agrega [ENLACE DE DESCARGA]'}
              </span>
              {unknown.length > 0 && (
                <span className="is-warn">
                  <UiIcon name="alert" size={14} />
                  No se reconoce {unknown.join(', ')}: se enviará tal cual.
                </span>
              )}
            </div>
            <div className="aa-editor-tools">
              {suggestedBody && body !== suggestedBody && (
                <button type="button" className="aa-link-btn" onClick={() => setBody(suggestedBody)}>
                  <UiIcon name="refresh" size={13} /> Usar el texto sugerido
                </button>
              )}
              <span className="aa-muted">Tip: en WhatsApp *texto* se ve en <b>negrita</b> y _texto_ en <i>cursiva</i>.</span>
            </div>
          </div>

          {!template?.is_default && (
            <UiSwitch
              checked={isActive}
              onChange={setIsActive}
              label={isActive ? 'Activa: Gerencia y Base pueden elegirla al enviar' : 'Inactiva: no aparece al enviar'}
            />
          )}

          {error && <div className="aa-banner aa-banner--error"><UiIcon name="alert" size={16} /><span>{error}</span></div>}
        </div>

        <div className="aa-send-side">
          <div className="aa-preview-toggle">
            <span className="aa-label">Vista previa (cliente de ejemplo)</span>
            <UiSwitch size="sm" checked={withPassword} onChange={setWithPassword} label={withPassword ? 'Con contraseña' : 'Sin contraseña'} />
          </div>
          <WhatsAppPreview
            message={preview}
            contact={SAMPLE_CUSTOMER.full_name}
            phone="+51 987 654 321"
            note={withPassword
              ? 'Con la contraseña del usuario del cliente.'
              : 'Cuando el cliente ya tiene su contraseña y no se incluye en el mensaje.'}
          />
        </div>
      </div>
    </UiModal>
  );
};

export default TemplateEditorModal;
