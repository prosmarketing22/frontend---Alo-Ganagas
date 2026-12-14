import { useState } from 'react';
import { getUploadUrl } from '../../../config/api.config';
import { OrderIcon } from '../order/OrderIcons';
import { FilePreviewModal } from '../../common/FilePreviewModal';
import { VoucherAttachField } from '../../payments/VoucherAttachField';
import { formatMoney } from '../../../utils/orderFlow';
import { ACCOUNT_TYPE_LABELS } from '../../../utils/appPaymentLabels';
import './AppPayParts.css';

/**
 * Piezas del pago desde la App del cliente, compartidas por "Hacer Pedido"
 * (paso Datos de Entrega) y "Pagar mi pedido": datos de cobro de Aló Ganagas
 * del método elegido y el comprobante (captura y/o N° de operación).
 */

export const APP_PAY_METHOD_TITLES = {
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia Bancaria'
};

export const emptyPayProof = () => ({ voucher: null, operation: '', payer: '', note: '', account: null });

/** Transferencia con una sola cuenta: se toma sola */
export const effectivePayAccount = (proof, option) => {
  const accounts = option?.bank_accounts || [];
  if (proof?.account && accounts.some(a => Number(a.id) === Number(proof.account))) return proof.account;
  return accounts.length === 1 ? accounts[0].id : null;
};

/** Mensaje de lo que falta para enviar el pago, o null si está completo */
export const validatePayProof = (proof, method, option, { hasPreviousVoucher = false } = {}) => {
  if (!proof.voucher && !proof.operation.trim() && !hasPreviousVoucher) {
    return 'Adjunta la captura de tu pago o escribe el número de operación.';
  }
  if (method === 'TRANSFERENCIA' && (option?.bank_accounts?.length || 0) > 1 && !effectivePayAccount(proof, option)) {
    return 'Marca la cuenta a la que transferiste.';
  }
  return null;
};

export const PayCopyButton = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  if (!value || !navigator.clipboard) return null;
  return (
    <button
      type="button"
      className="pyo-copy"
      onClick={() => navigator.clipboard.writeText(String(value)).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }).catch(() => {})}
      aria-label={`Copiar ${label}`}
    >
      <OrderIcon name={copied ? 'check' : 'copy'} size={15} strokeWidth={2.2} />
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  );
};

const WalletDestination = ({ method, wallet, amount, onZoom }) => {
  const [qrFailed, setQrFailed] = useState(false);
  const qrUrl = wallet?.qr_image_path && !qrFailed ? getUploadUrl(wallet.qr_image_path) : null;
  const phone = String(wallet?.phone_number || '');
  return (
    <div className={`pyo-dest pyo-dest--${method.toLowerCase()}`}>
      {qrUrl && (
        <button type="button" className="pyo-dest__qr" onClick={onZoom} aria-label="Ver QR en grande">
          <img src={qrUrl} alt={`QR de ${APP_PAY_METHOD_TITLES[method]} de Aló Ganagas`} onError={() => setQrFailed(true)} />
          <span><OrderIcon name="search" size={13} /> Ampliar</span>
        </button>
      )}
      <div className="pyo-dest__data">
        <span className="pyo-dest__label">Número de celular</span>
        <div className="pyo-dest__line">
          <strong className="pyo-dest__phone">{phone.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}</strong>
          <PayCopyButton value={phone} label="número" />
        </div>
        {wallet?.holder_name && (
          <>
            <span className="pyo-dest__label">A nombre de</span>
            <strong className="pyo-dest__holder">{wallet.holder_name}</strong>
          </>
        )}
        <span className="pyo-dest__label">Monto exacto</span>
        <div className="pyo-dest__line">
          <strong className="pyo-dest__amount">{formatMoney(amount)}</strong>
          <PayCopyButton value={Number(amount).toFixed(2)} label="monto" />
        </div>
      </div>
    </div>
  );
};

const BankDestination = ({ accounts, selected, onSelect, name }) => (
  <div className="pyo-banks" role="radiogroup" aria-label="Cuenta a la que transferiste">
    {accounts.map(account => {
      const active = Number(selected) === Number(account.id);
      return (
        <label key={account.id} className={`pyo-bank ${active ? 'is-selected' : ''}`}>
          {accounts.length > 1 && (
            <input type="radio" name={name} checked={active} onChange={() => onSelect(account.id)} />
          )}
          <div className="pyo-bank__body">
            <div className="pyo-bank__head">
              <strong>{account.bank_name}</strong>
              <span>{ACCOUNT_TYPE_LABELS[account.account_type] || account.account_type}</span>
            </div>
            <div className="pyo-bank__line">
              <span>Cuenta: <b>{account.account_number}</b></span>
              <PayCopyButton value={account.account_number} label="número de cuenta" />
            </div>
            {account.cci_number && (
              <div className="pyo-bank__line">
                <span>CCI: <b>{account.cci_number}</b></span>
                <PayCopyButton value={account.cci_number} label="CCI" />
              </div>
            )}
            {account.holder_name && <small>Titular: {account.holder_name}</small>}
          </div>
        </label>
      );
    })}
  </div>
);

/**
 * Datos de Aló Ganagas para pagar con el método elegido (QR, número y titular, o
 * cuentas bancarias) y el monto exacto. El QR se amplía en FilePreviewModal (APK).
 */
export const PaymentDestination = ({ method, option, amount, proof, onProofChange, radioName = 'pyo-bank' }) => {
  const [zoom, setZoom] = useState(false);
  const title = APP_PAY_METHOD_TITLES[method] || option?.label || method;
  const wallet = option?.wallet;
  const accounts = option?.bank_accounts || [];

  if (method === 'TRANSFERENCIA') {
    return (
      <div className="pyo-destination">
        <p className="pyo-destination__hint">
          Transfiere <b>{formatMoney(amount)}</b> desde tu banca móvil a {accounts.length > 1 ? 'una de estas cuentas y marca a cuál transferiste' : 'esta cuenta'}.
        </p>
        <BankDestination
          accounts={accounts}
          selected={effectivePayAccount(proof, option)}
          onSelect={(id) => onProofChange({ account: id })}
          name={radioName}
        />
      </div>
    );
  }

  return (
    <div className="pyo-destination">
      <p className="pyo-destination__hint">
        Abre tu app de {title} y paga <b>{formatMoney(amount)}</b> al número o escaneando el QR.
        Si pagas desde este mismo celular, copia el número.
      </p>
      <WalletDestination method={method} wallet={wallet} amount={amount} onZoom={() => setZoom(true)} />
      {zoom && wallet?.qr_image_path && (
        <FilePreviewModal
          isOpen={zoom}
          onClose={() => setZoom(false)}
          fileUrl={getUploadUrl(wallet.qr_image_path)}
          fileName={wallet.qr_image_path.split('/').pop()}
          title={`QR de ${title}`}
          description={`Aló Ganagas · ${formatMoney(amount)}`}
        />
      )}
    </div>
  );
};

/** Captura del pago y/o N° de operación (uno de los dos es obligatorio) */
export const PaymentProofFields = ({ proof, onChange, disabled = false, error = null, previousVoucher = false, showNote = true }) => (
  <div className="pyo-proof">
    <VoucherAttachField
      label="Captura o voucher del pago"
      file={proof.voucher}
      onChange={(file) => onChange({ voucher: file })}
      hint={previousVoucher && !proof.voucher
        ? 'Ya tenemos la captura que enviaste antes. Adjunta otra solo si la corriges.'
        : 'Que se vean el monto, la fecha y el N° de operación.'}
      disabled={disabled}
    />

    <label className="pyo-field">
      <span>N° de operación {proof.voucher || previousVoucher ? <small>(opcional)</small> : <em>*</em>}</span>
      <input
        type="text"
        inputMode="text"
        value={proof.operation}
        maxLength={40}
        onChange={(e) => onChange({ operation: e.target.value })}
        placeholder="Ej. 01234567"
        disabled={disabled}
        aria-invalid={Boolean(error)}
      />
    </label>

    <label className="pyo-field">
      <span>¿A nombre de quién salió el pago? <small>(opcional)</small></span>
      <input
        type="text"
        value={proof.payer}
        maxLength={120}
        onChange={(e) => onChange({ payer: e.target.value })}
        placeholder="Si pagó otra persona, escribe su nombre"
        disabled={disabled}
      />
    </label>

    {showNote && (
      <label className="pyo-field">
        <span>Nota <small>(opcional)</small></span>
        <input
          type="text"
          value={proof.note}
          maxLength={300}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="Algo que debamos saber"
          disabled={disabled}
        />
      </label>
    )}

    {error && <span className="pyo-proof__error" role="alert"><OrderIcon name="alert" size={15} /> {error}</span>}
  </div>
);

/** Arma lo que se envía a POST /app-payments/client/orders/:id/pay */
export const buildPayPayload = (method, proof, option) => ({
  payment_method: method,
  voucher: proof.voucher,
  operation_number: proof.operation.trim(),
  payer_name: proof.payer.trim(),
  customer_note: proof.note.trim(),
  bank_account_id: method === 'TRANSFERENCIA' ? effectivePayAccount(proof, option) : null
});
