// ============================================================
// PLANTILLAS DE WHATSAPP (solo GERENTE)
// Mensajes para enviar a los clientes el acceso a la App. No es una integración
// con WhatsApp: al enviar se abre WhatsApp con el mensaje escrito (gratis).
// - Enlace de descarga de la App (marcador [ENLACE DE DESCARGA])
// - Plantillas: crear, editar, activar, elegir la predeterminada, eliminar
// Toda plantilla debe incluir las credenciales del cliente.
// ============================================================
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, UiButton, UiIcon, UiSwitch, StatusBadge } from '../../components/ui';
import { ModalConfirmacion } from '../../components/common/ModalConfirmacion';
import { WhatsAppLogo } from '../../components/portal/WhatsAppLogo';
import { TemplateEditorModal } from '../../components/customers/app-access/TemplateEditorModal';
import { WhatsAppPreview } from '../../components/customers/app-access/WhatsAppPreview';
import { appAccessService } from '../../services/appAccessService';
import { SAMPLE_CUSTOMER, renderTemplate, formatDateTime } from '../../utils/appAccess';
import '../../styles/components/appAccess.css';

const STEPS = [
  { icon: 'users', text: <>En <b>Clientes</b>, toca el botón verde de WhatsApp del cliente (o <b>Enviar Acceso a la App</b>).</> },
  { icon: 'key', text: <>Elige la plantilla: el sistema arma el mensaje con el <b>usuario y la contraseña</b> que tiene el cliente.</> },
  { icon: 'send', text: <>Se abre WhatsApp con el mensaje listo: solo presiona <b>Enviar</b>.</> },
  { icon: 'checkCircle', text: <>Confirma lo que muestra WhatsApp (✓ o ✓✓). Cuando el cliente ingresa, queda <b>Cuenta activada</b>.</> }
];

export const AppAccessSettingsPage = () => {
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [message, setMessage] = useState(null);
  const [editor, setEditor] = useState({ open: false, template: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [previewId, setPreviewId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await appAccessService.getSettings();
      setSettings(res.data);
      setDownloadUrl(res.data.download_url || '');
      setLoadError(null);
    } catch (err) {
      setLoadError(err.message || 'No se pudo cargar la configuración');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const notify = (type, text) => setMessage({ type, text });

  const saveUrl = async (value = downloadUrl) => {
    setSavingUrl(true);
    try {
      const res = await appAccessService.updateSettings({ download_url: value.trim() });
      setSettings((prev) => ({ ...prev, ...res.data }));
      setDownloadUrl(res.data.download_url);
      notify('success', res.message || 'Enlace guardado.');
    } catch (err) {
      notify('error', err.message || 'No se pudo guardar el enlace');
    } finally {
      setSavingUrl(false);
    }
  };

  const saveTemplate = async (data) => {
    const res = editor.template
      ? await appAccessService.updateTemplate(editor.template.id, data)
      : await appAccessService.createTemplate(data);
    setEditor({ open: false, template: null });
    notify('success', res.message || 'Plantilla guardada.');
    await load();
  };

  const runOnTemplate = async (template, action, successText) => {
    setBusyId(template.id);
    try {
      const res = await action();
      notify('success', successText || res.message);
      await load();
    } catch (err) {
      notify('error', err.message || 'No se pudo completar la acción');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await appAccessService.deleteTemplate(toDelete.id);
      notify('success', `Se eliminó la plantilla «${toDelete.name}».`);
      setToDelete(null);
      await load();
    } catch (err) {
      notify('error', err.message || 'No se pudo eliminar la plantilla');
    } finally {
      setDeleting(false);
    }
  };

  const header = (
    <PageHeader
      icon={<WhatsAppLogo className="aa-page-wa-icon" />}
      title="Plantillas de WhatsApp"
      subtitle="Mensajes para enviar a los clientes el acceso a la App con su usuario y contraseña. Se abre WhatsApp con el mensaje escrito: no es una integración y no tiene costo."
      actions={settings && (
        <UiButton icon="plus" onClick={() => setEditor({ open: true, template: null })}>Nueva plantilla</UiButton>
      )}
    />
  );

  if (!settings) {
    return (
      <div className="aa-settings">
        {header}
        <div className="aa-state">
          {loadError ? (<><p>{loadError}</p><UiButton icon="refresh" onClick={load}>Reintentar</UiButton></>) : 'Cargando plantillas…'}
        </div>
      </div>
    );
  }

  const urlDirty = downloadUrl.trim() !== (settings.download_url || '');

  return (
    <div className="aa-settings">
      {header}

      {message && (
        <div className={`aa-banner aa-banner--${message.type}`} role="status">
          <UiIcon name={message.type === 'success' ? 'checkCircle' : 'alert'} size={16} />
          <span>{message.text}</span>
          <button type="button" className="aa-banner__close" onClick={() => setMessage(null)} aria-label="Cerrar aviso">
            <UiIcon name="close" size={14} />
          </button>
        </div>
      )}

      <section className="aa-card aa-howto">
        <h2 className="aa-card__title"><UiIcon name="info" size={18} /> Cómo funciona</h2>
        <ol className="aa-howto__steps">
          {STEPS.map((step, index) => (
            <li key={index}>
              <span className="aa-howto__icon"><UiIcon name={step.icon} size={18} /></span>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
        <p className="aa-muted aa-howto__foot">
          El seguimiento de cada envío está en <Link to="/customers">Clientes → Accesos a la App</Link>. Base / Recepción puede enviar y reenviar; las plantillas solo las administra Gerencia.
        </p>
      </section>

      <section className="aa-card">
        <h2 className="aa-card__title"><UiIcon name="link" size={18} /> Enlace de descarga de la App</h2>
        <p className="aa-muted">Reemplaza al marcador <code className="aa-code">[ENLACE DE DESCARGA]</code> en todos los mensajes.</p>
        <div className="aa-url-row">
          <input
            className="aa-input"
            type="url"
            value={downloadUrl}
            onChange={(e) => setDownloadUrl(e.target.value)}
            placeholder="https://play.google.com/store/apps/details?id=…"
          />
          <UiButton onClick={() => saveUrl()} disabled={!urlDirty || !downloadUrl.trim()} loading={savingUrl}>Guardar</UiButton>
          <a className="ui-btn ui-btn--outline ui-btn--md" href={settings.download_url} target="_blank" rel="noopener noreferrer">
            <UiIcon name="externalLink" size={15} /> Probar
          </a>
        </div>
        {settings.download_url !== settings.default_download_url && (
          <button type="button" className="aa-link-btn" onClick={() => saveUrl(settings.default_download_url)} disabled={savingUrl}>
            <UiIcon name="refresh" size={13} /> Volver al enlace de Google Play
          </button>
        )}
      </section>

      <section className="aa-card">
        <h2 className="aa-card__title">
          <UiIcon name="fileText" size={18} /> Plantillas
          <span className="aa-muted aa-card__count">{settings.templates.length}</span>
        </h2>
        <div className="aa-templates">
          {settings.templates.map((template) => {
            const busy = busyId === template.id;
            const showPreview = previewId === template.id;
            return (
              <article key={template.id} className={`aa-template ${template.is_active ? '' : 'is-inactive'} ${template.is_default ? 'is-default' : ''}`}>
                <header className="aa-template__head">
                  <div>
                    <h3>
                      {template.name}
                      {template.is_default && <StatusBadge tone="green" icon="star" size="sm">Predeterminada</StatusBadge>}
                      {!template.is_active && <StatusBadge tone="gray" size="sm">Inactiva</StatusBadge>}
                    </h3>
                    <span className="aa-muted">
                      {template.sends_count} envío{template.sends_count === 1 ? '' : 's'}
                      {template.modified_by_name && ` · Editada por ${template.modified_by_name}`}
                      {(template.date_time_modification || template.date_time_registration) && ` · ${formatDateTime(template.date_time_modification || template.date_time_registration)}`}
                    </span>
                  </div>
                  <div className="aa-template__tools">
                    {!template.is_default && (
                      <UiSwitch
                        size="sm"
                        checked={template.is_active}
                        disabled={busy}
                        onChange={(value) => runOnTemplate(template, () => appAccessService.updateTemplate(template.id, { is_active: value }), value ? 'Plantilla activada.' : 'Plantilla desactivada.')}
                        label={template.is_active ? 'Activa' : 'Inactiva'}
                        ariaLabel={`Activar la plantilla ${template.name}`}
                      />
                    )}
                    {!template.is_default && (
                      <UiButton size="sm" variant="outline" icon="star" disabled={busy}
                        onClick={() => runOnTemplate(template, () => appAccessService.setDefaultTemplate(template.id))}>
                        Hacer predeterminada
                      </UiButton>
                    )}
                    <button type="button" className="aa-icon-btn" title={showPreview ? 'Ocultar vista previa' : 'Ver vista previa'} onClick={() => setPreviewId(showPreview ? null : template.id)}>
                      <UiIcon name="eye" size={15} />
                    </button>
                    <button type="button" className="aa-icon-btn" title="Editar" onClick={() => setEditor({ open: true, template })}>
                      <UiIcon name="edit" size={15} />
                    </button>
                    {!template.is_default && (
                      <button type="button" className="aa-icon-btn aa-icon-btn--danger" title="Eliminar" onClick={() => setToDelete(template)}>
                        <UiIcon name="trash" size={15} />
                      </button>
                    )}
                  </div>
                </header>
                {showPreview ? (
                  <WhatsAppPreview
                    className="aa-template__preview"
                    message={renderTemplate(template.body, { ...SAMPLE_CUSTOMER, download_url: settings.download_url })}
                    contact={SAMPLE_CUSTOMER.full_name}
                    phone="+51 987 654 321"
                  />
                ) : (
                  <p className="aa-template__snippet">{template.body}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <TemplateEditorModal
        open={editor.open}
        template={editor.template}
        suggestedBody={settings.suggested_body}
        downloadUrl={settings.download_url}
        onClose={() => setEditor({ open: false, template: null })}
        onSave={saveTemplate}
      />

      <ModalConfirmacion
        isOpen={Boolean(toDelete)}
        onClose={() => !deleting && setToDelete(null)}
        onConfirm={confirmDelete}
        type="danger"
        title="Eliminar plantilla"
        confirmText="Eliminar"
        loading={deleting}
      >
        <p>¿Eliminar la plantilla <b>{toDelete?.name}</b>? Los envíos ya hechos conservan su historial.</p>
      </ModalConfirmacion>
    </div>
  );
};

export default AppAccessSettingsPage;
