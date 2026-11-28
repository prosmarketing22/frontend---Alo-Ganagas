import { Link } from 'react-router-dom';
import { PaymentBehaviorBadge } from '../PaymentBehaviorBadge';
import { CustomerAddress } from '../../common/CustomerIdentity';
import {
  HabitualProductCard,
  LastPurchaseStrip,
  LastPurchaseDetail,
  HabitualProductsList,
  NoPurchaseHistory,
  PurchaseRhythmBadge
} from '../PurchaseHabits';
import { PAYMENT_METHOD_LABELS } from '../../../utils/customerProfile';
import {
  CUSTOMER_TYPE_LABELS,
  LOYALTY_LABELS,
  ROLE_LABELS,
  HISTORY_ACTIONS,
  describeRegistrar,
  formatCurrency,
  formatDate,
  formatDay,
  formatTime
} from '../../../utils/customerProfile';

const Field = ({ label, children, icon }) => (
  <div className="cd-field">
    <span className="cd-field-label">{icon && <span aria-hidden="true">{icon} </span>}{label}</span>
    <span className="cd-field-value">{children ?? <span className="cp-muted">—</span>}</span>
  </div>
);

/**
 * Pestaña "Información General": comercial y de pago, registro, contacto y actividad.
 */
export const CustomerGeneralTab = ({ profile }) => {
  const { customer, registration, last_update: lastUpdate, credit, orders, wallet, loans, purchases } = profile;
  const isCredit = credit.payment_condition === 'CREDITO';

  return (
    <div className="cd-grid cd-grid--2">
      <section className="cd-card">
        <h3 className="cd-card-title">💳 Información Comercial y de Pago</h3>
        <div className="cd-fields">
          <Field label="Condición de pago">
            <span className={`cp-condition cp-condition--${isCredit ? 'credit' : 'cash'}`}>{isCredit ? 'Crédito' : 'Contado'}</span>
          </Field>
          <Field label="Comportamiento de pago"><PaymentBehaviorBadge behavior={credit.payment_behavior} /></Field>
          <Field label="Límite de crédito">{isCredit ? formatCurrency(credit.credit_limit) : 'No aplica'}</Field>
          <Field label="Días de crédito autorizados">{isCredit ? `${credit.credit_days} días` : 'No aplica'}</Field>
          <Field label="Deuda actual">
            <span className={credit.pending_debt > 0 ? 'cp-debt' : 'cp-debt cp-debt--zero'}>{formatCurrency(credit.pending_debt)}</span>
            {credit.overdue_debt > 0 && <span className="cp-cell-sub cp-cell-sub--danger">Vencido {formatCurrency(credit.overdue_debt)}</span>}
          </Field>
        </div>
      </section>

      <section className="cd-card">
        <h3 className="cd-card-title">🗓️ Información de Registro</h3>
        <div className="cd-fields">
          <Field label="Fecha de registro" icon="📅">{formatDate(registration.date)}</Field>
          <Field label="Hora" icon="🕒">{formatTime(registration.date)}</Field>
          <Field label="Registrado por" icon="👤">{describeRegistrar(registration.user_name, registration.role)}</Field>
          <Field label="Última actualización" icon="📅">
            {lastUpdate ? `${formatDate(lastUpdate.date)} ${formatTime(lastUpdate.date)}` : null}
            {lastUpdate && <span className="cp-cell-sub">{HISTORY_ACTIONS[lastUpdate.action]?.label}</span>}
          </Field>
          <Field label="Actualizado por" icon="👤">
            {lastUpdate
              ? (lastUpdate.user_name
                ? `${lastUpdate.user_name} – ${ROLE_LABELS[lastUpdate.role] || lastUpdate.role || ''}`
                : (lastUpdate.role === 'CLIENTE' ? 'El cliente (app)' : 'Sistema'))
              : null}
          </Field>
        </div>
      </section>

      <section className="cd-card">
        <h3 className="cd-card-title">📇 Datos de Contacto</h3>
        <div className="cd-fields">
          <Field label="Dirección">
            <CustomerAddress address={customer.address} district={customer.district} fallback="Sin dirección" clamp={false} />
          </Field>
          <Field label="Referencia">{customer.reference}</Field>
          <Field label="DNI / RUC">{customer.dni}</Field>
          <Field label="Tipo de cliente">{CUSTOMER_TYPE_LABELS[customer.customer_type]}</Field>
          <Field label="Teléfono">{customer.phone}</Field>
          <Field label="Email">{customer.email}</Field>
          <Field label="Fecha de nacimiento">{customer.birth_date ? formatDay(customer.birth_date) : null}</Field>
          <Field label="Código de referido"><span className="customers-referral-code">{customer.referral_code}</span></Field>
          <Field label="Referido por">
            {customer.referrer_id
              ? <Link to={`/customers/${customer.referrer_id}`} className="cd-link">{customer.referrer_name}</Link>
              : null}
          </Field>
        </div>
      </section>

      <section className="cd-card">
        <h3 className="cd-card-title">📈 Actividad del Cliente</h3>
        <div className="cd-fields">
          <Field label="Nivel">{LOYALTY_LABELS[customer.loyalty_level]}</Field>
          <Field label="Pedidos entregados">{orders.delivered_orders}</Field>
          <Field label="Total comprado">{formatCurrency(orders.total_spent)}</Field>
          <Field label="Ticket promedio">{formatCurrency(orders.avg_ticket)}</Field>
          <Field label="Pedidos en curso">{orders.open_orders}</Field>
          <Field label="Primera compra">{orders.first_order_date ? formatDate(orders.first_order_date) : null}</Field>
          <Field label="Última compra">{orders.last_order_date ? formatDate(orders.last_order_date) : null}</Field>
          <Field label="Saldo Ganagas">{formatCurrency(wallet.balance)}</Field>
          <Field label="Envases prestados pendientes">{loans.pending_containers}</Field>
          <Field label="Referidos activos">{customer.total_referrals}</Field>
        </div>
      </section>

      {purchases && (
        <section className="cd-card cd-card--span">
          <h3 className="cd-card-title">⛽ Hábitos de Compra de Gas</h3>
          <p className="cd-card-subtitle">
            Solo pedidos de gas entregados. Sirve para estimar cada cuánto se le termina el gas al cliente.
          </p>
          {purchases.has_history ? (
            <div className="cd-habits">
              <div className="cd-habits__main">
                <HabitualProductCard habitual={purchases.habitual} atRisk={credit.payment_behavior === 'RIESGO'} />
                <LastPurchaseStrip purchases={purchases} />
                <div className="cd-fields">
                  <Field label="Promedio entre compras">
                    {purchases.frequency.avg_days ? `${purchases.frequency.avg_days} días` : 'Necesita 2 compras o más'}
                  </Field>
                  <Field label="Intervalo más corto / largo">
                    {purchases.frequency.min_days !== null && purchases.frequency.avg_days
                      ? `${purchases.frequency.min_days} / ${purchases.frequency.max_days} días`
                      : null}
                  </Field>
                  <Field label="Próxima compra estimada">
                    {purchases.frequency.next_purchase_date ? formatDay(purchases.frequency.next_purchase_date) : null}
                  </Field>
                  <Field label="Ritmo actual"><PurchaseRhythmBadge status={purchases.frequency.status} /></Field>
                  <Field label="Compras de gas">{purchases.total_orders} pedido(s) · {purchases.total_units} balón(es)</Field>
                  <Field label="Primera compra de gas">{formatDay(purchases.first_purchase_date)}</Field>
                </div>
              </div>
              <div className="cd-habits__side">
                <HabitualProductsList products={purchases.products} excludeId={purchases.habitual?.product_id} />
                <LastPurchaseDetail lastPurchase={purchases.last_purchase} paymentLabels={PAYMENT_METHOD_LABELS} />
              </div>
            </div>
          ) : (
            <NoPurchaseHistory />
          )}
        </section>
      )}
    </div>
  );
};
