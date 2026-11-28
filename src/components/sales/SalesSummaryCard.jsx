import { StatCard, StatGrid, UiIcon } from '../ui';
import { formatCurrency, formatUnits, pluralize } from '../../utils/formatters';
import '../../styles/components/salesHistory.css';

/**
 * Tarjetas del historial de ventas. Todas se recalculan con los filtros:
 *  1-3. Unidades, compras y monto de los pedidos filtrados (por cliente, fechas y estados).
 *  4-5. Con filtro de producto / tipo de venta: unidades y monto solo de lo filtrado.
 *       Sin ese filtro: pedidos cancelados y ticket promedio.
 *
 * @param {object} stats          Respuesta de /sales/stats
 * @param {boolean} hasCustomer   Hay un cliente seleccionado (cambia los textos a "compras")
 * @param {string} lineFilterText Descripción del filtro de producto / tipo (p. ej. "PROGAS NORMAL")
 * @param {string} lineFilterKind 'product' | 'type'
 */
export const SalesSummaryCard = ({
  stats,
  loading = false,
  hasCustomer = false,
  lineFilterText = '',
  lineFilterTitle = '',
  lineFilterKind = 'product'
}) => {
  const s = stats || {
    units: 0,
    orders_count: 0,
    amount: 0,
    average: 0,
    cancelled_orders: 0,
    scope: 'DELIVERED',
    filtered: { units: 0, amount: 0, orders: 0 }
  };
  const isLoading = loading && !stats;
  const scopeLabel = s.scope === 'DELIVERED' ? '(realizadas)' : '(según estado filtrado)';
  const hasLineFilter = Boolean(lineFilterText);

  return (
    <StatGrid className="sales-stats">
      <StatCard
        tone="blue"
        icon="box"
        label="Total de productos"
        sublabel={hasCustomer ? 'comprados' : 'vendidos'}
        value={formatUnits(s.units)}
        valueAddon={<UiIcon name="checkCircle" size={20} />}
        loading={isLoading}
      />

      <StatCard
        tone="green"
        icon="cart"
        label={hasCustomer ? 'Total de compras' : 'Total de ventas'}
        sublabel={scopeLabel}
        value={pluralize(s.orders_count, 'pedido')}
        loading={isLoading}
      />

      <StatCard
        tone="sky"
        icon="cash"
        label={hasCustomer ? 'Total gastado' : 'Total vendido'}
        sublabel={s.scope === 'DELIVERED' ? undefined : '(según estado filtrado)'}
        value={formatCurrency(s.amount)}
        loading={isLoading}
      />

      {hasLineFilter ? (
        <>
          <StatCard
            tone="violet"
            icon={lineFilterKind === 'type' ? 'tag' : 'box'}
            label={lineFilterKind === 'type' ? 'Tipo de venta' : 'Producto filtrado'}
            sublabel={<strong>{lineFilterText}</strong>}
            title={lineFilterTitle || lineFilterText}
            value={formatUnits(s.filtered.units)}
            caption={`(en ${pluralize(s.filtered.orders, 'pedido')})`}
            loading={isLoading}
          />
          <StatCard
            tone="purple"
            icon="coins"
            label={lineFilterKind === 'type' ? 'Total por tipo' : 'Total por producto'}
            sublabel={<strong>{lineFilterText}</strong>}
            title={lineFilterTitle || lineFilterText}
            value={formatCurrency(s.filtered.amount)}
            loading={isLoading}
          />
        </>
      ) : (
        <>
          <StatCard
            tone="red"
            icon="xCircle"
            label="Pedidos cancelados"
            sublabel="no entregados"
            value={pluralize(s.cancelled_orders, 'pedido')}
            loading={isLoading}
          />
          <StatCard
            tone="purple"
            icon="coins"
            label={hasCustomer ? 'Promedio por compra' : 'Promedio por venta'}
            sublabel="ticket promedio"
            value={formatCurrency(s.average)}
            loading={isLoading}
          />
        </>
      )}
    </StatGrid>
  );
};

export default SalesSummaryCard;
