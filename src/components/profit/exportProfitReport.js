import * as XLSX from 'xlsx';
import { formatDate, formatTime12 } from '../../utils/formatters';
import { getCostTypeConfig, getProductTypeConfig, getRewardOriginConfig, WALLET_KIND_CONFIG } from '../../utils/profitLabels';
import { getOrderStatusConfig } from '../../utils/orderLabels';

const money = (value) => Math.round((Number(value) || 0) * 100) / 100;
const marginValue = (value) => (value === null || value === undefined ? 'No disponible' : money(value));
const dateTime = (value) => (value ? `${formatDate(value)} ${formatTime12(value)}` : '');
const statusLabel = (status) => (status === 'DELETED' ? 'Eliminado' : getOrderStatusConfig(status).label);

const sheetFromRows = (rows, widths) => {
  const sheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'Sin datos para los filtros seleccionados' }]);
  if (widths) sheet['!cols'] = widths.map(wch => ({ wch }));
  return sheet;
};

/**
 * Exporta el reporte de utilidad completo a Excel: resumen, utilidad por producto,
 * detalle de ventas (por pedido), bonos Ganagas y otros costos y gastos.
 * @param {object} data           Respuesta de GET /profit-reports/export
 * @param {string[]} filterLines  Filtros aplicados en texto (para el resumen)
 */
export const exportProfitReport = (data, { periodLabel, filterLines = [] } = {}) => {
  const s = data.summary;
  const b = s.breakdown || {};
  const wallet = data.bonuses?.wallet || {};

  // 1) Resumen
  const summaryRows = [
    ['Reporte de Utilidad - Aló Ganagas'],
    ['Período', periodLabel || 'Todo el historial'],
    ...filterLines.map(line => ['Filtro', line]),
    ['Generado', dateTime(new Date())],
    [],
    ['Concepto', 'Importe (S/)'],
    ['Ventas totales', money(s.sales)],
    ['(−) Descuentos aplicados', money(s.discount)],
    ['Ventas netas reconocidas', money(s.net_sales)],
    ['(−) Costo de productos vendidos', money(s.cost)],
    ['Utilidad bruta', money(s.gross_profit)],
    ['(−) Bonos Ganagas otorgados', money(s.bonus)],
    ['      Generados por las ventas del período', money(b.order_bonus)],
    ['      Sin pedido asociado (cumpleaños, ajustes, promociones)', money(b.unattributed_bonus)],
    ['(−) Costos variables', money(s.variable_cost)],
    ['(−) Gastos operativos', money(s.operating_cost)],
    ['Utilidad después de bonos', money(s.profit)],
    ['Margen de utilidad real (%)', marginValue(s.margin)],
    [],
    ['Pedidos entregados', s.order_count],
    ['Unidades vendidas', money(s.units)],
    ['Saldo Ganagas canjeado en las ventas (informativo, no se descuenta)', money(s.ganagas_used)],
    ['Venta de envases (no incluida, sin costo registrado)', money(s.container_sales)],
    [],
    ['Billetera Ganagas en el período', ''],
    ['Saldo inicial', money(wallet.opening)],
    ['(+) Bonos generados', money(wallet.generated)],
    ['(−) Reversiones y ajustes', money(Math.abs(wallet.reversed || 0))],
    ['(−) Bonos utilizados (canje)', money(Math.abs(wallet.used || 0))],
    ['(+) Reintegros', money(wallet.reinstated)],
    ['Saldo pendiente al cierre', money(wallet.closing)]
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 62 }, { wch: 22 }];

  // 2) Utilidad por producto
  const productRows = data.by_product.map(row => ({
    Producto: row.product_name,
    Código: row.product_code,
    Marca: row.brand_name || '',
    Tipo: getProductTypeConfig(row.product_type).label,
    'Tipo de balón': row.balloon_type || '',
    Pedidos: row.order_count,
    Unidades: money(row.units),
    Ventas: money(row.sales),
    Descuentos: money(row.discount),
    'Ventas netas': money(row.net_sales),
    Costo: money(row.cost),
    'Utilidad bruta': money(row.gross_profit),
    'Bonos Ganagas': money(row.bonus),
    'Costos variables': money(row.variable_cost),
    'Gastos operativos': money(row.operating_cost),
    'Utilidad real': money(row.profit),
    'Margen (%)': marginValue(row.margin)
  }));

  // 3) Detalle de ventas
  const orderRows = data.orders.map(row => ({
    Pedido: row.order_number,
    'Fecha de entrega': dateTime(row.sold_at),
    Estado: statusLabel(row.order_status),
    'Venta reconocida': row.recognized ? 'Sí' : 'No',
    Cliente: row.customer_name || '',
    Dirección: [row.customer_address, row.customer_district].filter(Boolean).join(' - '),
    Repartidor: row.deliverer_name || '',
    Caja: row.register_number || '',
    Productos: row.products_summary || '',
    Ventas: money(row.sales),
    Descuentos: money(row.discount),
    'Ventas netas': money(row.net_sales),
    Costo: money(row.cost),
    'Utilidad bruta': money(row.gross_profit),
    'Bonos Ganagas': money(row.bonus),
    'Costos variables': money(row.variable_cost),
    'Gastos operativos': money(row.operating_cost),
    'Utilidad real': money(row.profit),
    'Margen (%)': marginValue(row.margin),
    'Saldo Ganagas canjeado (informativo)': money(row.ganagas_used)
  }));

  // 4) Bonos Ganagas
  const bonusRows = (data.bonuses?.movements || []).map(m => ({
    Fecha: dateTime(m.registered_at),
    Cliente: m.beneficiary_name || '',
    Dirección: [m.beneficiary_address, m.beneficiary_district].filter(Boolean).join(' - '),
    'Tipo de bono': m.concept_label,
    Naturaleza: (WALLET_KIND_CONFIG[m.kind] || WALLET_KIND_CONFIG.BONO).label,
    Origen: m.origin ? getRewardOriginConfig(m.origin).label : '',
    Pedido: m.order_number || '',
    'Estado del pedido': m.order_status ? statusLabel(m.order_status) : '',
    Referido: m.related_customer_name || '',
    Motivo: m.description || '',
    Importe: money(m.amount),
    'Asignado al reporte': money(m.attributed_amount),
    Estado: m.active ? 'Vigente' : 'Anulado'
  }));

  // 5) Otros costos y gastos
  const expenseRows = (data.expenses?.expenses || []).map(e => ({
    Fecha: dateTime(e.expense_date),
    Caja: e.register_number,
    Repartidor: e.user_name || '',
    Categoría: e.category_name,
    Tipo: getCostTypeConfig(e.cost_type).label,
    Descripción: e.description || '',
    Importe: money(e.amount),
    'Pedidos entregados de la caja': e.delivered_orders,
    'Gasto por pedido': e.per_order === null ? 'Sin pedidos' : money(e.per_order),
    'Asignado al reporte': money(e.allocated_amount)
  }));

  // Utilidad general: productos + servicios (Mantenimiento y Reparación, Lavado de Cocina)
  const activityRows = (data.activities?.rows || []).map(row => ({
    Actividad: row.label,
    Cantidad: row.group === 'AJUSTES' ? '' : row.count,
    Ingresos: money(row.income),
    'Costo de productos': money(row.product_cost),
    'Mano de obra': money(row.labor_cost),
    'Otros costos y bonos': money(row.other_costs),
    'Costo total': money(row.total_cost),
    Utilidad: money(row.profit),
    'Margen %': marginValue(row.margin)
  }));
  if (data.activities?.total && activityRows.length > 0) {
    const t = data.activities.total;
    activityRows.push({
      Actividad: 'UTILIDAD GENERAL',
      Cantidad: '',
      Ingresos: money(t.income),
      'Costo de productos': money(t.product_cost),
      'Mano de obra': money(t.labor_cost),
      'Otros costos y bonos': money(t.other_costs),
      'Costo total': money(t.total_cost),
      Utilidad: money(t.profit),
      'Margen %': marginValue(t.margin)
    });
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Resumen');
  if (activityRows.length > 0) {
    XLSX.utils.book_append_sheet(workbook, sheetFromRows(activityRows, [42, 10, 13, 15, 13, 16, 13, 13, 10]), 'Utilidad general');
  }
  XLSX.utils.book_append_sheet(workbook, sheetFromRows(productRows, [28, 16, 16, 16, 12, 9, 10, 12, 12, 12, 12, 13, 13, 13, 13, 13, 11]), 'Utilidad por producto');
  XLSX.utils.book_append_sheet(workbook, sheetFromRows(orderRows, [16, 20, 12, 10, 28, 36, 22, 16, 40, 12, 12, 12, 12, 13, 13, 13, 13, 13, 11, 14]), 'Detalle de ventas');
  XLSX.utils.book_append_sheet(workbook, sheetFromRows(bonusRows, [20, 28, 36, 30, 20, 16, 16, 14, 24, 40, 11, 13, 10]), 'Bonos Ganagas');
  XLSX.utils.book_append_sheet(workbook, sheetFromRows(expenseRows, [20, 16, 22, 20, 16, 34, 11, 14, 14, 14]), 'Otros costos y gastos');

  const stamp = new Date().toLocaleDateString('en-CA');
  XLSX.writeFile(workbook, `Reporte_Utilidad_${stamp}.xlsx`);
};

export default exportProfitReport;
