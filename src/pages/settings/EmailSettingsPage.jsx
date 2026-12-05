// ============================================================
// EMAIL SETTINGS PAGE - Correo de envío con Gmail (solo GERENTE)
// El GERENTE conecta la cuenta de Gmail de la empresa con una contraseña de
// aplicación de Google. Desde esa cuenta salen los correos de "¿Olvidaste tu
// contraseña?".
// - La contraseña de aplicación se guarda cifrada y nunca vuelve al navegador.
// - Al guardar se verifica la conexión; "Enviar prueba" manda un correo real.
// - "Ver diseño del correo" muestra el correo con la marca Aló Ganagas.
// ============================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { emailSettingsService } from '../../services/emailSettingsService';
import { useAuth } from '../../features/auth/useAuth';
import { PasswordInput } from '../../components/common/PasswordInput';
import { UiButton } from '../../components/ui/UiButton';
import { UiModal } from '../../components/ui/UiModal';
import '../../styles/components/catalogs.css';
import './EmailSettingsPage.css';

const GMAIL_STEPS = [
  <>En tu cuenta de Google entra a <strong>Seguridad</strong> y activa la <strong>Verificación en 2 pasos</strong>.</>,
  <>Abre <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">Contraseñas de aplicaciones</a>, escribe “Aló Ganagas” y presiona <strong>Crear</strong>.</>,
  <>Copia la contraseña de <strong>16 letras</strong> que te muestra Google y pégala aquí (con o sin espacios).</>
];

const PREVIEW_TABS = [
  { key: 'reset', label: 'Recuperar contraseña' },
  { key: 'changed', label: 'Contraseña actualizada' },
  { key: 'test', label: 'Correo de prueba' }
];

const SOURCE_LABELS = {
  TEST: 'correo de prueba',
  VERIFY: 'verificación de conexión',
  RECOVERY: 'correo de recuperación',
  CHANGED: 'aviso de contraseña actualizada'
};

const formatDateTime = (value) => {
  if (!value) return '';
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true
  }).format(new Date(value));
};

const toForm = (data) => ({
  smtp_user: data?.smtp_user || '',
  smtp_password: '',
  from_name: data?.from_name || 'Aló Ganagas'
});

const sameForm = (a, b) => ['smtp_user', 'smtp_password', 'from_name']
  .every((key) => String(a?.[key] ?? '') === String(b?.[key] ?? ''));

const GmailMark = () => (
  <span className="em-gmail-mark" aria-hidden="true">
    <svg width="26" height="20" viewBox="0 0 26 20">
      <path d="M2 4.5 13 12l11-7.5" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="1.2" y="1.2" width="23.6" height="17.6" rx="3" fill="none" stroke="#ffffff" strokeWidth="2.2" />
    </svg>
  </span>
);

/** Banda de estado: ¿los usuarios pueden recuperar su contraseña? */
const StatusBanner = ({ settings }) => {
  if (!settings) return null;
  const from = `${settings.from_name} <${settings.smtp_user}>`;

  let tone;
  let title;
  let text;
  if (settings.password_unreadable) {
    tone = 'error';
    title = 'Vuelve a ingresar la contraseña de aplicación';
    text = 'La contraseña guardada ya no se puede leer (cambió la clave de seguridad del servidor). Escríbela de nuevo y guarda.';
  } else if (!settings.configured) {
    tone = 'warning';
    title = 'Gmail sin configurar';
    text = 'Mientras no conectes una cuenta de Gmail, los usuarios no podrán recuperar su contraseña: verán un mensaje para comunicarse con Aló Ganagas.';
  } else if (settings.last_status === 'ERROR') {
    tone = 'error';
    title = 'El último envío falló';
    text = `${formatDateTime(settings.last_status_at)} · ${SOURCE_LABELS[settings.last_status_source] || 'envío'}: ${settings.last_error || 'error desconocido'}`;
  } else if (settings.last_status === 'OK') {
    tone = 'success';
    title = 'Recuperación de contraseña activa';
    text = `Los correos salen como ${from}. Última comprobación correcta: ${formatDateTime(settings.last_status_at)} (${SOURCE_LABELS[settings.last_status_source] || 'envío'})`;
  } else {
    tone = 'info';
    title = 'Gmail configurado';
    text = `Los correos saldrán como ${from}. Envía un correo de prueba para confirmar que llega bien.`;
  }

  return (
    <div className={`em-status em-status--${tone}`} role="status">
      <span className="em-status__dot" aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
};

export const EmailSettingsPage = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(toForm(null));
  const [saved, setSaved] = useState(toForm(null));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }

  const [testTo, setTestTo] = useState('');
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewType, setPreviewType] = useState('reset');
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const applySettings = useCallback((data) => {
    setSettings(data);
    const next = toForm(data);
    setForm(next);
    setSaved(next);
  }, []);

  useEffect(() => {
    let active = true;
    emailSettingsService.get()
      .then((res) => active && applySettings(res.data))
      .catch((err) => active && setLoadError(err.message || 'No se pudo cargar la configuración'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [applySettings]);

  useEffect(() => {
    if (user?.email && !testTo) setTestTo(user.email);
  }, [user?.email, testTo]);

  const dirty = useMemo(() => !sameForm(form, saved), [form, saved]);
  const needsPassword = !settings?.has_password || settings?.password_unreadable;

  const update = (field, value) => {
    setMessage(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setTestMessage(null);
    try {
      const res = await emailSettingsService.update({
        smtp_user: form.smtp_user.trim(),
        smtp_password: form.smtp_password,
        from_name: form.from_name.trim()
      });
      applySettings(res.data);
      setMessage(res.verification?.ok
        ? { type: 'success', text: 'Configuración guardada. La conexión con Gmail funciona correctamente.' }
        : { type: 'warning', text: `Se guardó, pero no se pudo conectar con Gmail: ${res.verification?.error || 'error desconocido'}` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo guardar la configuración' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestMessage(null);
    try {
      const res = await emailSettingsService.sendTest(testTo.trim());
      if (res.data) setSettings(res.data);
      setTestMessage({ type: 'success', text: res.message });
    } catch (err) {
      if (err.data?.data) setSettings(err.data.data);
      setTestMessage({ type: 'error', text: err.message || 'No se pudo enviar el correo de prueba' });
    } finally {
      setTesting(false);
    }
  };

  const loadPreview = useCallback(async (type) => {
    setPreviewType(type);
    setPreviewLoading(true);
    try {
      const res = await emailSettingsService.preview(type);
      setPreview(res.data);
    } catch (err) {
      setPreview({ error: err.message || 'No se pudo cargar la vista previa' });
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const openPreview = () => {
    setPreviewOpen(true);
    loadPreview(previewType);
  };

  if (loading || loadError) {
    return (
      <div className="catalog-page em-page">
        <div className="em-state">{loadError || 'Cargando configuración del correo…'}</div>
      </div>
    );
  }

  return (
    <div className="catalog-page em-page">
      <div className="catalog-header em-header">
        <div>
          <h1 className="catalog-title">Correo de Envío</h1>
          <p className="catalog-subtitle">
            Conecta la cuenta de <strong>Gmail</strong> de la empresa. Desde esta cuenta se envían los correos de
            <strong> “¿Olvidaste tu contraseña?”</strong> a clientes, repartidores y personal.
          </p>
        </div>
        <UiButton variant="outline" icon="eye" onClick={openPreview}>Ver diseño del correo</UiButton>
      </div>

      <StatusBanner settings={settings} />

      <div className="em-grid">
        {/* Formulario */}
        <form className="em-card" onSubmit={handleSave} noValidate>
          <div className="em-card__brand">
            <GmailMark />
            <div>
              <h2>Cuenta de Gmail</h2>
              <p>Los correos se envían de forma segura por los servidores de Google.</p>
            </div>
          </div>

          <div className="em-fields">
            <label className="em-field em-field--wide">
              <span className="em-field__label">Correo de Gmail</span>
              <input
                type="email"
                className="em-input"
                value={form.smtp_user}
                onChange={(e) => update('smtp_user', e.target.value)}
                placeholder="empresa@gmail.com"
                autoComplete="off"
                maxLength={150}
              />
            </label>

            <label className="em-field">
              <span className="em-field__label">Contraseña de aplicación</span>
              <PasswordInput
                className="em-input"
                value={form.smtp_password}
                onChange={(e) => update('smtp_password', e.target.value)}
                placeholder={needsPassword ? 'abcd efgh ijkl mnop' : '•••••••• (guardada)'}
                autoComplete="new-password"
                maxLength={100}
              />
              <span className="em-field__hint">
                {needsPassword
                  ? 'No es la contraseña normal de Gmail. Se guarda cifrada y nadie podrá verla después.'
                  : 'Hay una contraseña guardada y cifrada. Déjalo vacío para conservarla.'}
              </span>
            </label>

            <label className="em-field">
              <span className="em-field__label">Nombre del remitente</span>
              <input
                type="text"
                className="em-input"
                value={form.from_name}
                onChange={(e) => update('from_name', e.target.value)}
                placeholder="Aló Ganagas"
                maxLength={100}
              />
              <span className="em-field__hint">Es el nombre que verá el usuario en su bandeja de entrada.</span>
            </label>
          </div>

          {message && <div className={`em-message em-message--${message.type}`} role="alert">{message.text}</div>}

          <div className="em-actions">
            {dirty && <span className="em-actions__dirty">Tienes cambios sin guardar</span>}
            <UiButton type="submit" icon="check" loading={saving} disabled={!dirty && !needsPassword && settings?.configured}>
              {saving ? 'Guardando y verificando…' : 'Guardar y verificar'}
            </UiButton>
          </div>
        </form>

        {/* Ayuda y prueba */}
        <aside className="em-side">
          <section className="em-card em-help">
            <h2 className="em-card__title">Cómo obtener la contraseña de aplicación</h2>
            <ol className="em-help__steps">
              {GMAIL_STEPS.map((step, i) => <li key={i}><span>{i + 1}</span><p>{step}</p></li>)}
            </ol>
            <p className="em-help__note">No uses la contraseña normal de Gmail: Google la rechaza para aplicaciones.</p>
          </section>

          <section className="em-card em-test">
            <h2 className="em-card__title">Enviar un correo de prueba</h2>
            <p className="em-test__text">Confirma que los correos llegan bien antes de que los usen tus clientes.</p>
            <div className="em-test__row">
              <input
                type="email"
                className="em-input"
                value={testTo}
                onChange={(e) => { setTestTo(e.target.value); setTestMessage(null); }}
                placeholder="correo@ejemplo.com"
                aria-label="Correo que recibirá la prueba"
              />
              <UiButton
                variant="primary"
                icon="refresh"
                onClick={handleTest}
                loading={testing}
                disabled={!settings?.configured || dirty || !testTo.trim()}
              >
                Enviar prueba
              </UiButton>
            </div>
            {(dirty || !settings?.configured) && (
              <p className="em-test__hint">
                {dirty ? 'Guarda los cambios antes de enviar la prueba.' : 'Primero guarda la cuenta de Gmail.'}
              </p>
            )}
            {testMessage && <div className={`em-message em-message--${testMessage.type}`} role="alert">{testMessage.text}</div>}
          </section>
        </aside>
      </div>

      <UiModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        size="lg"
        icon="eye"
        title="Diseño del correo"
        subtitle="Así lo verán tus clientes en su bandeja de entrada (con datos de ejemplo)"
        className="em-preview-modal"
        footer={<UiButton variant="outline" onClick={() => setPreviewOpen(false)}>Cerrar</UiButton>}
      >
        <div className="em-preview__tabs" role="tablist">
          {PREVIEW_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={previewType === tab.key}
              className={`em-preview__tab ${previewType === tab.key ? 'em-preview__tab--active' : ''}`}
              onClick={() => loadPreview(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {preview?.error ? (
          <div className="em-message em-message--error">{preview.error}</div>
        ) : (
          <>
            {preview && (
              <div className="em-preview__meta">
                <span><b>De:</b> {preview.from}</span>
                <span><b>Asunto:</b> {preview.subject}</span>
              </div>
            )}
            <div className={`em-preview__frame ${previewLoading ? 'em-preview__frame--loading' : ''}`}>
              {preview?.html && (
                <iframe title="Vista previa del correo" srcDoc={preview.html} sandbox="" />
              )}
            </div>
          </>
        )}
      </UiModal>
    </div>
  );
};

export default EmailSettingsPage;
