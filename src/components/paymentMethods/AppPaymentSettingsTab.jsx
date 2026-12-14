import { useCallback, useEffect, useMemo, useState } from 'react';
import '../../styles/components/appPayments.css';
import { appPaymentService } from '../../services/appPaymentService';
import { BASE_URL } from '../../config/api.config';
import { PaymentBrandIcon } from '../common/PaymentBrandIcon';
import { AlertToast } from '../common/AlertToast';
import { UiButton, UiIcon, SmartTooltip } from '../ui';
import { ACCOUNT_TYPE_LABELS } from '../../utils/appPaymentLabels';

const Switch = ({ checked, onChange, disabled, label }) => (
  <label className={`app-pay-switch ${disabled ? 'is-disabled' : ''}`}>
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
    />
    <span className="app-pay-switch__track" aria-hidden="true"><span className="app-pay-switch__thumb" /></span>
  </label>
);

const CopyField = ({ label, value, strong = false }) => {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    if (!value || !navigator.clipboard) return;
    navigator.clipboard.writeText(String(value)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };
  return (
    <div className="app-pay-copy">
      <div className="app-pay-copy__text">
        <span className="app-pay-copy__label">{label}</span>
        <span className={`app-pay-copy__value ${strong ? 'is-strong' : ''}`}>{value || '—'}</span>
      </div>
      {value && (
        <button type="button" className="app-pay-copy__btn" onClick={copy} title={`Copiar ${label.toLowerCase()}`}>
          <UiIcon name={copied ? 'check' : 'fileText'} size={15} />
        </button>
      )}
    </div>
  );
};

/** Estado de un método en la App: lo que verá (o no) el cliente */
const methodState = (method, enabled) => {
  if (!method.app_supported) return { tone: 'gray', text: 'Solo presencial' };
  if (!method.app_enabled) return { tone: 'gray', text: 'Inactivo' };
  if (!method.is_active) return { tone: 'amber', text: 'Desactivado en Métodos de Pago' };
  if (!method.ready) return { tone: 'amber', text: 'Falta configurar' };
  if (!enabled) return { tone: 'gray', text: 'En espera' };
  return { tone: 'green', text: 'Activo' };
};

const downloadQr = async (path, name) => {
  const response = await fetch(`${BASE_URL}${path}`);
  if (!response.ok) throw new Error('No se pudo descargar el QR');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
  link.href = url;
  link.download = `${name}.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const STEPS = [
  { icon: 'cart', title: 'El cliente realiza su pedido.' },
  { icon: 'creditCard', title: 'Elige el método de pago (Yape, Plin o transferencia).' },
  { icon: 'smartphone', title: 'Paga desde su celular y adjunta su comprobante.' },
  { icon: 'checkCircle', title: 'Gerencia verifica el ingreso y el pedido queda pagado.' }
];

const BENEFITS = [
  'El cliente paga su pedido desde su App.',
  'Cada pago llega en tiempo real al Registro de Pagos de Gerencia.',
  'Cada pago queda asociado al cliente y a su número de pedido.',
  'Un pago solo se confirma cuando verificas el ingreso real del dinero.',
  'El repartidor ve que el pedido ya está pagado y no vuelve a cobrar.'
];

/**
 * Pestaña "Pago en la App del Cliente": interruptor general, métodos habilitados
 * para la App y los datos de cobro que verá el cliente.
 */
export const AppPaymentSettingsTab = ({ onEditAccounts, onOpenRegistry }) => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [toast, setToast] = useState(null);
  const [panel, setPanel] = useState('wallet');
  const [walletType, setWalletType] = useState('YAPE');
  const [downloading, setDownloading] = useState(false);
  const [failedQr, setFailedQr] = useState({});

  const load = useCallback(async () => {
    try {
      const response = await appPaymentService.getSettings();
      setSettings(response.data);
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudo cargar la configuración', errors: [err.message] });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const methods = useMemo(() => settings?.methods || [], [settings]);
  const byType = (type) => methods.find(m => m.method_type === type);
  const wallet = byType(walletType);
  const transfer = byType('TRANSFERENCIA');

  const toggleMaster = async (enabled) => {
    setSaving('master');
    try {
      const response = await appPaymentService.setEnabled(enabled);
      setSettings(response.data);
      setToast({ type: 'success', title: response.message, errors: [] });
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudo guardar', errors: [err.message] });
    } finally {
      setSaving(null);
    }
  };

  const toggleMethod = async (method, enabled) => {
    setSaving(method.id);
    try {
      const response = await appPaymentService.setMethodEnabled(method.id, enabled);
      setSettings(response.data);
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudo actualizar el método', errors: [err.message] });
    } finally {
      setSaving(null);
    }
  };

  const handleDownload = async () => {
    if (!wallet?.wallet?.qr_image_path) return;
    setDownloading(true);
    try {
      await downloadQr(wallet.wallet.qr_image_path, `QR-${wallet.label}-Alo-Ganagas`);
    } catch (err) {
      setToast({ type: 'error', title: 'No se pudo descargar el QR', errors: [err.message] });
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="payment-methods-loading">
        <div className="payment-methods-loading-spinner" />
        <p className="payment-methods-loading-text">Cargando configuración del pago en la App...</p>
      </div>
    );
  }

  if (!settings) return null;

  const enabled = settings.enabled;
  const previewMethods = methods.filter(m => m.available);

  return (
    <div className="app-pay-settings">
      {/* Interruptor general */}
      <section className={`app-pay-master ${enabled ? 'is-on' : ''}`}>
        <span className="app-pay-master__icon"><UiIcon name="smartphone" size={30} /></span>
        <div className="app-pay-master__text">
          <h2>Habilitar pago en la App del Cliente</h2>
          <p>Permite que tus clientes paguen sus pedidos por Yape, Plin o transferencia desde su App.</p>
        </div>
        <div className="app-pay-master__control">
          <Switch checked={enabled} disabled={saving === 'master'} onChange={toggleMaster} label="Habilitar pago en la App del Cliente" />
          <span className={`app-pay-pill ${enabled ? 'app-pay-pill--green' : 'app-pay-pill--gray'}`}>
            {enabled ? 'Activado' : 'Desactivado'}
          </span>
        </div>
      </section>

      {enabled && !settings.client_visible && (
        <div className="app-pay-alert app-pay-alert--amber">
          <UiIcon name="alert" size={18} />
          <span>Tus clientes aún no ven la opción «Pagar mi pedido»: activa al menos un método con sus datos completos.</span>
        </div>
      )}

      <div className="app-pay-grid">
        {/* Métodos para la App */}
        <section className="app-pay-methods">
          {methods.map(method => {
            const state = methodState(method, enabled);
            const isFise = !method.app_supported;
            return (
              <article key={method.id} className={`app-pay-method ${method.available ? 'is-available' : ''}`}>
                <PaymentBrandIcon method={method.method_type} size="lg" />
                <div className="app-pay-method__info">
                  <h3>{method.method_type === 'TRANSFERENCIA' ? 'Transferencia Bancaria' : method.label}</h3>
                  <p>{isFise ? 'Pago presencial (validación manual)' : 'Pago desde la App del cliente'}</p>
                  {!isFise && method.app_enabled && method.missing.length > 0 && (
                    <button type="button" className="app-pay-method__missing" onClick={() => onEditAccounts(method.method_type)}>
                      Falta: {method.missing.join(', ')} · Completar
                    </button>
                  )}
                  {!isFise && method.app_enabled && method.missing.length === 0 && method.warnings.map(w => (
                    <span key={w} className="app-pay-method__warning">{w}</span>
                  ))}
                </div>
                <div className="app-pay-method__control">
                  {isFise ? (
                    <SmartTooltip
                      ariaLabel="Por qué Vale FISE no se paga en la App"
                      maxWidth={240}
                      content="El vale FISE se entrega físicamente al repartidor; no se puede pagar desde la App."
                    >
                      <span className="app-pay-pill app-pay-pill--gray">Solo presencial</span>
                    </SmartTooltip>
                  ) : (
                    <>
                      <Switch
                        checked={method.app_enabled}
                        disabled={saving === method.id}
                        onChange={(value) => toggleMethod(method, value)}
                        label={`Pago con ${method.label} desde la App`}
                      />
                      <span className={`app-pay-pill app-pay-pill--${state.tone}`}>{state.text}</span>
                    </>
                  )}
                </div>
                {!isFise && (
                  <button
                    type="button"
                    className="app-pay-method__go"
                    onClick={() => onEditAccounts(method.method_type)}
                    aria-label={`Editar datos de ${method.label}`}
                    title="Editar datos de cobro"
                  >
                    <UiIcon name="chevronRight" size={18} strokeWidth={2.4} />
                  </button>
                )}
              </article>
            );
          })}
        </section>

        {/* Datos de cobro que verá el cliente */}
        <section className="app-pay-data">
          <header className="app-pay-data__head">
            <h2>Datos de cobro para la App del Cliente</h2>
            <SmartTooltip
              ariaLabel="Ayuda de datos de cobro"
              maxWidth={260}
              content="Son los datos que el cliente ve al pagar. Revisa que el número, el titular y las cuentas sean los de Aló Ganagas."
            >
              <UiIcon name="infoOutline" size={15} />
            </SmartTooltip>
          </header>

          <div className="app-pay-segment" role="tablist">
            <button type="button" role="tab" aria-selected={panel === 'wallet'} className={panel === 'wallet' ? 'is-active' : ''} onClick={() => setPanel('wallet')}>
              <UiIcon name="smartphone" size={16} /> Yape / Plin
            </button>
            <button type="button" role="tab" aria-selected={panel === 'bank'} className={panel === 'bank' ? 'is-active' : ''} onClick={() => setPanel('bank')}>
              <UiIcon name="warehouse" size={16} /> Transferencia Bancaria
            </button>
          </div>

          {panel === 'wallet' ? (
            <div className="app-pay-data__body">
              <div className="app-pay-chips">
                {['YAPE', 'PLIN'].map(type => (
                  <button key={type} type="button" className={walletType === type ? 'is-active' : ''} onClick={() => setWalletType(type)}>
                    <PaymentBrandIcon method={type} size="sm" /> {byType(type)?.label || type}
                  </button>
                ))}
              </div>
              {wallet ? (
                <div className="app-pay-wallet">
                  <div className={`app-pay-wallet__qr app-pay-wallet__qr--${walletType.toLowerCase()}`}>
                    {wallet.wallet?.qr_image_path && !failedQr[wallet.wallet.qr_image_path] ? (
                      <img
                        src={`${BASE_URL}${wallet.wallet.qr_image_path}`}
                        alt={`QR de ${wallet.label}`}
                        onError={() => setFailedQr(prev => ({ ...prev, [wallet.wallet.qr_image_path]: true }))}
                      />
                    ) : (
                      <span className="app-pay-wallet__noqr">
                        <UiIcon name="alert" size={22} />
                        {wallet.wallet?.qr_image_path ? 'No se pudo cargar el QR' : 'Sin QR'}
                      </span>
                    )}
                  </div>
                  <div className="app-pay-wallet__fields">
                    <CopyField label="Titular" value={wallet.wallet?.holder_name} strong />
                    <CopyField label="Número de celular" value={wallet.wallet?.phone_number?.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')} strong />
                  </div>
                </div>
              ) : (
                <p className="app-pay-empty">Este método no está registrado.</p>
              )}
              <div className="app-pay-note">
                <UiIcon name="info" size={18} />
                <span>Este QR y número se mostrarán en la App del cliente al momento de pagar su pedido.</span>
              </div>
              <div className="app-pay-data__actions">
                <UiButton variant="outline" icon="edit" onClick={() => onEditAccounts(walletType)}>Editar datos</UiButton>
                <UiButton icon="download" onClick={handleDownload} loading={downloading} disabled={!wallet?.wallet?.qr_image_path}>
                  Descargar QR
                </UiButton>
              </div>
            </div>
          ) : (
            <div className="app-pay-data__body">
              {transfer?.bank_accounts?.length ? (
                <div className="app-pay-banks">
                  {transfer.bank_accounts.map(account => (
                    <div key={account.id} className="app-pay-bank">
                      <div className="app-pay-bank__head">
                        <PaymentBrandIcon method="TRANSFERENCIA" size="sm" />
                        <strong>{account.bank_name}</strong>
                        <span className="app-pay-pill app-pay-pill--blue">{ACCOUNT_TYPE_LABELS[account.account_type] || account.account_type}</span>
                      </div>
                      <CopyField label="N° de cuenta" value={account.account_number} strong />
                      {account.cci_number && <CopyField label="CCI" value={account.cci_number} />}
                      <CopyField label="Titular" value={account.holder_name} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="app-pay-empty">Aún no registras cuentas bancarias.</p>
              )}
              <div className="app-pay-note">
                <UiIcon name="info" size={18} />
                <span>El cliente elige a qué cuenta transfirió; así sabrás dónde verificar el ingreso.</span>
              </div>
              <div className="app-pay-data__actions">
                <UiButton variant="outline" icon="edit" onClick={() => onEditAccounts('TRANSFERENCIA')}>Editar cuentas</UiButton>
                <UiButton variant="outline" icon="list" onClick={onOpenRegistry}>Ver pagos recibidos</UiButton>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Cómo funciona + vista previa */}
      <div className="app-pay-how-grid">
        <div className="app-pay-how-col">
          <section className="app-pay-how">
            <h2><UiIcon name="smartphone" size={20} /> ¿Cómo funciona en la App del Cliente?</h2>
            <ol className="app-pay-steps">
              {STEPS.map((step, index) => (
                <li key={step.title} className="app-pay-step">
                  <span className="app-pay-step__num">{index + 1}</span>
                  <span className="app-pay-step__icon"><UiIcon name={step.icon} size={26} /></span>
                  <span className="app-pay-step__text">{step.title}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="app-pay-benefits">
            <h2><UiIcon name="checkCircle" size={20} /> Beneficios y control</h2>
            <ul>
              {BENEFITS.map(text => (
                <li key={text}><UiIcon name="checkCircle" size={18} /> {text}</li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="app-pay-phone" aria-label="Vista previa en la App del cliente">
          <div className="app-pay-phone__frame">
            <div className="app-pay-phone__status"><span>10:24</span><span>●●● ▮</span></div>
            <div className="app-pay-phone__bar"><UiIcon name="chevronLeft" size={16} /> Aló Ganagas</div>
            <div className="app-pay-phone__screen">
              <strong className="app-pay-phone__title">Pago del Pedido #4067</strong>
              <div className="app-pay-phone__total"><span>Total a pagar:</span><b>S/ 60.00</b></div>
              <span className="app-pay-phone__label">Elige tu método de pago:</span>
              {previewMethods.length ? previewMethods.map(m => (
                <div key={m.id} className={`app-pay-phone__method app-pay-phone__method--${m.method_type.toLowerCase()}`}>
                  <PaymentBrandIcon method={m.method_type} size="sm" />
                  <span>{m.method_type === 'TRANSFERENCIA' ? 'Transferencia Bancaria' : m.label}</span>
                </div>
              )) : (
                <p className="app-pay-phone__off">{enabled ? 'Activa un método para mostrarlo aquí.' : 'El pago en la App está desactivado.'}</p>
              )}
              <span className={`app-pay-phone__cta ${previewMethods.length ? '' : 'is-off'}`}>Pagar Ahora</span>
            </div>
          </div>
          <small className="app-pay-phone__caption">Vista previa con los métodos activos (datos de ejemplo).</small>
        </aside>
      </div>

      {toast && (
        <AlertToast
          isOpen
          type={toast.type}
          title={toast.title}
          errors={toast.errors}
          duration={toast.type === 'success' ? 3000 : 6000}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default AppPaymentSettingsTab;
