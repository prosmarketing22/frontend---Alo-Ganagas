import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UiModal, UiButton, UiIcon, SelectField, StatusBadge } from '../ui';
import { ComboBoxProducto } from '../common/ComboBoxProducto';
import { useAlertToast } from '../common/AlertToast';
import { MixedPaymentFields } from '../payments/MixedPaymentFields';
import { VoucherAttachField } from '../payments/VoucherAttachField';
import { supplierService } from '../../services/supplierService';
import { warehouseService } from '../../services/warehouseService';
import { productService } from '../../services/productService';
import { inventoryService } from '../../services/inventoryService';
import { purchaseService } from '../../services/purchaseService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  DOCUMENT_TYPE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PURCHASE_PAYMENT_METHOD_OPTIONS,
  DEFAULT_CREDIT_DAYS,
  MAX_CREDIT_DAYS,
  isContainerProduct,
  summarizeContainerTotals,
  todayLima,
  addDaysToDateStr,
  getPaymentMethodLabel,
  methodTakesVoucher,
  getVoucherHint,
  round2
} from '../../utils/purchaseLabels';
import {
  MIXED_METHOD,
  createMixedRows,
  getMixedPaymentErrors,
  serializeMixedRows
} from '../../utils/mixedPayment';
import '../../styles/components/purchases.css';

const CONTAINER_LABELS = { BALON_GAS: 'Balones de gas', BIDON_AGUA: 'Bidones de agua' };
const SUPPLIER_METHOD_VALUES = PAYMENT_METHOD_OPTIONS.map(option => option.value);
const newMixedRows = () => createMixedRows(SUPPLIER_METHOD_VALUES, { operation_number: '' });

let rowSeq = 0;
const newRow = () => ({
  key: `row-${++rowSeq}`,
  product_id: null,
  quantity: '',
  empties_given: '',
  emptiesTouched: false,
  unit_cost: ''
});

const toNumber = (value) => {
  if (value === '' || value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const describeEmptyBalance = (saldo) => {
  if (!saldo) return { text: 'Sin saldo', tone: 'gray' };
  if (saldo > 0) return { text: `Nos debe ${saldo}`, tone: 'green' };
  return { text: `Le debemos ${Math.abs(saldo)}`, tone: 'red' };
};

/**
 * Registrar compra a proveedor: productos (llenos, vacíos entregados, precio), documento,
 * condición de pago (contado / crédito con días) y pago del día, en un solo paso.
 * Al guardar se crean los movimientos de inventario, el saldo de envases con el proveedor
 * y, si corresponde, el pago (todo en el backend, en una sola transacción).
 */
export const PurchaseFormModal = ({ open, onClose, onSaved, defaultSupplierId = null }) => {
  const { showAlert, AlertComponent } = useAlertToast();

  // Catálogos
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);

  // Cabecera
  const [supplierId, setSupplierId] = useState(defaultSupplierId ? String(defaultSupplierId) : '');
  const [purchaseDate, setPurchaseDate] = useState(todayLima());
  const [warehouseId, setWarehouseId] = useState('');
  const [documentType, setDocumentType] = useState('FACTURA');
  const [documentNumber, setDocumentNumber] = useState('');

  // Detalle
  const [rows, setRows] = useState(() => [newRow()]);

  // Pago
  const [condition, setCondition] = useState('CONTADO');
  const [creditDays, setCreditDays] = useState(String(DEFAULT_CREDIT_DAYS));
  const [paymentMethod, setPaymentMethod] = useState('');
  const [operationNumber, setOperationNumber] = useState('');
  const [mixedRows, setMixedRows] = useState(newMixedRows);
  const [initialPayment, setInitialPayment] = useState('');
  const [vouchers, setVouchers] = useState({});
  const [notes, setNotes] = useState('');
  const [updateCosts, setUpdateCosts] = useState(true);

  // Contexto del proveedor / almacén
  const [emptyStock, setEmptyStock] = useState({ BALON_GAS: 0, BIDON_AGUA: 0 });
  const [emptyBalance, setEmptyBalance] = useState(null);
  const [supplierDebt, setSupplierDebt] = useState(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  const today = todayLima();

  // Reinicia el formulario cada vez que se abre
  useEffect(() => {
    if (!open) return;
    setSupplierId(defaultSupplierId ? String(defaultSupplierId) : '');
    setPurchaseDate(todayLima());
    setDocumentType('FACTURA');
    setDocumentNumber('');
    setRows([newRow()]);
    setCondition('CONTADO');
    setCreditDays(String(DEFAULT_CREDIT_DAYS));
    setPaymentMethod('');
    setOperationNumber('');
    setMixedRows(newMixedRows());
    setInitialPayment('');
    setVouchers({});
    setNotes('');
    setUpdateCosts(true);
  }, [open, defaultSupplierId]);

  // Catálogos (proveedores, almacenes y productos activos)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingCatalogs(true);
    Promise.all([
      supplierService.getAll({ status: 'active', limit: 500 }),
      warehouseService.getAll({ status: 'active', limit: 100 }),
      productService.getAll({ status: 'active', limit: 1000 })
    ])
      .then(([supplierRes, warehouseRes, productRes]) => {
        if (cancelled) return;
        setSuppliers(supplierRes.data || []);
        const activeWarehouses = warehouseRes.data || [];
        setWarehouses(activeWarehouses);
        setWarehouseId(prev => prev || String((activeWarehouses.find(w => w.is_main) || activeWarehouses[0])?.id || ''));
        setProducts(productRes.data || []);
      })
      .catch(err => showAlert({ errors: [err.message || 'No se pudieron cargar los catálogos'], title: 'Error' }))
      .finally(() => !cancelled && setLoadingCatalogs(false));
    return () => { cancelled = true; };
  }, [open, showAlert]);

  // Stock de vacíos del almacén elegido
  useEffect(() => {
    if (!open || !warehouseId) return;
    let cancelled = false;
    inventoryService.getEmptyStock(warehouseId)
      .then(res => {
        if (cancelled) return;
        const map = { BALON_GAS: 0, BIDON_AGUA: 0 };
        (res.data || []).forEach(item => {
          map[item.container_type] = (map[item.container_type] || 0) + (parseInt(item.empty_stock, 10) || 0);
        });
        setEmptyStock(map);
      })
      .catch(() => !cancelled && setEmptyStock({ BALON_GAS: 0, BIDON_AGUA: 0 }));
    return () => { cancelled = true; };
  }, [open, warehouseId]);

  // Saldo de envases y deuda pendiente con el proveedor elegido
  useEffect(() => {
    if (!open || !supplierId) {
      setEmptyBalance(null);
      setSupplierDebt(null);
      return undefined;
    }
    let cancelled = false;
    inventoryService.getSupplierEmptyBalance(supplierId)
      .then(res => !cancelled && setEmptyBalance(res.data || null))
      .catch(() => !cancelled && setEmptyBalance(null));
    purchaseService.getPayables({ supplier_id: supplierId })
      .then(res => {
        if (cancelled) return;
        const entry = (res.data?.suppliers || []).find(s => String(s.supplier_id) === String(supplierId));
        setSupplierDebt(entry || { balance: 0, pending_count: 0, overdue_amount: 0 });
      })
      .catch(() => !cancelled && setSupplierDebt(null));
    return () => { cancelled = true; };
  }, [open, supplierId]);

  const productsById = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);

  const updateRow = useCallback((key, patch) => {
    setRows(prev => prev.map(row => (row.key === key ? { ...row, ...patch } : row)));
  }, []);

  // Vacíos disponibles para una fila = stock del almacén − lo usado en las otras filas del mismo tipo
  const availableEmptiesFor = useCallback((rowKey, type) => {
    const usedByOthers = rows
      .filter(r => r.key !== rowKey && productsById.get(r.product_id)?.product_type === type)
      .reduce((sum, r) => sum + toNumber(r.empties_given), 0);
    return Math.max((emptyStock[type] || 0) - usedByOthers, 0);
  }, [rows, productsById, emptyStock]);

  const handleProductChange = (row, productId) => {
    const product = productsById.get(productId);
    updateRow(row.key, {
      product_id: productId || null,
      unit_cost: product ? String(round2(product.cost || 0)) : '',
      quantity: '',
      empties_given: '',
      emptiesTouched: false
    });
  };

  const handleQuantityChange = (row, value) => {
    const product = productsById.get(row.product_id);
    const patch = { quantity: value };
    // Por defecto se entregan tantos vacíos como llenos se reciben (hasta el stock disponible)
    if (isContainerProduct(product) && !row.emptiesTouched) {
      const qty = Math.max(Math.floor(toNumber(value)), 0);
      patch.empties_given = value === '' ? '' : String(Math.min(qty, availableEmptiesFor(row.key, product.product_type)));
    }
    updateRow(row.key, patch);
  };

  const lines = useMemo(() => rows.map(row => {
    const product = productsById.get(row.product_id) || null;
    const envase = isContainerProduct(product);
    const quantity = toNumber(row.quantity);
    const empties = envase ? toNumber(row.empties_given) : 0;
    const unitCost = toNumber(row.unit_cost);
    const currentCost = product ? round2(product.cost || 0) : 0;
    return {
      row,
      product,
      envase,
      quantity,
      empties,
      unitCost,
      subtotal: round2(quantity * unitCost),
      currentCost,
      costChanged: product && row.unit_cost !== '' && Math.abs(unitCost - currentCost) > 0.004,
      difference: envase ? empties - quantity : 0
    };
  }), [rows, productsById]);

  // Fila de totales: solo cuenta envases (balones/bidones); otros productos no se suman a los llenos
  const containerTotals = useMemo(() => summarizeContainerTotals(
    lines
      .filter(line => line.product)
      .map(line => ({ product_type: line.product.product_type, quantity: line.quantity, empties_given: line.empties }))
  ), [lines]);

  const total = round2(lines.reduce((sum, line) => sum + line.subtotal, 0));
  const paidToday = condition === 'CONTADO' ? total : Math.min(round2(toNumber(initialPayment)), total);
  const balance = round2(total - paidToday);
  const dueDate = condition === 'CREDITO' && toNumber(creditDays) > 0 ? addDaysToDateStr(purchaseDate, toNumber(creditDays)) : '';
  const needsMethod = paidToday > 0;
  const isMixed = needsMethod && paymentMethod === MIXED_METHOD;
  const paidTodayLabel = condition === 'CONTADO' ? 'el total de la compra' : 'el monto pagado hoy';

  // Pago de un solo método que lleva comprobante (todo menos el efectivo). En el pago mixto cada
  // método lleva el suyo dentro de su fila del detalle (row.voucher, columna "Comprobante").
  const voucherMethods = needsMethod && !isMixed && methodTakesVoucher(paymentMethod) ? [paymentMethod] : [];

  const setVoucherFor = (method, file) => setVouchers(prev => {
    const next = { ...prev };
    if (file) next[method] = file;
    else delete next[method];
    return next;
  });

  // Saldo de envases proyectado con esta compra (por tipo)
  const projectedBalance = useMemo(() => {
    const delta = { BALON_GAS: 0, BIDON_AGUA: 0 };
    lines.forEach(line => {
      if (line.envase && line.product) delta[line.product.product_type] += line.difference;
    });
    return {
      BALON_GAS: (emptyBalance?.BALON_GAS?.saldo_neto || 0) + delta.BALON_GAS,
      BIDON_AGUA: (emptyBalance?.BIDON_AGUA?.saldo_neto || 0) + delta.BIDON_AGUA,
      delta
    };
  }, [lines, emptyBalance]);

  const usedProductIds = rows.map(r => r.product_id).filter(Boolean);
  const supplierOptions = suppliers.map(s => ({ value: String(s.id), label: s.trade_name || s.business_name }));
  const warehouseOptions = warehouses.map(w => ({ value: String(w.id), label: w.is_main ? `${w.name} (principal)` : w.name }));

  const validate = () => {
    const errors = [];
    if (!supplierId) errors.push('Selecciona el proveedor');
    if (!warehouseId) errors.push('Selecciona el almacén de destino');
    if (!purchaseDate) errors.push('Indica la fecha de la compra');
    else if (purchaseDate > today) errors.push('La fecha de la compra no puede ser posterior a hoy');
    if (documentType !== 'SIN_DOCUMENTO' && !documentNumber.trim()) errors.push('Ingresa el número del documento');

    const filled = lines.filter(line => line.product);
    if (filled.length === 0) errors.push('Agrega al menos un producto');
    lines.forEach((line, index) => {
      if (!line.product) {
        if (line.row.quantity !== '' || line.row.unit_cost !== '') errors.push(`Fila ${index + 1}: elige el producto`);
        return;
      }
      const name = line.product.name;
      if (line.quantity <= 0) errors.push(`"${name}": ingresa la cantidad`);
      else if ((line.envase || !line.product.unit_allows_decimals) && !Number.isInteger(line.quantity)) {
        errors.push(`"${name}": la cantidad debe ser un número entero`);
      }
      if (line.row.unit_cost === '' || line.unitCost < 0) errors.push(`"${name}": ingresa el precio unitario`);
      if (line.envase) {
        if (!Number.isInteger(line.empties) || line.empties < 0) errors.push(`"${name}": los vacíos entregados deben ser un número entero`);
        const available = availableEmptiesFor(line.row.key, line.product.product_type);
        if (line.empties > available) {
          errors.push(`"${name}": solo hay ${available} ${CONTAINER_LABELS[line.product.product_type].toLowerCase()} vacíos en el almacén`);
        }
      }
    });

    if (condition === 'CREDITO') {
      const days = toNumber(creditDays);
      if (!Number.isInteger(days) || days < 1 || days > MAX_CREDIT_DAYS) errors.push(`Los días de crédito deben estar entre 1 y ${MAX_CREDIT_DAYS}`);
      if (total <= 0) errors.push('Una compra a crédito debe tener un total mayor a 0');
      if (toNumber(initialPayment) < 0) errors.push('El monto pagado hoy no es válido');
      if (toNumber(initialPayment) > total) errors.push('El monto pagado hoy no puede superar el total');
    }
    if (needsMethod && !paymentMethod) errors.push('Selecciona el método de pago');
    if (isMixed) {
      errors.push(...getMixedPaymentErrors(mixedRows, { expectedTotal: paidToday, totalLabel: paidTodayLabel }));
      mixedRows
        .filter(row => row.voucher && methodTakesVoucher(row.method) && !(Number(row.amount) > 0))
        .forEach(row => errors.push(`${getPaymentMethodLabel(row.method)} tiene comprobante pero no tiene monto: ingresa el monto o quita el comprobante`));
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    const errors = validate();
    if (errors.length) {
      showAlert({ errors, type: 'error' });
      return;
    }

    const payload = {
      supplier_id: Number(supplierId),
      warehouse_id: Number(warehouseId),
      purchase_date: purchaseDate,
      document_type: documentType,
      document_number: documentType === 'SIN_DOCUMENTO' ? null : documentNumber.trim(),
      payment_condition: condition,
      credit_days: condition === 'CREDITO' ? toNumber(creditDays) : 0,
      initial_payment: condition === 'CREDITO' ? round2(toNumber(initialPayment)) : undefined,
      payment_method: needsMethod ? paymentMethod : null,
      operation_number: needsMethod && !isMixed ? operationNumber.trim() || null : null,
      mixed_payment_details: isMixed ? serializeMixedRows(mixedRows, ['operation_number']) : undefined,
      notes: notes.trim() || null,
      update_costs: updateCosts,
      items: lines.filter(line => line.product).map(line => ({
        product_id: line.product.id,
        quantity: line.quantity,
        empties_given: line.envase ? line.empties : 0,
        unit_cost: round2(line.unitCost)
      }))
    };

    // Solo viajan los comprobantes de los métodos que siguen en el pago (uno por método en el mixto)
    const sentVouchers = isMixed
      ? Object.fromEntries(mixedRows
        .filter(row => Number(row.amount) > 0 && methodTakesVoucher(row.method) && row.voucher)
        .map(row => [row.method, row.voucher]))
      : Object.fromEntries(voucherMethods.filter(m => vouchers[m]).map(m => [m, vouchers[m]]));

    setSaving(true);
    try {
      const response = await purchaseService.create(payload, sentVouchers);
      onSaved?.(response.data);
    } catch (err) {
      showAlert({ errors: [err.message || 'No se pudo registrar la compra'], title: 'No se pudo guardar' });
    } finally {
      setSaving(false);
    }
  };

  const costChanges = lines.filter(line => line.costChanged);

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={saving}
      size="xl"
      icon="cart"
      title="Registrar compra a proveedor"
      subtitle="La compra ingresa al inventario, actualiza el saldo de envases con el proveedor y, si es a crédito, queda en cuentas por pagar."
      footer={(
        <>
          <UiButton variant="outline" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton icon="check" onClick={handleSubmit} loading={saving} disabled={loadingCatalogs}>
            {saving ? 'Guardando...' : 'Guardar compra'}
          </UiButton>
        </>
      )}
    >
      <form ref={formRef} className="pf" onSubmit={handleSubmit} noValidate>
        {/* Cabecera */}
        <div className="pf-header">
          <label className="pf-field pf-field--supplier">
            <span className="pf-label">Proveedor <em>*</em></span>
            <SelectField
              value={supplierId}
              onChange={setSupplierId}
              placeholder={loadingCatalogs ? 'Cargando...' : 'Seleccionar proveedor'}
              options={supplierOptions}
              disabled={loadingCatalogs}
            />
          </label>
          <label className="pf-field">
            <span className="pf-label">Fecha <em>*</em></span>
            <div className="ui-control">
              <input
                type="date"
                className="ui-control__input"
                value={purchaseDate}
                max={today}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
          </label>
          <label className="pf-field">
            <span className="pf-label">Almacén de destino <em>*</em></span>
            <SelectField
              value={warehouseId}
              onChange={setWarehouseId}
              placeholder="Seleccionar almacén"
              options={warehouseOptions}
              disabled={loadingCatalogs}
            />
          </label>
          <label className="pf-field">
            <span className="pf-label">Documento</span>
            <SelectField value={documentType} onChange={(v) => setDocumentType(v || 'SIN_DOCUMENTO')} options={DOCUMENT_TYPE_OPTIONS} />
          </label>
          <label className="pf-field">
            <span className="pf-label">N° documento {documentType !== 'SIN_DOCUMENTO' && <em>*</em>}</span>
            <div className="ui-control">
              <input
                type="text"
                className="ui-control__input"
                value={documentType === 'SIN_DOCUMENTO' ? '' : documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder={documentType === 'SIN_DOCUMENTO' ? 'No aplica' : 'Ej: F001-12345'}
                disabled={documentType === 'SIN_DOCUMENTO'}
                maxLength={60}
              />
            </div>
          </label>
        </div>

        {/* Contexto del proveedor: envases y deuda */}
        {supplierId && (
          <div className="pf-context">
            <div className="pf-context__block">
              <span className="pf-context__title"><UiIcon name="cylinder" size={14} /> Envases con este proveedor</span>
              <div className="pf-context__chips">
                {['BALON_GAS', 'BIDON_AGUA'].map(type => {
                  const current = describeEmptyBalance(emptyBalance?.[type]?.saldo_neto || 0);
                  const delta = projectedBalance.delta[type];
                  const projected = describeEmptyBalance(projectedBalance[type]);
                  return (
                    <span key={type} className="pf-context__chip">
                      <strong>{CONTAINER_LABELS[type]}:</strong>
                      <StatusBadge tone={current.tone} size="sm">{current.text}</StatusBadge>
                      {delta !== 0 && (
                        <>
                          <span className="pf-context__arrow">→</span>
                          <StatusBadge tone={projected.tone} size="sm" variant="outline">{projected.text}</StatusBadge>
                        </>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="pf-context__block pf-context__block--debt">
              <span className="pf-context__title"><UiIcon name="coins" size={14} /> Deuda pendiente</span>
              {supplierDebt ? (
                <span className="pf-context__debt">
                  <strong className={supplierDebt.balance > 0 ? 'is-debt' : ''}>{formatCurrency(supplierDebt.balance)}</strong>
                  {supplierDebt.pending_count > 0 && <small>{supplierDebt.pending_count} compra{supplierDebt.pending_count === 1 ? '' : 's'} por pagar</small>}
                  {supplierDebt.overdue_amount > 0 && <StatusBadge tone="red" size="sm" icon="clock">Vencido {formatCurrency(supplierDebt.overdue_amount)}</StatusBadge>}
                </span>
              ) : <span className="pf-context__muted">—</span>}
            </div>
          </div>
        )}

        {/* Productos */}
        <div className="pf-items">
          <div className="pf-items__head" aria-hidden="true">
            <span>Producto</span>
            <span>Cantidad (llenos)</span>
            <span>Vacíos entregados</span>
            <span>Precio unit.</span>
            <span className="is-num">Subtotal</span>
            <span />
          </div>

          {lines.map((line, index) => {
            const { row, product, envase } = line;
            const available = envase ? availableEmptiesFor(row.key, product.product_type) : 0;
            const productOptions = products.filter(p => p.id === row.product_id || !usedProductIds.includes(p.id));
            return (
              <div key={row.key} className="pf-item">
                <div className="pf-item__cell pf-item__cell--product" data-label="Producto">
                  <ComboBoxProducto
                    productos={productOptions}
                    value={row.product_id}
                    onChange={(id) => handleProductChange(row, id)}
                    placeholder="Buscar producto..."
                    size="sm"
                  />
                  {product && <small className="pf-item__code">{product.code}{product.brand_name ? ` · ${product.brand_name}` : ''}</small>}
                </div>

                <div className="pf-item__cell" data-label={envase ? 'Cantidad (llenos)' : 'Cantidad'}>
                  <div className="ui-control">
                    <input
                      type="number"
                      inputMode={envase || !product?.unit_allows_decimals ? 'numeric' : 'decimal'}
                      min="0"
                      step={envase || !product?.unit_allows_decimals ? '1' : '0.01'}
                      className="ui-control__input pf-input--num"
                      value={row.quantity}
                      onChange={(e) => handleQuantityChange(row, e.target.value)}
                      placeholder="0"
                      disabled={!product}
                      aria-label={`Cantidad fila ${index + 1}`}
                    />
                  </div>
                  {product && !envase && product.unit_abbreviation && <small className="pf-item__hint">{product.unit_abbreviation}</small>}
                </div>

                <div className="pf-item__cell" data-label="Vacíos entregados">
                  {envase ? (
                    <>
                      <div className="ui-control">
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          max={available}
                          step="1"
                          className={`ui-control__input pf-input--num ${line.empties > available ? 'pf-input--error' : ''}`}
                          value={row.empties_given}
                          onChange={(e) => updateRow(row.key, { empties_given: e.target.value, emptiesTouched: true })}
                          placeholder="0"
                          aria-label={`Vacíos entregados fila ${index + 1}`}
                        />
                      </div>
                      <small className={`pf-item__hint ${line.empties > available ? 'is-error' : ''}`}>
                        Disponibles: {available}
                        {line.quantity > 0 && line.difference !== 0 && (
                          <span className={line.difference < 0 ? 'is-owe' : 'is-credit'}>
                            {line.difference < 0 ? ` · Debemos ${Math.abs(line.difference)}` : ` · Nos deben ${line.difference}`}
                          </span>
                        )}
                      </small>
                    </>
                  ) : (
                    <span className="pf-item__na">{product ? 'No aplica' : '—'}</span>
                  )}
                </div>

                <div className="pf-item__cell" data-label="Precio unit.">
                  <div className="ui-control pf-money">
                    <span className="pf-money__prefix">S/</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      className="ui-control__input pf-input--num"
                      value={row.unit_cost}
                      onChange={(e) => updateRow(row.key, { unit_cost: e.target.value })}
                      placeholder="0.00"
                      disabled={!product}
                      aria-label={`Precio unitario fila ${index + 1}`}
                    />
                  </div>
                  {line.costChanged && (
                    <small className="pf-item__hint">Costo actual {formatCurrency(line.currentCost)}</small>
                  )}
                </div>

                <div className="pf-item__cell pf-item__subtotal" data-label="Subtotal">
                  {formatCurrency(line.subtotal)}
                </div>

                <div className="pf-item__cell pf-item__actions">
                  <button
                    type="button"
                    className="pf-icon-btn pf-icon-btn--danger"
                    onClick={() => setRows(prev => (prev.length > 1 ? prev.filter(r => r.key !== row.key) : [newRow()]))}
                    title="Quitar producto"
                    aria-label={`Quitar fila ${index + 1}`}
                  >
                    <UiIcon name="trash" size={16} />
                  </button>
                </div>
              </div>
            );
          })}

          {containerTotals.types.length > 0 && (
            <div className="pf-item pf-items__total" aria-live="polite">
              <div className="pf-item__cell pf-items__total-label">
                <strong>Totales</strong>
                {containerTotals.hasOthers && <small className="pf-item__hint">Solo se suman balones y bidones</small>}
              </div>

              <div className="pf-item__cell pf-items__total-num" data-label="Llenos comprados">
                <strong className="pf-items__total-value">{containerTotals.full}</strong>
                <small className="pf-item__hint">{containerTotals.fullHint}</small>
              </div>

              <div className="pf-item__cell pf-items__total-num" data-label="Vacíos entregados">
                <strong className="pf-items__total-value">{containerTotals.empties}</strong>
                <small className="pf-item__hint">{containerTotals.emptiesHint}</small>
                {containerTotals.singleType && containerTotals.full > 0 && containerTotals.difference !== 0 && (
                  <small className="pf-item__hint">
                    <span className={containerTotals.difference < 0 ? 'is-owe' : 'is-credit'}>
                      {containerTotals.difference < 0 ? `Debemos ${Math.abs(containerTotals.difference)}` : `Nos deben ${containerTotals.difference}`}
                    </span>
                  </small>
                )}
              </div>

              <div className="pf-item__cell pf-items__total-spacer" aria-hidden="true" />

              <div className="pf-item__cell pf-item__subtotal" data-label="Total de la compra">
                {formatCurrency(total)}
              </div>

              <div className="pf-items__total-spacer" aria-hidden="true" />
            </div>
          )}

          <div className="pf-items__foot">
            <UiButton variant="outline" size="sm" icon="plus" onClick={() => setRows(prev => [...prev, newRow()])}>
              Agregar otro producto
            </UiButton>
            {costChanges.length > 0 && (
              <label className="pf-check">
                <input type="checkbox" checked={updateCosts} onChange={(e) => setUpdateCosts(e.target.checked)} />
                <span>
                  Actualizar el costo de {costChanges.length === 1 ? `"${costChanges[0].product.name}"` : `${costChanges.length} productos`} con el precio de esta compra
                  <small> (se usa para calcular la utilidad de las ventas)</small>
                </span>
              </label>
            )}
          </div>
        </div>

        {/* Pago + totales */}
        <div className="pf-bottom">
          <div className="pf-payment">
            <div className="pf-payment__row">
              <div className="pf-field">
                <span className="pf-label">Condición de pago <em>*</em></span>
                <div className="pf-segment" role="radiogroup" aria-label="Condición de pago">
                  {[
                    { value: 'CONTADO', label: 'Contado', hint: 'Se paga hoy' },
                    { value: 'CREDITO', label: 'Crédito', hint: 'Queda por pagar' }
                  ].map(option => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={condition === option.value}
                      className={`pf-segment__btn ${condition === option.value ? 'is-active' : ''}`}
                      onClick={() => setCondition(option.value)}
                    >
                      <span className="pf-segment__dot" />
                      <span>
                        <strong>{option.label}</strong>
                        <small>{option.hint}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {condition === 'CREDITO' && (
                <label className="pf-field pf-field--days">
                  <span className="pf-label">Días de crédito <em>*</em></span>
                  <div className="ui-control">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max={MAX_CREDIT_DAYS}
                      className="ui-control__input pf-input--num"
                      value={creditDays}
                      onChange={(e) => setCreditDays(e.target.value)}
                    />
                  </div>
                  {dueDate && <small className="pf-item__hint">Vence el {formatDate(dueDate)}</small>}
                </label>
              )}

              {condition === 'CREDITO' && (
                <label className="pf-field">
                  <span className="pf-label">Monto pagado hoy</span>
                  <div className="ui-control pf-money">
                    <span className="pf-money__prefix">S/</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      className="ui-control__input pf-input--num"
                      value={initialPayment}
                      onChange={(e) => setInitialPayment(e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <small className="pf-item__hint">Adelanto (opcional)</small>
                </label>
              )}

              <label className="pf-field">
                <span className="pf-label">Método de pago {needsMethod && <em>*</em>}</span>
                <SelectField
                  value={needsMethod ? paymentMethod : ''}
                  onChange={setPaymentMethod}
                  placeholder={needsMethod ? 'Seleccionar' : 'Sin pago hoy'}
                  options={PURCHASE_PAYMENT_METHOD_OPTIONS}
                  disabled={!needsMethod}
                />
              </label>

              <label className="pf-field">
                <span className="pf-label">N° operación</span>
                <div className="ui-control">
                  <input
                    type="text"
                    className="ui-control__input"
                    value={needsMethod && !isMixed ? operationNumber : ''}
                    onChange={(e) => setOperationNumber(e.target.value)}
                    placeholder={isMixed ? 'En cada método' : needsMethod ? 'Opcional' : '—'}
                    disabled={!needsMethod || isMixed}
                    maxLength={60}
                  />
                </div>
              </label>
            </div>

            {isMixed && (
              <div className="pf-field">
                <span className="pf-label">Detalle del pago mixto <em>*</em></span>
                <MixedPaymentFields
                  rows={mixedRows}
                  onChange={setMixedRows}
                  methods={PAYMENT_METHOD_OPTIONS}
                  expectedTotal={paidToday}
                  withReference
                  withVoucher
                  voucherAllowed={methodTakesVoucher}
                  disabled={saving}
                />
              </div>
            )}

            {voucherMethods.length > 0 && (
              <div className="pf-vouchers">
                {voucherMethods.map(method => (
                  <VoucherAttachField
                    key={method}
                    label={`Comprobante de ${getPaymentMethodLabel(method)}`}
                    file={vouchers[method] || null}
                    onChange={(file) => setVoucherFor(method, file)}
                    hint={getVoucherHint(method)}
                    disabled={saving}
                  />
                ))}
              </div>
            )}

            <label className="pf-field">
              <span className="pf-label">Observaciones (opcional)</span>
              <textarea
                className="ui-control__input pf-textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Compra de 10 balones; no se entregaron vacíos."
                rows={2}
                maxLength={1000}
              />
            </label>
          </div>

          <aside className="pf-totals" aria-live="polite">
            <div className="pf-totals__row">
              <span>Total de la compra</span>
              <strong>{formatCurrency(total)}</strong>
            </div>
            <div className="pf-totals__row">
              <span>Monto pagado hoy</span>
              <strong>{formatCurrency(paidToday)}</strong>
            </div>
            {isMixed && (
              <ul className="pf-totals__split" aria-label="Detalle del pago mixto">
                {mixedRows.filter(row => Number(row.amount) > 0).map(row => (
                  <li key={row.method}>
                    <span>
                      {getPaymentMethodLabel(row.method)}
                      {row.voucher && methodTakesVoucher(row.method) && (
                        <span className="pf-totals__clip" title="Con comprobante"><UiIcon name="paperclip" size={11} /></span>
                      )}
                    </span>
                    <span>{formatCurrency(Number(row.amount))}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className={`pf-totals__balance ${balance > 0 ? 'is-pending' : 'is-paid'}`}>
              <span>Saldo pendiente</span>
              <strong>{formatCurrency(balance)}</strong>
              {balance > 0 && dueDate && <small>Vence el {formatDate(dueDate)}</small>}
              {balance <= 0 && total > 0 && <small>Compra pagada</small>}
            </div>
          </aside>
        </div>
      </form>
      <AlertComponent />
    </UiModal>
  );
};

export default PurchaseFormModal;
