import { KpiCard, KpiGrid, SmartTooltip, UiIcon } from '../ui';
import { formatCurrency, formatQuantity, pluralize } from '../../utils/formatters';
import { formatMargin } from '../../utils/profitLabels';

const Hint = ({ children, label }) => (
  <SmartTooltip ariaLabel={label} maxWidth={300} content={<span className="profit-hint">{children}</span>}>
    <UiIcon name="infoOutline" size={12} />
  </SmartTooltip>
);

const profitTone = (value) => (Number(value) < 0 ? 'red' : null);

/**
 * Tarjetas del reporte (2 filas × 4, como en 2.png):
 * Ventas · Costo · Utilidad bruta · Bonos Ganagas otorgados
 * Descuentos · Otros costos y gastos · Utilidad después de bonos · Margen real
 */
export const ProfitSummaryCards = ({ summary, loading = false, bonusFilterLabel }) => {
  const s = summary || {};
  const b = s.breakdown || {};
  const isLoading = loading && !summary;
  const hasNetSales = Number(s.net_sales) > 0;

  return (
    <KpiGrid className="profit-kpis">
      <KpiCard
        tone="blue"
        icon="dollar"
        label="Ventas totales"
        value={formatCurrency(s.sales)}
        caption={pluralize(s.order_count || 0, 'pedido')}
        loading={isLoading}
        hint={(
          <Hint label="Cómo se calculan las ventas">
            Precio de venta real de los productos en pedidos <strong>entregados</strong> del período
            (incluye precios especiales). Los cancelados y eliminados no se cuentan.
            {Number(s.container_sales) > 0 && (
              <> La venta de envases ({formatCurrency(s.container_sales)}) no se incluye porque no tiene costo registrado.</>
            )}
          </Hint>
        )}
      />

      <KpiCard
        tone="orange"
        icon="box"
        label="Costo total"
        value={formatCurrency(s.cost)}
        caption={`${formatQuantity(s.units || 0)} unidades`}
        loading={isLoading}
        hint={(
          <Hint label="Cómo se calcula el costo">
            Costo de compra registrado en cada venta × cantidad vendida.
          </Hint>
        )}
      />

      <KpiCard
        tone="green"
        icon="trend"
        label="Utilidad bruta"
        value={formatCurrency(s.gross_profit)}
        valueTone={profitTone(s.gross_profit) || 'green'}
        caption="Antes de bonos y otros costos"
        loading={isLoading}
        hint={(
          <Hint label="Fórmula de la utilidad bruta">
            Ventas netas ({formatCurrency(s.net_sales)}) − costo de los productos vendidos.
            Ventas netas = ventas − descuentos directos.
          </Hint>
        )}
      />

      <KpiCard
        tone="purple"
        icon="gift"
        label="Bonos Ganagas otorgados"
        value={formatCurrency(s.bonus)}
        valueTone="purple"
        caption={bonusFilterLabel ? `Solo: ${bonusFilterLabel}` : 'Compras, referidos, fidelidad, etc.'}
        loading={isLoading}
        hint={(
          <Hint label="Cómo se calculan los bonos">
            Recompensas registradas en la Billetera Ganagas, reconocidas al <strong>otorgarse</strong>:
            {' '}{formatCurrency(b.order_bonus)} generados por las ventas del período
            {Number(b.unattributed_bonus) !== 0 && (
              <> y {formatCurrency(b.unattributed_bonus)} sin pedido asociado (cumpleaños, ajustes, promociones)</>
            )}.
            El saldo que los clientes canjean después no se vuelve a descontar.
          </Hint>
        )}
      />

      <KpiCard
        tone="pink"
        icon="receipt"
        label="Descuentos aplicados"
        value={formatCurrency(s.discount)}
        caption="Descuentos directos en pedidos"
        loading={isLoading}
        hint={(
          <Hint label="Qué son los descuentos">
            Descuentos registrados en los pedidos entregados
            ({pluralize(s.orders_with_discount || 0, 'pedido')}). El canje de saldo Ganagas no es un
            descuento: su costo ya está en los bonos otorgados.
          </Hint>
        )}
      />

      <KpiCard
        tone="teal"
        icon="settings"
        label="Otros costos y gastos"
        value={formatCurrency(s.other_costs)}
        caption={s.other_costs > 0
          ? `Variables ${formatCurrency(s.variable_cost)} · Operativos ${formatCurrency(s.operating_cost)}`
          : 'Operativos y variables'}
        loading={isLoading}
        hint={(
          <Hint label="Cómo se reparten los gastos">
            Gastos registrados en la caja de cada repartidor, repartidos en partes iguales entre los
            pedidos entregados mientras esa caja estuvo abierta. La categoría del gasto define si es
            costo variable u operativo.
            {Number(b.unallocated_variable_cost) + Number(b.unallocated_operating_cost) > 0 && (
              <> Incluye {formatCurrency(Number(b.unallocated_variable_cost) + Number(b.unallocated_operating_cost))} de cajas sin pedidos entregados.</>
            )}
          </Hint>
        )}
      />

      <KpiCard
        tone="blue"
        icon="chartColumns"
        label="Utilidad después de bonos"
        value={formatCurrency(s.profit)}
        valueTone={profitTone(s.profit) || 'blue'}
        caption="Después de bonos, descuentos y otros costos"
        highlight
        loading={isLoading}
        hint={(
          <Hint label="Fórmula de la utilidad después de bonos">
            Ventas netas − costo de productos − bonos otorgados − otros costos y gastos.
          </Hint>
        )}
      />

      <KpiCard
        tone="violet"
        icon="pieChart"
        label="Margen de utilidad real"
        value={formatMargin(s.margin)}
        valueTone={Number(s.margin) < 0 ? 'red' : 'purple'}
        caption={hasNetSales ? 'Sobre ventas netas' : 'Sin ventas netas en el período'}
        loading={isLoading}
        hint={(
          <Hint label="Fórmula del margen">
            (Utilidad después de bonos ÷ ventas netas) × 100. Si no hay ventas netas se muestra como
            no disponible.
          </Hint>
        )}
      />
    </KpiGrid>
  );
};

export default ProfitSummaryCards;
