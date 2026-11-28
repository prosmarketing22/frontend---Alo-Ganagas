import {
  HabitualProductCard,
  LastPurchaseStrip,
  LastPurchaseDetail,
  HabitualProductsList,
  NoPurchaseHistory
} from '../customers/PurchaseHabits';
import {
  BehaviorBanner,
  CreditStats,
  CollectionRiskNotice,
  isCollectionRisk
} from '../customers/PaymentBehaviorPanel';
import { PAYMENT_METHOD_LABELS } from '../../utils/customerProfile';
import './CustomerOrderContext.css';

/**
 * Información del cliente al registrar un pedido (Base / Gerencia):
 * comportamiento de pago, crédito, balón habitual con su precio, última
 * compra y días transcurridos. Es solo referencia: no condiciona el pedido.
 * Se vuelve a consultar cada vez que se selecciona un cliente.
 *
 * @param {Object} state - { loading, data, error } de GET /customers/:id/order-context
 * @param {Function} onAddHabitual - agrega el balón habitual al carrito
 * @param {boolean} habitualAvailable - el balón habitual sigue activo en el catálogo
 */
export const CustomerOrderContext = ({ customerId, state, onAddHabitual, habitualAvailable = false }) => {
  if (state.loading) {
    return (
      <div className="oc-panel oc-panel--loading" aria-busy="true">
        <span className="oc-skeleton oc-skeleton--banner" />
        <span className="oc-skeleton oc-skeleton--row" />
        <span className="oc-skeleton oc-skeleton--card" />
      </div>
    );
  }

  if (state.error || !state.data) {
    return (
      <div className="oc-panel oc-panel--error">
        No se pudo cargar el historial del cliente. Puedes continuar con el pedido.
      </div>
    );
  }

  const { payment_behavior: behavior, risk, credit, purchases } = state.data;
  const atRisk = isCollectionRisk(behavior);

  return (
    <section className="oc-panel" aria-label="Información del cliente">
      <div className="oc-panel__col">
        <BehaviorBanner
          behavior={behavior}
          reason={risk?.reason}
          detailTo={`/customers/${customerId}?tab=credit`}
        />
        <CreditStats
          pendingDebt={credit.pending_debt}
          creditLimit={credit.credit_limit}
          blocked={credit.credit_blocked}
        />
        {atRisk && <CollectionRiskNotice context="order" pendingDebt={credit.pending_debt} />}
      </div>

      <div className="oc-panel__col">
        {purchases.has_history ? (
          <>
            <HabitualProductCard
              habitual={purchases.habitual}
              atRisk={atRisk}
              onAdd={habitualAvailable ? onAddHabitual : undefined}
            />
            <LastPurchaseStrip purchases={purchases} />
          </>
        ) : (
          <NoPurchaseHistory />
        )}
      </div>

      {purchases.has_history && (
        <div className="oc-panel__row">
          <HabitualProductsList products={purchases.products} excludeId={purchases.habitual?.product_id} />
          <LastPurchaseDetail lastPurchase={purchases.last_purchase} paymentLabels={PAYMENT_METHOD_LABELS} />
        </div>
      )}
    </section>
  );
};
