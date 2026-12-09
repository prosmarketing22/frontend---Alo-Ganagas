import * as XLSX from 'xlsx';
import { CUSTOMER_TYPE_LABELS, formatDateTime, todayLima } from '../../../utils/customerProfile';

const ACTION_LABELS = { CREADO: 'Precio nuevo', MODIFICADO: 'Modificado', RESTAURADO: 'Deshecho' };

const writeBook = (records, sheetName, fileLabel) => {
  const sheet = XLSX.utils.json_to_sheet(records);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  XLSX.writeFile(workbook, `${fileLabel}_${todayLima()}.xlsx`);
};

const statusLabel = (row) => {
  if (row.status !== 'ACTUALIZADO') return 'Pendiente';
  return row.without_changes ? 'Actualizado (sin cambios)' : 'Actualizado';
};

/** Clientes del proceso con sus precios especiales actuales */
export const exportCustomers = (rows, products, fileLabel) => {
  const records = rows.map((row) => {
    const record = {
      'N°': row.row_number,
      Grupo: row.group_number,
      Cliente: row.full_name,
      'Dirección': row.address || '',
      Distrito: row.district || '',
      Tipo: CUSTOMER_TYPE_LABELS[row.customer_type] || '',
      'Teléfono': row.phone || '',
      'DNI/RUC': row.dni || ''
    };
    products.forEach((product) => {
      const price = row.prices?.[product.id];
      record[`${product.name} (S/)`] = price === undefined || price === null ? '' : Number(price);
    });
    record.Estado = statusLabel(row);
    record['Actualizado el'] = row.updated_at ? formatDateTime(row.updated_at) : '';
    record['Actualizado por'] = row.updated_by_name || '';
    return record;
  });
  writeBook(records, 'Clientes', fileLabel);
};

/** Historial de cambios del proceso */
export const exportChanges = (rows, fileLabel) => {
  const records = rows.map((row) => ({
    'Fecha y hora': formatDateTime(row.created_at),
    Cliente: row.customer_name,
    'Dirección': [row.address, row.district].filter(Boolean).join(' - '),
    Producto: row.product_name,
    'Precio anterior (S/)': row.previous_price ?? 'Regular',
    'Precio nuevo (S/)': row.new_price ?? 'Regular',
    'Acción': ACTION_LABELS[row.action] || row.action,
    Usuario: row.user_name || ''
  }));
  writeBook(records, 'Historial', fileLabel);
};

export { ACTION_LABELS };
