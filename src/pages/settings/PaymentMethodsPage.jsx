import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePaymentMethodConfigApi } from '../../hooks/useApi/usePaymentMethodConfigApi';
import { PaymentMethodCard, MobileWalletConfig, BankAccountsConfig } from '../../components/paymentMethods';
import { AppPaymentSettingsTab } from '../../components/paymentMethods/AppPaymentSettingsTab';
import { AppPaymentRegistryTab } from '../../components/paymentMethods/AppPaymentRegistryTab';
import { PaymentBrandIcon } from '../../components/common/PaymentBrandIcon';
import { AlertToast } from '../../components/common/AlertToast';
import { PageHeader, UiButton, UiIcon } from '../../components/ui';
import { appPaymentService } from '../../services/appPaymentService';
import { useSocket } from '../../features/socket';
import '../../styles/components/paymentMethods.css';
import '../../styles/components/appPayments.css';

const METHOD_DISPLAY_NAMES = {
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia Bancaria',
  VALE_FISE: 'Vale FISE'
};

const METHOD_ORDER = ['YAPE', 'PLIN', 'TRANSFERENCIA', 'VALE_FISE'];

const TABS = [
  { value: 'metodos', label: 'Métodos de Pago', icon: 'creditCard' },
  { value: 'app', label: 'Pago en la App del Cliente', icon: 'smartphone' },
  { value: 'cuentas', label: 'Cuentas y QR', icon: 'wallet' },
  { value: 'registro', label: 'Registro de Pagos', icon: 'list' }
];

/** Resumen corto de los datos de cobro dentro de la tarjeta del método */
const MethodSummary = ({ method, onEdit }) => {
  if (method.method_type === 'VALE_FISE') {
    return (
      <div className="payment-method-fise-info">
        <p className="payment-method-fise-text">
          Los vales FISE están habilitados. Se aceptan de forma presencial: el repartidor recibe el vale al entregar el pedido.
        </p>
      </div>
    );
  }
  const isTransfer = method.method_type === 'TRANSFERENCIA';
  const wallet = method.wallet_config;
  const accounts = method.bank_accounts || [];
  return (
    <div className="app-pay-method-summary">
      {isTransfer ? (
        accounts.length ? (
          <ul>
            {accounts.map(a => <li key={a.id}><b>{a.bank_name}</b> · {a.account_number} · {a.holder_name}</li>)}
          </ul>
        ) : <p className="app-pay-empty">Sin cuentas bancarias registradas.</p>
      ) : (
        <ul>
          <li>Celular: <b>{wallet?.phone_number || '—'}</b></li>
          <li>Titular: <b>{wallet?.holder_name || '—'}</b></li>
          <li>Código QR: <b>{wallet?.qr_image_path ? 'Registrado' : 'Sin QR'}</b></li>
        </ul>
      )}
      <UiButton size="sm" variant="outline" icon="edit" onClick={onEdit}>
        {isTransfer ? 'Editar cuentas' : 'Editar datos y QR'}
      </UiButton>
    </div>
  );
};

export const PaymentMethodsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = TABS.some(t => t.value === tabParam) ? tabParam : 'metodos';
  const focusParam = searchParams.get('metodo');
  const { socket } = useSocket();
  const [pending, setPending] = useState(0);
  const [toast, setToast] = useState(null);
  const sectionRefs = useRef({});

  const {
    data: methods,
    loading,
    error,
    fetchAll,
    toggleActive,
    updateMobileWallet,
    createBankAccount,
    updateBankAccount,
    deleteBankAccount,
    uploadQrImage
  } = usePaymentMethodConfigApi();

  const notify = (type, title, errors = []) => setToast({ type, title, errors });

  const loadPaymentMethods = useCallback(async () => {
    try {
      await fetchAll();
    } catch (err) {
      console.error('Error loading payment methods:', err);
    }
  }, [fetchAll]);

  useEffect(() => { loadPaymentMethods(); }, [loadPaymentMethods]);

  // Contador de pagos por verificar en la pestaña "Registro de Pagos"
  const loadPending = useCallback(async () => {
    try {
      const response = await appPaymentService.pendingCount();
      setPending(response.data?.total || 0);
    } catch {
      /* el contador es informativo */
    }
  }, []);

  useEffect(() => { loadPending(); }, [loadPending]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('app_payment_update', loadPending);
    return () => socket.off('app_payment_update', loadPending);
  }, [socket, loadPending]);

  const goTo = (value, extra = {}) => {
    const next = new URLSearchParams();
    if (value !== 'metodos') next.set('tab', value);
    Object.entries(extra).forEach(([key, val]) => val && next.set(key, val));
    setSearchParams(next, { replace: false });
  };

  const editAccounts = (methodType) => goTo('cuentas', { metodo: methodType });

  // Al llegar desde "Editar datos", llevar a la sección del método
  useEffect(() => {
    if (tab !== 'cuentas' || !focusParam || loading) return;
    const node = sectionRefs.current[focusParam];
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [tab, focusParam, loading, methods.length]);

  const run = async (action, successTitle, errorTitle, reload = false) => {
    try {
      await action();
      if (reload) await loadPaymentMethods();
      notify('success', successTitle);
    } catch (err) {
      console.error(errorTitle, err);
      notify('error', errorTitle, [err.message]);
    }
  };

  const handleToggle = async (method, active) => {
    try {
      await toggleActive(method.id, active);
    } catch (err) {
      notify('error', 'No se pudo cambiar el método', [err.message]);
    }
  };

  const getMethodByType = (type) => methods.find(m => m.method_type === type);
  const ordered = METHOD_ORDER.map(getMethodByType).filter(Boolean);

  const renderLoading = (text) => (
    <div className="payment-methods-loading">
      <div className="payment-methods-loading-spinner" />
      <p className="payment-methods-loading-text">{text}</p>
    </div>
  );

  return (
    <div className="payment-methods-page app-pay-page">
      <div className="payment-methods-container app-pay-container">
        <PageHeader
          icon="creditCard"
          title="Configuración de Métodos de Pago"
          subtitle="Configura los métodos de pago y recibe pagos de tus clientes desde la App."
        />

        <nav className="app-pay-tabs" role="tablist" aria-label="Secciones de métodos de pago">
          {TABS.map(item => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              className={`app-pay-tabs__item ${tab === item.value ? 'is-active' : ''}`}
              onClick={() => goTo(item.value)}
            >
              <UiIcon name={item.icon} size={18} />
              <span>{item.label}</span>
              {item.value === 'registro' && pending > 0 && (
                <span className="app-pay-tabs__badge" title="Pagos por verificar">{pending > 99 ? '99+' : pending}</span>
              )}
            </button>
          ))}
        </nav>

        {error && (tab === 'metodos' || tab === 'cuentas') && (
          <div className="payment-methods-error">
            <UiIcon name="alert" size={20} />
            <span>{error}</span>
          </div>
        )}

        {tab === 'metodos' && (
          loading && methods.length === 0 ? renderLoading('Cargando métodos de pago...') : (
            <>
              <p className="app-pay-tab-intro">
                Activa los métodos que aceptas en la atención y la entrega de pedidos. Para que el cliente pague desde su App,
                configúralo en <button type="button" className="app-pay-link" onClick={() => goTo('app')}>Pago en la App del Cliente</button>.
              </p>
              <div className="payment-methods-grid">
                {ordered.map(method => (
                  <PaymentMethodCard
                    key={method.id}
                    method={method}
                    displayName={METHOD_DISPLAY_NAMES[method.method_type]}
                    icon={<PaymentBrandIcon method={method.method_type} size="lg" className="app-pay-card-brand" />}
                    color="transparent"
                    onToggle={(active) => handleToggle(method, active)}
                    loading={loading}
                  >
                    <MethodSummary method={method} onEdit={() => editAccounts(method.method_type)} />
                  </PaymentMethodCard>
                ))}
              </div>
            </>
          )
        )}

        {tab === 'app' && (
          <AppPaymentSettingsTab onEditAccounts={editAccounts} onOpenRegistry={() => goTo('registro')} />
        )}

        {tab === 'cuentas' && (
          loading && methods.length === 0 ? renderLoading('Cargando cuentas y QR...') : (
            <div className="app-pay-accounts">
              {['YAPE', 'PLIN'].map(type => {
                const method = getMethodByType(type);
                if (!method) return null;
                return (
                  <section
                    key={type}
                    ref={(node) => { sectionRefs.current[type] = node; }}
                    className={`app-pay-accounts__card ${focusParam === type ? 'is-focused' : ''}`}
                  >
                    <header className="app-pay-accounts__head">
                      <PaymentBrandIcon method={type} size="md" />
                      <div>
                        <h2>{METHOD_DISPLAY_NAMES[type]}</h2>
                        <p>Número, titular y código QR que verá el cliente al pagar.</p>
                      </div>
                    </header>
                    <MobileWalletConfig
                      method={method}
                      onUpdate={(data) => run(
                        () => updateMobileWallet(method.id, { phone_number: data.phone_number, holder_name: data.holder_name }),
                        `Datos de ${METHOD_DISPLAY_NAMES[type]} actualizados`,
                        'No se pudo actualizar la configuración'
                      )}
                      onUploadQr={(file) => run(
                        () => uploadQrImage(method.id, file),
                        `QR de ${METHOD_DISPLAY_NAMES[type]} actualizado`,
                        'No se pudo subir la imagen'
                      )}
                      loading={loading}
                    />
                  </section>
                );
              })}

              {getMethodByType('TRANSFERENCIA') && (() => {
                const transfer = getMethodByType('TRANSFERENCIA');
                return (
                  <section
                    ref={(node) => { sectionRefs.current.TRANSFERENCIA = node; }}
                    className={`app-pay-accounts__card app-pay-accounts__card--wide ${focusParam === 'TRANSFERENCIA' ? 'is-focused' : ''}`}
                  >
                    <header className="app-pay-accounts__head">
                      <PaymentBrandIcon method="TRANSFERENCIA" size="md" />
                      <div>
                        <h2>Transferencia Bancaria</h2>
                        <p>Cuentas y titulares de Aló Ganagas para recibir transferencias.</p>
                      </div>
                    </header>
                    <BankAccountsConfig
                      accounts={transfer.bank_accounts || []}
                      onAdd={(data) => run(() => createBankAccount(transfer.id, data), 'Cuenta bancaria agregada', 'No se pudo agregar la cuenta bancaria', true)}
                      onEdit={(id, data) => run(() => updateBankAccount(id, data), 'Cuenta bancaria actualizada', 'No se pudo actualizar la cuenta bancaria', true)}
                      onDelete={(id) => run(() => deleteBankAccount(id), 'Cuenta bancaria eliminada', 'No se pudo eliminar la cuenta bancaria', true)}
                      loading={loading}
                    />
                  </section>
                );
              })()}
            </div>
          )
        )}

        {tab === 'registro' && <AppPaymentRegistryTab onPendingChange={setPending} />}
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

export default PaymentMethodsPage;
