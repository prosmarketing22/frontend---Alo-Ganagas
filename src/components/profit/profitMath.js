/**
 * Misma fórmula que el backend (models/profitReportModel.js#computeMetrics), para
 * agrupar en pantalla (por marca / por tipo) sin volver a consultar.
 *   Ventas netas = ventas − descuentos
 *   Utilidad bruta = ventas netas − costo
 *   Utilidad real = utilidad bruta − bonos − otros costos
 *   Margen = utilidad real ÷ ventas netas × 100 (null si no hay ventas netas)
 */
const round2 = (value) => Math.round(((Number(value) || 0) + Number.EPSILON) * 100) / 100;

export const computeMetrics = (row) => {
  const sales = Number(row.sales) || 0;
  const discount = Number(row.discount) || 0;
  const cost = Number(row.cost) || 0;
  const bonus = Number(row.bonus) || 0;
  const otherCosts = (Number(row.variable_cost) || 0) + (Number(row.operating_cost) || 0);
  const netSales = sales - discount;
  const grossProfit = netSales - cost;
  const profit = grossProfit - bonus - otherCosts;

  return {
    net_sales: round2(netSales),
    gross_profit: round2(grossProfit),
    other_costs: round2(otherCosts),
    profit: round2(profit),
    margin: netSales > 0 ? round2((profit / netSales) * 100) : null
  };
};
