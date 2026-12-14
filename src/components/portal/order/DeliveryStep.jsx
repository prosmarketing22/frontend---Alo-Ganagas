import { useState } from 'react';
import { OrderIcon } from './OrderIcons';
import { SchedulePicker } from '../SchedulePicker';
import { BASE_URL } from '../../../config/api.config';
import { describeNextOpen, formatScheduleLabel } from '../../../utils/businessHours';
import { formatMoney, paymentMethodLabel, round2 } from '../../../utils/orderFlow';
import { PaymentBrandIcon } from '../../common/PaymentBrandIcon';
import { APP_PAY_METHOD_TITLES, PaymentDestination, PaymentProofFields } from '../payment/AppPayParts';

const CopyButton = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  if (!value || !navigator.clipboard) return null;
  return (
    <button
      type="button"
      className="of-copy"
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

/** Datos reales del método elegido (número Yape/Plin, QR, cuentas bancarias). */
const PaymentInfo = ({ method }) => {
  if (!method) return null;
  const { method_type: type, wallet_config: wallet, bank_accounts: accounts } = method;

  if (type === 'EFECTIVO') {
    return <p className="of-payinfo of-payinfo--plain">Pagas en efectivo al recibir tu pedido.</p>;
  }
  if ((type === 'YAPE' || type === 'PLIN') && wallet) {
    return (
      <div className="of-payinfo">
        {wallet.qr_image_path && (
          <img
            className="of-payinfo__qr"
            src={`${BASE_URL}${wallet.qr_image_path}`}
            alt={`QR de ${paymentMethodLabel(type)}`}
            loading="lazy"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        )}
        <div className="of-payinfo__text">
          <span>{paymentMethodLabel(type)} al número</span>
          <strong>{wallet.phone_number}</strong>
          {wallet.holder_name && <small>A nombre de {wallet.holder_name}</small>}
          <CopyButton value={wallet.phone_number} label="número" />
        </div>
      </div>
    );
  }
  if (type === 'TRANSFERENCIA' && Array.isArray(accounts) && accounts.length > 0) {
    return (
      <div className="of-payinfo of-payinfo--banks">
        {accounts.map(account => (
          <div key={account.id} className="of-bank">
            <strong>{account.bank_name}</strong>
            <span>Cuenta {String(account.account_type || '').toLowerCase()}: {account.account_number} <CopyButton value={account.account_number} label="cuenta" /></span>
            {account.cci_number && <span>CCI: {account.cci_number} <CopyButton value={account.cci_number} label="CCI" /></span>}
            {account.holder_name && <small>Titular: {account.holder_name}</small>}
          </div>
        ))}
      </div>
    );
  }
  if (type === 'VALE_FISE') {
    return <p className="of-payinfo of-payinfo--plain">Entrega tu vale FISE al repartidor cuando recibas tu pedido.</p>;
  }
  return null;
};

/**
 * Pago desde la App al hacer el pedido (Yape, Plin o transferencia habilitados por Gerencia):
 * el cliente ve los datos del método elegido, paga y adjunta su comprobante, que se envía
 * al confirmar el pedido. También puede elegir pagar al recibirlo.
 */
const PayNowChooser = ({ option, amount, timing, proof, onTiming, onProof, error, laterInfo }) => {
  const method = option.method_type;
  const title = APP_PAY_METHOD_TITLES[method] || option.label;
  return (
    <div className={`pyo-paynow ${error ? 'is-error' : ''}`}>
      <div className="pyo-timing" role="radiogroup" aria-label="¿Cuándo pagas?">
        <button
          type="button"
          role="radio"
          aria-checked={timing === 'now'}
          className={`pyo-timing__opt ${timing === 'now' ? 'is-active' : ''}`}
          onClick={() => onTiming('now')}
        >
          <OrderIcon name="bolt" size={20} />
          <span><strong>Pagar ahora</strong><small>Desde tu celular</small></span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={timing === 'later'}
          className={`pyo-timing__opt ${timing === 'later' ? 'is-active' : ''}`}
          onClick={() => onTiming('later')}
        >
          <OrderIcon name="truck" size={20} />
          <span><strong>Al recibir</strong><small>Cuando llegue tu pedido</small></span>
        </button>
      </div>

      {timing === 'now' ? (
        <div className="pyo-paynow__box">
          <p className="pyo-paynow__title">
            <PaymentBrandIcon method={method} size="sm" /> Paga con {title} <b>{formatMoney(amount)}</b>
          </p>
          <PaymentDestination
            method={method}
            option={option}
            amount={amount}
            proof={proof}
            onProofChange={onProof}
            radioName="of-pay-bank"
          />
          <p className="pyo-paynow__subtitle">Después de pagar, envíanos tu comprobante</p>
          <PaymentProofFields proof={proof} onChange={onProof} error={error} showNote={false} />
          <p className="pyo-note">
            <OrderIcon name="info" size={16} /> Lo enviaremos junto con tu pedido. Tu pedido figurará como pagado cuando confirmemos que el dinero ingresó a nuestra cuenta.
          </p>
        </div>
      ) : (
        <>
          {laterInfo}
          <p className="pyo-note"><OrderIcon name="info" size={16} /> Si luego prefieres pagar desde la App, podrás hacerlo en el detalle de tu pedido.</p>
        </>
      )}
    </div>
  );
};

/**
 * Tarjeta "Usar mi saldo GANAGAS" con la regla del saldo mínimo configurado.
 */
const GanagasCard = ({ balance, minimum, pendingDebt, checked, onToggle, discount, subtotal }) => {
  if (!(balance > 0)) return null;
  const missing = round2(minimum - balance);
  const blockedByDebt = pendingDebt > 0;
  const enabled = balance >= minimum && !blockedByDebt;

  return (
    <label className={`of-ganagas ${enabled ? '' : 'is-disabled'} ${checked ? 'is-checked' : ''}`}>
      <input type="checkbox" checked={checked} disabled={!enabled} onChange={(e) => onToggle(e.target.checked)} />
      <span className="of-ganagas__box" aria-hidden="true"><OrderIcon name="check" size={16} strokeWidth={3} /></span>
      <span className="of-ganagas__text">
        <strong>Usar mi saldo GANAGAS</strong>
        <span>Saldo disponible: {formatMoney(balance)}</span>
        {!enabled && !blockedByDebt && (
          <small>Te faltan {formatMoney(missing)} para poder utilizarlo como descuento (mínimo {formatMoney(minimum)}).</small>
        )}
        {blockedByDebt && (
          <small>No puedes usar tu saldo mientras tengas una deuda pendiente de {formatMoney(pendingDebt)}.</small>
        )}
        {enabled && checked && (
          <small className="is-ok">
            Descuento: - {formatMoney(discount)} · Te quedará {formatMoney(round2(balance - discount))}
            {discount < balance && discount === subtotal ? ' (tu saldo cubre todo el pedido)' : ''}
          </small>
        )}
      </span>
      <OrderIcon name="gift" size={30} className="of-ganagas__gift" />
    </label>
  );
};

export const DeliveryStep = ({
  form,
  onChange,
  registered,
  attention,
  settings,
  nowMs,
  scheduleError,
  paymentMethods,
  appPayMethods = [],
  onPayProof,
  ganagas,
  totals,
  errors = {}
}) => {
  const isClosed = Boolean(attention && !attention.isOpen);
  const eta = settings?.delivery_eta;
  const selectedMethod = paymentMethods.find(m => m.method_type === form.paymentMethod);
  // Métodos que Gerencia habilitó para pagar desde la App
  const appOption = appPayMethods.find(m => m.method_type === form.paymentMethod) || null;
  const usingRegistered = form.address === (registered.address || '')
    && form.district === (registered.district || '')
    && form.reference === (registered.reference || '');
  const hasRegistered = Boolean(registered.address);

  return (
    <div className="of-delivery">
      <section className="of-section">
        <div className="of-field">
          <label htmlFor="of-address">Dirección de Entrega <em>*</em></label>
          <input
            id="of-address"
            className={`of-input ${errors.address ? 'is-error' : ''}`}
            value={form.address}
            onChange={(e) => onChange({ address: e.target.value })}
            placeholder="Ej: Jr. Abraham 860"
            autoComplete="street-address"
            maxLength={250}
          />
          {errors.address && <span className="of-field__error">{errors.address}</span>}
        </div>
        <div className="of-field-row">
          <div className="of-field">
            <label htmlFor="of-district">Distrito</label>
            <input
              id="of-district"
              className="of-input"
              value={form.district}
              onChange={(e) => onChange({ district: e.target.value })}
              placeholder="Ej: Jesús Nazareno"
              autoComplete="address-level2"
              maxLength={80}
            />
          </div>
          <div className="of-field">
            <label htmlFor="of-reference">Referencia (opcional)</label>
            <input
              id="of-reference"
              className="of-input"
              value={form.reference}
              onChange={(e) => onChange({ reference: e.target.value })}
              placeholder="Ej: Frente al parque"
              maxLength={200}
            />
          </div>
        </div>
        {hasRegistered && (
          usingRegistered ? (
            <p className="of-hint"><OrderIcon name="pin" size={15} /> Usamos la dirección registrada en tu cuenta.</p>
          ) : (
            <button
              type="button"
              className="of-link-btn of-link-btn--sm"
              onClick={() => onChange({ address: registered.address || '', district: registered.district || '', reference: registered.reference || '' })}
            >
              <OrderIcon name="pin" size={15} /> Usar mi dirección registrada
            </button>
          )
        )}
      </section>

      <section className="of-section">
        <h3 className="of-section__title">Tipo de entrega</h3>
        <div className="of-radios" role="radiogroup" aria-label="Tipo de entrega">
          <button
            type="button"
            role="radio"
            aria-checked={form.mode === 'asap'}
            disabled={isClosed}
            className={`of-radio ${form.mode === 'asap' ? 'is-active' : ''}`}
            onClick={() => onChange({ mode: 'asap' })}
          >
            <span className="of-radio__dot" />
            <span className="of-radio__text">
              <strong>Entrega lo antes posible</strong>
              <span>
                {isClosed
                  ? `No disponible: fuera de horario. ${describeNextOpen(attention.nextOpen) || ''}`.trim()
                  : eta ? `(Tiempo estimado: ${eta.min} - ${eta.max} min)` : 'Hoy, dentro del horario de atención'}
              </span>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={form.mode === 'scheduled'}
            className={`of-radio ${form.mode === 'scheduled' ? 'is-active' : ''}`}
            onClick={() => onChange({ mode: 'scheduled' })}
          >
            <span className="of-radio__dot" />
            <span className="of-radio__text">
              <strong>Programar pedido</strong>
              <span>
                {form.mode === 'scheduled' && form.schedule?.time
                  ? formatScheduleLabel(form.schedule.dateStr, form.schedule.time)
                  : 'Selecciona fecha y hora'}
              </span>
            </span>
          </button>
        </div>
        {form.mode === 'scheduled' && (
          <div className="of-schedule">
            <SchedulePicker
              settings={settings}
              nowMs={nowMs}
              value={form.schedule}
              onChange={(schedule) => onChange({ schedule })}
              error={scheduleError}
            />
          </div>
        )}
      </section>

      <section className="of-section">
        <div className="of-field">
          <label htmlFor="of-payment">Método de Pago</label>
          <div className="of-select">
            <select
              id="of-payment"
              className={`of-input ${errors.paymentMethod ? 'is-error' : ''}`}
              value={form.paymentMethod}
              onChange={(e) => onChange({ paymentMethod: e.target.value })}
            >
              {paymentMethods.map(method => (
                <option key={method.method_type} value={method.method_type}>{paymentMethodLabel(method.method_type)}</option>
              ))}
            </select>
            <OrderIcon name="chevronDown" size={18} className="of-select__chevron" />
          </div>
          {errors.paymentMethod && <span className="of-field__error">{errors.paymentMethod}</span>}
        </div>
        {appOption && totals.total > 0 ? (
          <PayNowChooser
            option={appOption}
            amount={totals.total}
            timing={form.payTiming}
            proof={form.payProof}
            onTiming={(payTiming) => onChange({ payTiming })}
            onProof={onPayProof}
            error={errors.payProof}
            laterInfo={<PaymentInfo method={selectedMethod} />}
          />
        ) : (
          <PaymentInfo method={selectedMethod} />
        )}
      </section>

      <GanagasCard
        balance={ganagas.balance}
        minimum={ganagas.minimum}
        pendingDebt={ganagas.pendingDebt}
        checked={form.useGanagas}
        onToggle={(useGanagas) => onChange({ useGanagas })}
        discount={totals.ganagas}
        subtotal={totals.subtotal}
      />

      <section className="of-section">
        <div className="of-field">
          <label htmlFor="of-notes">Notas adicionales (opcional)</label>
          <textarea
            id="of-notes"
            className="of-input of-textarea"
            value={form.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            placeholder={form.mode === 'scheduled'
              ? 'Ej.: Llamar antes de llegar, dejar en portería, 2do piso…'
              : 'Instrucciones especiales, horario preferido, etc.'}
            rows={3}
            maxLength={400}
          />
        </div>
      </section>
    </div>
  );
};

export default DeliveryStep;
