import * as XLSX from 'xlsx';
import { BONUS_TYPE_LABELS, formatDate, formatDay, formatTime } from '../../utils/customerProfile';

const money = (value) => Math.round((parseFloat(value) || 0) * 100) / 100;
const address = (row, prefix = 'customer_') =>
  [row[`${prefix}address`] ?? row.address, row[`${prefix}district`] ?? row.district].filter(Boolean).join(' - ');

const sanitizeFileName = (text) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/_+/g, '_');

const TYPE_FILTER_LABELS = { earned: 'Solo bonos ganados', used: 'Solo bonos utilizados' };

/**
 * Exporta el reporte de la Billetera Ganagas a Excel con los filtros aplicados:
 * Resumen (indicadores), Por tipo de bono y Movimientos (todos, sin paginar).
 * @param {object} data     Respuesta de GET /reports/wallet?all=true
 * @param {object} filters  { type, search } aplicados en la tabla
 */
export const exportWalletReport = (data, { type = '', search = '' } = {}) => {
  const { range, kpis, by_type: byType, customer, movements } = data;

  const summaryRows = [
    ['Reporte de Billetera Ganagas - Aló Ganagas'],
    ['Período', `Del ${formatDay(range.date_from)} al ${formatDay(range.date_to)} (hora de Lima)`],
    ['Cliente', customer ? customer.full_name : 'Todos los clientes'],
    ...(customer ? [['Dirección', address(customer, '')], ['Teléfono', customer.phone || '']] : []),
    ['Movimientos', TYPE_FILTER_LABELS[type] || 'Todos los movimientos'],
    ...(search ? [['Búsqueda', search]] : []),
    ['Generado', `${formatDate(new Date())} ${formatTime(new Date())}`],
    [],
    ['Indicador', 'Valor'],
    [customer ? 'Saldo disponible hoy' : 'Saldo en circulación hoy', money(kpis.circulating)],
    ...(customer ? [] : [['Clientes con saldo', kpis.customers_with_balance]]),
    ['Bonos otorgados en el período (S/)', money(kpis.earned)],
    ['Bonos utilizados en el período (S/)', money(kpis.used)],
    ['Neto del período (S/)', money(kpis.net)],
    ['Movimientos en el período', kpis.movements],
    ['Clientes que canjearon', kpis.customers_redeeming]
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 36 }, { wch: 48 }];

  const typeRows = byType.map((row) => ({
    'Tipo de bono': BONUS_TYPE_LABELS[row.bonus_type] || row.bonus_type,
    'Otorgado (S/)': money(row.earned),
    'Utilizado (S/)': money(row.used),
    Movimientos: row.count
  }));
  const typeSheet = XLSX.utils.json_to_sheet(typeRows.length > 0 ? typeRows : [{ Info: 'Sin movimientos en el período' }]);
  typeSheet['!cols'] = [{ wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 12 }];

  const movementRows = movements.data.map((m) => {
    const amount = parseFloat(m.amount) || 0;
    return {
      Fecha: formatDate(m.date_time_register),
      Hora: formatTime(m.date_time_register),
      Cliente: m.customer_name,
      Dirección: address(m),
      Teléfono: m.customer_phone || '',
      Tipo: amount >= 0 ? 'Ganado' : 'Utilizado',
      Detalle: BONUS_TYPE_LABELS[m.bonus_type] || m.bonus_type,
      Descripción: m.description || '',
      Pedido: m.order_number || '',
      Referido: m.related_customer_name || '',
      'Monto (S/)': money(amount),
      'Saldo anterior (S/)': money(m.previous_balance),
      'Saldo posterior (S/)': money(m.new_balance)
    };
  });
  const movementSheet = XLSX.utils.json_to_sheet(
    movementRows.length > 0 ? movementRows : [{ Info: 'Sin movimientos para los filtros seleccionados' }]
  );
  movementSheet['!cols'] = [12, 10, 28, 36, 13, 11, 22, 40, 16, 24, 12, 16, 16].map((wch) => ({ wch }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Resumen');
  XLSX.utils.book_append_sheet(workbook, typeSheet, 'Por tipo de bono');
  XLSX.utils.book_append_sheet(workbook, movementSheet, 'Movimientos');

  const customerPart = customer ? `_${sanitizeFileName(customer.full_name)}` : '';
  XLSX.writeFile(workbook, `Billetera_Ganagas${customerPart}_${range.date_from}_a_${range.date_to}.xlsx`);
};

export default exportWalletReport;
