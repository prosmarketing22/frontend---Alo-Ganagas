// ============================================================
// ENVIAR ACCESO A LA APP POR WHATSAPP (un cliente)
//
// 1. Elegir número, plantilla y qué hacer con la contraseña (vista previa en vivo).
// 2. "Abrir WhatsApp": el backend registra el intento (PREPARADO), arma el mensaje
//    con las credenciales y se abre WhatsApp con el texto listo para enviar.
// 3. El usuario confirma lo que ve en WhatsApp: ✓ Enviado, ✓✓ Entregado o error.
//    Si no confirma, el intento queda "preparado · sin confirmar" (no cuenta como enviado).
// Reenviar usa la misma cuenta del cliente: nunca crea otra.
// ============================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { UiModal } from '../../ui/UiModal';
import { UiButton } from '../../ui/UiButton';
import { UiIcon } from '../../ui/UiIcon';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { WhatsAppLogo } from '../../portal/WhatsAppLogo';
import { useAuth } from '../../../features/auth/useAuth';
import { appAccessService } from '../../../services/appAccessService';
import { AppAccessChip, SendStatusBadge } from './AppAccessStatus';
import { SendStatusActions } from './SendStatusActions';
import { WhatsAppPreview } from './WhatsAppPreview';
import {
  PASSWORD_MODE_LABELS,
  PASSWORD_SOURCE_LABELS,
  SEND_STATUS,
  renderTemplate,
  toWhatsAppNumber,
  formatWhatsAppNumber,
  buildWhatsAppWebUrl,
  formatDateTime,
  formatDay
} from '../../../utils/appAccess';
import '../../../styles/components/appAccess.css';

const MASK = '••••••••';

/** Abre una pestaña en el mismo clic (para que el navegador no la bloquee) y luego la redirige */
const openPendingWindow = () => {
  try {
    const win = window.open('', '_blank');
    if (!win) return null;
    win.opener = null;
    win.document.title = 'Abriendo WhatsApp…';
    win.document.body.innerHTML = '<p style="font-family:sans-serif;padding:2rem;color:#1d2f4f">Abriendo WhatsApp…</p>';
    return win;
  } catch {
    return null;
  }
};

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  }
};

const PasswordOption = ({ mode, selected, onSelect, title, description, warning, children }) => (
  <label className={`aa-option ${selected ? 'is-selected' : ''}`}>
    <input type="radio" name="aa-password-mode" value={mode} checked={selected} onChange={() => onSelect(mode)} />
    <span className="aa-option__body">
      <span className="aa-option__title">{title}</span>
      {description && <span className="aa-option__desc">{description}</span>}
      {warning && selected && <span className="aa-option__warn"><UiIcon name="alert" size={13} /> {warning}</span>}
      {selected && children}
    </span>
  </label>
);

/**
 * @param {boolean} open
 * @param {{id:number, full_name?:string}} customer
 * @param {() => void} onClose
 * @param {(access) => void} onChanged  estado de App actualizado del cliente
 */
export const SendAppAccessModal = ({ open, customer, onClose, onChanged }) => {
  const { user, getUserRole } = useAuth();
  const isManager = getUserRole() === 'GERENTE';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [phone, setPhone] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [passwordMode, setPasswordMode] = useState('NONE');
  const [customPassword, setCustomPassword] = useState('');
  const [step, setStep] = useState('form'); // form | confirm | done
  const [preparing, setPreparing] = useState(false);
  const [result, setResult] = useState(null); // respuesta de prepare
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [finalSend, setFinalSend] = useState(null);
  const [showAttempts, setShowAttempts] = useState(false);

  const customerId = customer?.id;

  const applyData = useCallback((payload) => {
    setData(payload);
    setPhone(payload.customer.phone || '');
    const def = payload.templates.find((t) => t.is_default) || payload.templates[0];
    setTemplateId(def ? String(def.id) : '');
    setPasswordMode(payload.password.default_mode);
    setCustomPassword('');
  }, []);

  const load = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await appAccessService.getCustomerAccess(customerId);
      applyData(res.data);
    } catch (err) {
      setLoadError(err.message || 'No se pudo cargar el cliente');
    } finally {
      setLoading(false);
    }
  }, [customerId, applyData]);

  useEffect(() => {
    if (!open) return;
    setStep('form');
    setResult(null);
    setFinalSend(null);
    setError(null);
    setNotice(null);
    setPopupBlocked(false);
    setShowAttempts(false);
    setData(null);
    load();
  }, [open, load]);

  const template = useMemo(
    () => data?.templates.find((t) => String(t.id) === String(templateId)) || null,
    [data, templateId]
  );

  const whatsappNumber = toWhatsAppNumber(phone);
  const activated = Boolean(data?.password.activated);
  const storedPassword = data?.password.stored_password || null;

  const previewPassword = useMemo(() => {
    if (!data) return null;
    if (passwordMode === 'KEEP') return data.password.stored_password;
    if (passwordMode === 'NEW') return MASK;
    if (passwordMode === 'CUSTOM') return customPassword || '(escribe la contraseña)';
    return null;
  }, [data, passwordMode, customPassword]);

  const previewMessage = useMemo(() => {
    if (!data || !template) return '';
    return renderTemplate(template.body, {
      full_name: data.customer.full_name,
      email: data.customer.email,
      referral_code: data.customer.referral_code,
      download_url: data.download_url,
      password: previewPassword
    });
  }, [data, template, previewPassword]);

  // Envíos que este usuario puede confirmar (el más reciente sin confirmar o sin ✓✓)
  const canConfirm = (send) => isManager || send.user_id === user?.id;
  const pendingSend = useMemo(() => {
    if (!data) return null;
    const latest = data.sends[0];
    if (!latest || !['PREPARADO', 'ENVIADO'].includes(latest.status) || !canConfirm(latest)) return null;
    return latest;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, isManager, user?.id]);

  const customPasswordError = passwordMode === 'CUSTOM' && customPassword
    ? (/\s/.test(customPassword) ? 'Sin espacios.' : customPassword.length < 6 ? 'Mínimo 6 caracteres.' : null)
    : null;

  const formReady = Boolean(
    data?.customer.is_active &&
    whatsappNumber &&
    template &&
    (passwordMode !== 'CUSTOM' || (customPassword.length >= 6 && !customPasswordError))
  );

  const handleConfirmedPending = (res) => {
    onChanged?.(res.access);
    setNotice({ type: 'success', text: `Intento #${res.send.attempt_number} marcado como ${SEND_STATUS[res.send.status].label.toLowerCase()}.` });
    load();
  };

  const handleOpenWhatsApp = async () => {
    if (!formReady || preparing) return;
    setError(null);
    setNotice(null);
    const win = openPendingWindow();
    setPreparing(true);
    try {
      const res = await appAccessService.prepare(customerId, {
        template_id: template.id,
        password_mode: passwordMode,
        custom_password: passwordMode === 'CUSTOM' ? customPassword : undefined,
        phone
      });
      setResult(res.data);
      onChanged?.(res.data.access);
      if (win) {
        win.location.href = res.data.whatsapp_url;
        setPopupBlocked(false);
      } else {
        setPopupBlocked(true);
      }
      setStep('confirm');
    } catch (err) {
      win?.close();
      setError(err.message || 'No se pudo preparar el mensaje');
    } finally {
      setPreparing(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const ok = await copyText(result.message);
    setNotice(ok
      ? { type: 'success', text: 'Mensaje copiado. Pégalo en el chat del cliente en WhatsApp.' }
      : { type: 'error', text: 'No se pudo copiar el mensaje.' });
  };

  const handleConfirmed = (res) => {
    onChanged?.(res.access);
    setFinalSend(res);
    setStep('done');
  };

  const title = 'Enviar acceso a la App';
  const subtitle = data?.customer.full_name || customer?.full_name || '';
  const hasPreviousSends = Boolean(data?.sends.some((s) => ['ENVIADO', 'ENTREGADO'].includes(s.status)));

  // ---------- Pie de cada paso ----------
  let footer = null;
  if (step === 'form') {
    footer = (
      <>
        <UiButton variant="ghost" onClick={onClose} disabled={preparing}>Cancelar</UiButton>
        <UiButton
          className="aa-btn-whatsapp"
          onClick={handleOpenWhatsApp}
          disabled={!formReady}
          loading={preparing}
        >
          {!preparing && <WhatsAppLogo className="aa-btn-whatsapp__logo" />}
          {hasPreviousSends ? 'Reenviar por WhatsApp' : 'Abrir WhatsApp'}
        </UiButton>
      </>
    );
  } else if (step === 'confirm') {
    footer = (
      <UiButton variant="ghost" onClick={onClose}>
        Lo confirmo después
      </UiButton>
    );
  } else if (step === 'done') {
    footer = <UiButton onClick={onClose}>Listo</UiButton>;
  }

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={preparing}
      size="xl"
      icon={<WhatsAppLogo className="aa-modal-wa-icon" />}
      title={title}
      subtitle={subtitle}
      footer={data ? footer : null}
      className="aa-modal"
    >
      {loading && !data && <div className="aa-state">Cargando datos del cliente…</div>}
      {loadError && (
        <div className="aa-state aa-state--error">
          <p>{loadError}</p>
          <UiButton icon="refresh" size="sm" onClick={load}>Reintentar</UiButton>
        </div>
      )}

      {data && step === 'form' && (
        <div className="aa-send-grid">
          <div className="aa-send-form">
            <section className="aa-card aa-customer">
              <CustomerIdentity
                address={data.customer.address}
                district={data.customer.district}
                name={<strong className="aa-customer__name">{data.customer.full_name}</strong>}
                details={[<span key="mail" className="aa-muted">Usuario: <b>{data.customer.email}</b></span>]}
              />
              <div className="aa-customer__status">
                <AppAccessChip status={data.access?.app_status} />
                {data.access?.app_activated_at && <span className="aa-muted">Activó su cuenta el {formatDay(data.access.app_activated_at)}</span>}
                {Number(data.access?.app_attempts) > 0 && (
                  <span className="aa-muted">{data.access.app_attempts} intento{data.access.app_attempts === 1 ? '' : 's'} de envío</span>
                )}
              </div>
            </section>

            {!data.customer.is_active && (
              <div className="aa-banner aa-banner--error">
                <UiIcon name="ban" size={16} />
                <span>El cliente está <b>inactivo</b>: actívalo antes de enviarle el acceso (con la cuenta inactiva no puede ingresar).</span>
              </div>
            )}

            {pendingSend && (
              <div className="aa-banner aa-banner--pending">
                <div>
                  <strong>
                    {pendingSend.status === 'PREPARADO'
                      ? `El intento #${pendingSend.attempt_number} (${formatDateTime(pendingSend.prepared_at)}) no se confirmó.`
                      : `El intento #${pendingSend.attempt_number} figura como enviado (✓), sin confirmar la entrega.`}
                  </strong>
                  <span>¿Qué muestra WhatsApp? Confírmalo aquí antes de reenviar, así no se duplican los intentos.</span>
                </div>
                <SendStatusActions send={pendingSend} onConfirmed={handleConfirmedPending} onError={(msg) => setError(msg)} />
              </div>
            )}

            {activated && (
              <div className="aa-banner aa-banner--info">
                <UiIcon name="checkCircle" size={16} />
                <span>
                  {storedPassword
                    ? <>El cliente ya usa la App: se le reenvía <b>su misma contraseña</b>, sin cambiarla.</>
                    : <>El cliente ya usa la App. Puedes reenviarle el enlace y su usuario; <b>no se cambia su contraseña</b>.</>}
                  {!isManager && ' Solo Gerencia puede restablecerla.'}
                </span>
              </div>
            )}

            <div className="aa-field">
              <label className="aa-label" htmlFor="aa-phone">Celular con WhatsApp</label>
              <div className="aa-phone">
                <span className="aa-phone__prefix"><UiIcon name="phone" size={14} /></span>
                <input
                  id="aa-phone"
                  className="aa-input"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="987654321"
                  autoComplete="off"
                />
              </div>
              <span className={`aa-hint ${phone && !whatsappNumber ? 'aa-hint--error' : ''}`}>
                {phone && !whatsappNumber
                  ? 'Número no válido: 9 dígitos (Perú) o con código de país.'
                  : whatsappNumber
                    ? `Se abrirá el chat con ${formatWhatsAppNumber(whatsappNumber)}${phone !== (data.customer.phone || '') ? ' (solo para este envío)' : ''}.`
                    : 'El cliente no tiene celular registrado: escríbelo para este envío.'}
              </span>
            </div>

            <div className="aa-field">
              <label className="aa-label" htmlFor="aa-template">
                Plantilla del mensaje
                {isManager && <Link to="/settings/app-access" className="aa-label__link">Administrar plantillas</Link>}
              </label>
              {data.templates.length === 0 ? (
                <div className="aa-banner aa-banner--error">
                  <span>No hay plantillas activas. {isManager ? 'Crea una en Configuración → Plantillas de WhatsApp.' : 'Pide a Gerencia que active una.'}</span>
                </div>
              ) : (
                <select id="aa-template" className="aa-input" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  {data.templates.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}{t.is_default ? ' (predeterminada)' : ''}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="aa-field">
              <span className="aa-label"><UiIcon name="key" size={14} /> Contraseña en el mensaje</span>
              {!storedPassword && (
                <div className="aa-banner aa-banner--warning aa-banner--compact">
                  <UiIcon name="alert" size={16} />
                  <span>
                    <b>La contraseña de este cliente todavía no se puede leer.</b> Su cuenta es anterior a esta función y
                    solo estaba guardada de forma protegida. Se tomará sola cuando el cliente ingrese a la App o cuando
                    se le cambie en «Editar cliente». Para enviarla ahora, escríbela si la conoces (si coincide no cambia nada)
                    {data.password.can_change ? ' o genera una nueva.' : '.'}
                  </span>
                </div>
              )}
              <div className="aa-options">
                {data.password.modes.includes('KEEP') && (
                  <PasswordOption
                    mode="KEEP"
                    selected={passwordMode === 'KEEP'}
                    onSelect={setPasswordMode}
                    title={<>{PASSWORD_MODE_LABELS.KEEP}: <code className="aa-code">{storedPassword}</code></>}
                    description={`Tomada de su usuario: ${PASSWORD_SOURCE_LABELS[data.password.stored_password_source] || 'la vigente'}${data.password.stored_password_set_at ? ` (${formatDateTime(data.password.stored_password_set_at)})` : ''}. No se cambia nada.`}
                  />
                )}
                {data.password.modes.includes('NEW') && (
                  <PasswordOption
                    mode="NEW"
                    selected={passwordMode === 'NEW'}
                    onSelect={setPasswordMode}
                    title={PASSWORD_MODE_LABELS.NEW}
                    description="Se crea al abrir WhatsApp y reemplaza la contraseña actual del cliente."
                    warning={activated || storedPassword ? 'La contraseña actual del cliente dejará de funcionar.' : null}
                  />
                )}
                {data.password.modes.includes('CUSTOM') && (
                  <PasswordOption
                    mode="CUSTOM"
                    selected={passwordMode === 'CUSTOM'}
                    onSelect={setPasswordMode}
                    title={PASSWORD_MODE_LABELS.CUSTOM}
                    description={data.password.can_change
                      ? 'Por ejemplo, la que se puso al registrarlo. Si coincide con la actual, solo se guarda; si es distinta, la reemplaza.'
                      : 'Debe ser su contraseña actual: como ya activó su cuenta, solo Gerencia puede cambiarla.'}
                    warning={activated && data.password.can_change ? 'Si es distinta, la contraseña actual del cliente dejará de funcionar.' : null}
                  >
                    <input
                      className="aa-input aa-option__input"
                      type="text"
                      value={customPassword}
                      onChange={(e) => setCustomPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      maxLength={50}
                      autoComplete="off"
                      autoFocus
                    />
                    {customPasswordError && <span className="aa-hint aa-hint--error">{customPasswordError}</span>}
                  </PasswordOption>
                )}
                <PasswordOption
                  mode="NONE"
                  selected={passwordMode === 'NONE'}
                  onSelect={setPasswordMode}
                  title={PASSWORD_MODE_LABELS.NONE}
                  description={data.password.self_registered && !activated
                    ? 'Se registró desde la App con su propia contraseña: el mensaje le indica que use esa.'
                    : 'El mensaje le indica que use la que ya tiene (o «¿Olvidaste tu contraseña?»).'}
                />
              </div>
            </div>

            {error && <div className="aa-banner aa-banner--error"><UiIcon name="alert" size={16} /><span>{error}</span></div>}
            {notice && <div className={`aa-banner aa-banner--${notice.type}`}><span>{notice.text}</span></div>}
          </div>

          <div className="aa-send-side">
            <WhatsAppPreview
              message={previewMessage}
              contact={data.customer.full_name}
              phone={whatsappNumber ? formatWhatsAppNumber(whatsappNumber) : ''}
              note={passwordMode === 'NEW'
                ? 'La contraseña nueva se genera al abrir WhatsApp y aparecerá en el mensaje.'
                : 'Así se verá el mensaje. En WhatsApp todavía puedes revisarlo antes de enviarlo.'}
            />

            {data.sends.length > 0 && (
              <div className="aa-attempts">
                <button type="button" className="aa-attempts__toggle" onClick={() => setShowAttempts((v) => !v)}>
                  <UiIcon name={showAttempts ? 'chevronUp' : 'chevronDown'} size={14} />
                  Intentos anteriores ({data.sends.length})
                </button>
                {showAttempts && (
                  <ul className="aa-attempts__list">
                    {data.sends.map((send) => (
                      <li key={send.id}>
                        <span className="aa-attempts__num">#{send.attempt_number}</span>
                        <span className="aa-attempts__info">
                          {formatDateTime(send.prepared_at)} · {send.user_name || 'Usuario'} · {formatWhatsAppNumber(send.phone)}
                          {send.error_reason && <em> · {send.error_reason}</em>}
                        </span>
                        <SendStatusBadge status={send.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {data && step === 'confirm' && result && (
        <div className="aa-confirm">
          <div className="aa-confirm__head">
            <span className="aa-confirm__icon"><WhatsAppLogo className="aa-confirm__logo" /></span>
            <div>
              <h3>{popupBlocked ? 'Abre WhatsApp para enviar el mensaje' : 'WhatsApp se abrió con el mensaje listo'}</h3>
              <p>
                Para <b>{data.customer.full_name}</b> al <b>{formatWhatsAppNumber(result.whatsapp_number)}</b> · intento #{result.send.attempt_number}.
                {' '}Presiona <b>Enviar</b> en WhatsApp y vuelve aquí.
              </p>
            </div>
          </div>

          {popupBlocked && (
            <div className="aa-banner aa-banner--warning">
              <UiIcon name="alert" size={16} />
              <span>El navegador no abrió la ventana. Usa el botón <b>Abrir WhatsApp</b>.</span>
            </div>
          )}
          {result.password_changed && (
            <div className="aa-banner aa-banner--info">
              <UiIcon name="key" size={16} />
              <span>La contraseña del cliente ahora es la del mensaje y quedó guardada en su usuario: los próximos envíos la usarán.</span>
            </div>
          )}

          <div className="aa-confirm__links">
            <a className="ui-btn ui-btn--md aa-btn-whatsapp" href={result.whatsapp_url} target="_blank" rel="noopener noreferrer">
              <WhatsAppLogo className="aa-btn-whatsapp__logo" /> Abrir WhatsApp
            </a>
            <a className="ui-btn ui-btn--outline ui-btn--md" href={buildWhatsAppWebUrl(result.whatsapp_number, result.message)} target="_blank" rel="noopener noreferrer">
              <UiIcon name="externalLink" size={16} /> WhatsApp Web
            </a>
            <UiButton variant="outline" icon="copy" onClick={handleCopy}>Copiar mensaje</UiButton>
          </div>
          {notice && <div className={`aa-banner aa-banner--${notice.type}`}><span>{notice.text}</span></div>}

          <div className="aa-confirm__question">
            <h4>¿Qué muestra WhatsApp junto al mensaje?</h4>
            <p className="aa-muted">Confirma solo lo que ves: un mensaje preparado no cuenta como enviado.</p>
            <div className="aa-outcomes">
              <div className="aa-outcome">
                <span className="aa-outcome__ticks aa-outcome__ticks--sent">✓</span>
                <div><b>Enviado</b><span>Un check gris: WhatsApp recibió el mensaje.</span></div>
              </div>
              <div className="aa-outcome">
                <span className="aa-outcome__ticks aa-outcome__ticks--delivered">✓✓</span>
                <div><b>Entregado</b><span>Doble check: llegó al celular del cliente.</span></div>
              </div>
              <div className="aa-outcome">
                <span className="aa-outcome__ticks aa-outcome__ticks--error">✕</span>
                <div><b>No se pudo</b><span>Número sin WhatsApp, incorrecto u otro problema.</span></div>
              </div>
            </div>
            <SendStatusActions
              size="md"
              send={result.send}
              onConfirmed={handleConfirmed}
              onError={(msg) => setNotice({ type: 'error', text: msg })}
            />
          </div>
        </div>
      )}

      {data && step === 'done' && finalSend && (
        <div className="aa-done">
          <span className={`aa-done__icon aa-done__icon--${finalSend.send.status.toLowerCase()}`}>
            <UiIcon name={finalSend.send.status === 'ERROR' ? 'alert' : 'checkCircle'} size={34} />
          </span>
          <h3>
            {finalSend.send.status === 'ERROR'
              ? 'Se registró el error de envío'
              : finalSend.send.status === 'ENTREGADO' ? 'Acceso entregado' : 'Acceso enviado'}
          </h3>
          <p className="aa-muted">
            Intento #{finalSend.send.attempt_number} · <SendStatusBadge status={finalSend.send.status} />
            {finalSend.send.error_reason && <> · {finalSend.send.error_reason}</>}
          </p>
          <div className="aa-done__status">
            Estado de App: <AppAccessChip status={finalSend.access?.app_status} />
          </div>
          <p className="aa-muted aa-done__hint">
            {finalSend.send.status === 'ERROR'
              ? 'Puedes corregir el número y reenviar el acceso cuando quieras.'
              : 'Cuando el cliente ingrese a la App, el estado cambiará solo a «Cuenta activada».'}
          </p>
        </div>
      )}
    </UiModal>
  );
};

export default SendAppAccessModal;
