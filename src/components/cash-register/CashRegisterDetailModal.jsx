import { useState, useEffect } from 'react';
import { useCashRegisterApi } from '../../hooks/useApi/useCashRegisterApi';
import { getUploadUrl } from '../../config/api.config';
import { CustomerAddress } from '../common/CustomerIdentity';
import { formatCurrency } from '../../utils/formatters';
import { PAYMENT_METHOD_LABELS } from '../../utils/orderLabels';
import './CashRegisterDetailModal.css';

const sumBy = (rows, key) => rows.reduce((sum, row) => sum + (parseFloat(row[key]) || 0), 0);

// Filtros de la pestaña Movimientos (mismos que la caja del Repartidor)
const MOVEMENT_FILTERS = [
  { key: 'all', label: 'Todos', empty: 'No hay movimientos registrados' },
  { key: 'income', label: 'Ventas', empty: 'No hay ventas registradas' },
  { key: 'collection', label: 'Cobros', empty: 'No hay cobros de crédito registrados' },
  { key: 'service', label: 'Servicios', empty: 'No hay cobros de servicios a domicilio', optional: true },
  { key: 'expense', label: 'Gastos', empty: 'No hay gastos registrados' }
];

const MOVEMENT_ICONS = {
  service: 'M3 11a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2v-8zM3 14h18M8 6.5h.01M16 6.5h.01',
  income: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  collection: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  expense: 'M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z'
};

const STATUS_LABELS = {
  ABIERTA: 'Abierta',
  CERRADA: 'Cerrada',
  PENDIENTE_APROBACION: 'Pendiente de Aprobacion',
  APROBADA: 'Aprobada',
  OBSERVADA: 'Observada'
};

const STATUS_COLORS = {
  ABIERTA: 'green',
  CERRADA: 'blue',
  PENDIENTE_APROBACION: 'orange',
  APROBADA: 'teal',
  OBSERVADA: 'red'
};

export const CashRegisterDetailModal = ({
  isOpen,
  onClose,
  registerId,
  onApprove,
  onObserve
}) => {
  const { getById, getOrders, loading } = useCashRegisterApi();

  const [register, setRegister] = useState(null);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('summary');
  const [movementFilter, setMovementFilter] = useState('all'); // 'all', 'income', 'collection', 'expense'
  const [observationText, setObservationText] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [showObserveForm, setShowObserveForm] = useState(false);
  const [voucherModal, setVoucherModal] = useState({ open: false, url: '', mov: null });
  const closeVoucher = () => setVoucherModal({ open: false, url: '', mov: null });

  useEffect(() => {
    if (registerId) {
      loadData();
    }
  }, [registerId]);

  const loadData = async () => {
    try {
      const result = await getById(registerId);
      if (result.success) {
        setRegister(result.data);
      }

      const ordersResult = await getOrders(registerId);
      if (ordersResult.success) {
        setOrders(ordersResult.data || []);
      }
    } catch (error) {
      console.error('Error loading register:', error);
    }
  };

  if (!isOpen) return null;

  const canApprove = register && ['CERRADA', 'PENDIENTE_APROBACION', 'OBSERVADA'].includes(register.register_status);
  const canObserve = register && ['CERRADA', 'PENDIENTE_APROBACION'].includes(register.register_status);

  const handleApprove = () => {
    if (onApprove) {
      onApprove(registerId, approvalNotes);
    }
  };

  const handleObserve = () => {
    if (!observationText.trim()) {
      alert('Ingrese el mensaje de observacion');
      return;
    }
    if (onObserve) {
      onObserve(registerId, observationText);
    }
  };

  // Combinar movimientos: ventas, cobros de crédito y gastos (igual que la caja del Repartidor)
  const expenses = register?.expenses || [];
  const creditCollections = register?.credit_collections || [];
  // Cobros de Servicios a Domicilio (lavado de cocina) que entraron a esta caja
  const serviceIncomes = register?.service_incomes || [];
  const allMovements = [
    ...orders.map(o => ({
      type: 'income',
      id: `order-${o.id}`,
      date: o.delivery_datetime || o.updated_at,
      title: `Pedido #${o.order_number}`,
      customer: o.customer_name || 'Cliente',
      address: o.customer_address || '',
      method: o.actual_payment_method || o.payment_method,
      amount: parseFloat(o.total || 0)
    })),
    ...creditCollections.map(c => ({
      type: 'collection',
      id: `collection-${c.id}`,
      date: c.collection_date,
      title: 'Cobro de Crédito',
      customer: c.customer_name || 'Cliente',
      address: c.customer_address || '',
      origin: c.origin,
      newDebt: c.new_debt,
      method: c.payment_method,
      amount: parseFloat(c.amount || 0),
      voucher: c.voucher_path
    })),
    ...serviceIncomes.map(s => ({
      type: 'service',
      id: `service-${s.id}`,
      date: s.paid_at,
      title: `${s.service_kind === 'MANTENIMIENTO_REPARACION' ? 'Servicio de Mantenimiento' : 'Servicio de Lavado'} · ${s.code}`,
      customer: s.customer_name || 'Cliente',
      address: [s.address, s.district].filter(Boolean).join(' - '),
      detail: (s.service_kind === 'MANTENIMIENTO_REPARACION' ? s.work_type_label : s.cleaning_type_label) || '',
      method: s.payment_method,
      amount: parseFloat(s.amount || 0)
    })),
    ...expenses.map(e => ({
      type: 'expense',
      id: `expense-${e.id}`,
      date: e.expense_date,
      title: e.category_name || 'Gasto',
      detail: e.description || '',
      method: e.payment_method,
      amount: parseFloat(e.amount || 0),
      voucher: e.voucher_path,
      expense: e
    }))
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  const movementCounts = {
    all: allMovements.length,
    income: orders.length,
    collection: creditCollections.length,
    service: serviceIncomes.length,
    expense: expenses.length
  };

  const filteredMovements = movementFilter === 'all'
    ? allMovements
    : allMovements.filter(m => m.type === movementFilter);

  // Totales desde los balances oficiales de la caja (ventas + cobros, sin ventas a crédito),
  // así Saldo Inicial + Ingresos - Gastos = Saldo Esperado. Respaldo: totales de la caja.
  const balances = register?.balances || [];
  const hasBalances = balances.length > 0;
  const totalIncome = hasBalances ? sumBy(balances, 'sales_amount') : parseFloat(register?.total_sales || 0);
  const totalExpense = hasBalances ? sumBy(balances, 'expenses_amount') : parseFloat(register?.total_expenses || 0);
  const totalExpected = hasBalances ? sumBy(balances, 'expected_amount') : parseFloat(register?.total_expected || 0);
  const totalOpening = hasBalances
    ? sumBy(balances, 'opening_amount')
    : totalExpected - totalIncome + totalExpense;

  // Ventas a crédito: se listan como venta pero no suman dinero a la caja
  const totalCreditSales = orders
    .filter(o => (o.actual_payment_method || o.payment_method) === 'CREDITO')
    .reduce((sum, o) => sum + parseFloat(o.total || 0), 0);

  const formatTime = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit'
    });
  };

  return (
    <div className="detail-modal-overlay" onClick={onClose}>
      <div className="detail-modal" onClick={e => e.stopPropagation()}>
        <div className="detail-modal__header">
          <div className="detail-modal__title">
            <h3>Caja {register?.register_number || '...'}</h3>
            {register && (
              <span className={`detail-modal__status detail-modal__status--${STATUS_COLORS[register.register_status]}`}>
                {STATUS_LABELS[register.register_status]}
              </span>
            )}
          </div>
          <button className="detail-modal__close" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        {loading && !register ? (
          <div className="detail-modal__loading">Cargando...</div>
        ) : register ? (
          <>
            {/* Tabs - Solo Resumen y Movimientos */}
            <div className="detail-modal__tabs">
              <button
                className={`detail-modal__tab ${activeTab === 'summary' ? 'detail-modal__tab--active' : ''}`}
                onClick={() => setActiveTab('summary')}
              >
                Resumen
              </button>
              <button
                className={`detail-modal__tab ${activeTab === 'movements' ? 'detail-modal__tab--active' : ''}`}
                onClick={() => setActiveTab('movements')}
              >
                Movimientos ({allMovements.length})
              </button>
              {register.observations?.length > 0 && (
                <button
                  className={`detail-modal__tab ${activeTab === 'observations' ? 'detail-modal__tab--active' : ''}`}
                  onClick={() => setActiveTab('observations')}
                >
                  Observaciones
                </button>
              )}
            </div>

            <div className="detail-modal__content">
              {/* Summary Tab */}
              {activeTab === 'summary' && (
                <div className="detail-modal__summary">
                  <div className="detail-modal__info-row">
                    <span>Repartidor:</span>
                    <strong>{register.user_name}</strong>
                  </div>
                  <div className="detail-modal__info-row">
                    <span>Fecha apertura:</span>
                    <strong>{new Date(register.open_time).toLocaleString('es-PE')}</strong>
                  </div>
                  {register.close_time && (
                    <div className="detail-modal__info-row">
                      <span>Fecha cierre:</span>
                      <strong>{new Date(register.close_time).toLocaleString('es-PE')}</strong>
                    </div>
                  )}

                  <div className="detail-modal__totals">
                    <div className="detail-modal__total-item">
                      <span>Pedidos</span>
                      <strong>{register.orders_count}</strong>
                    </div>
                    <div className="detail-modal__total-item detail-modal__total-item--positive">
                      <span>Ventas</span>
                      <strong>S/ {parseFloat(register.total_sales || 0).toFixed(2)}</strong>
                    </div>
                    <div className="detail-modal__total-item detail-modal__total-item--negative">
                      <span>Gastos</span>
                      <strong>S/ {parseFloat(register.total_expenses || 0).toFixed(2)}</strong>
                    </div>
                    <div className="detail-modal__total-item detail-modal__total-item--expected">
                      <span>Esperado</span>
                      <strong>S/ {parseFloat(register.total_expected || 0).toFixed(2)}</strong>
                    </div>
                    {register.total_actual !== null && (
                      <>
                        <div className="detail-modal__total-item">
                          <span>Real</span>
                          <strong>S/ {parseFloat(register.total_actual || 0).toFixed(2)}</strong>
                        </div>
                        <div className={`detail-modal__total-item ${
                          parseFloat(register.total_difference) > 0
                            ? 'detail-modal__total-item--negative'
                            : parseFloat(register.total_difference) < 0
                              ? 'detail-modal__total-item--positive'
                              : ''
                        }`}>
                          <span>Diferencia</span>
                          <strong>
                            {parseFloat(register.total_difference) > 0 ? '-' : parseFloat(register.total_difference) < 0 ? '+' : ''}
                            S/ {Math.abs(parseFloat(register.total_difference || 0)).toFixed(2)}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Balances por metodo */}
                  {register.balances && register.balances.length > 0 && (
                    <div className="detail-modal__balances">
                      <h4>Detalle por Metodo de Pago</h4>
                      <table className="detail-modal__balances-table">
                        <thead>
                          <tr>
                            <th>Metodo</th>
                            <th>Apertura</th>
                            <th>Ventas</th>
                            <th>Gastos</th>
                            <th>Esperado</th>
                            <th>Real</th>
                            <th>Dif.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {register.balances.map(b => (
                            <tr key={b.id}>
                              <td>{PAYMENT_METHOD_LABELS[b.payment_method] || b.payment_method}</td>
                              <td>S/ {parseFloat(b.opening_amount || 0).toFixed(2)}</td>
                              <td className="detail-modal__amount--positive">
                                S/ {parseFloat(b.sales_amount || 0).toFixed(2)}
                              </td>
                              <td className="detail-modal__amount--negative">
                                S/ {parseFloat(b.expenses_amount || 0).toFixed(2)}
                              </td>
                              <td>S/ {parseFloat(b.expected_amount || 0).toFixed(2)}</td>
                              <td>
                                {b.actual_amount !== null
                                  ? `S/ ${parseFloat(b.actual_amount).toFixed(2)}`
                                  : '-'
                                }
                              </td>
                              <td className={
                                b.difference === null ? '' :
                                parseFloat(b.difference) > 0.01
                                  ? 'detail-modal__amount--negative'
                                  : parseFloat(b.difference) < -0.01
                                    ? 'detail-modal__amount--positive'
                                    : ''
                              }>
                                {b.difference !== null
                                  ? `${parseFloat(b.difference) > 0.01 ? '-' : parseFloat(b.difference) < -0.01 ? '+' : ''} S/ ${Math.abs(parseFloat(b.difference)).toFixed(2)}`
                                  : '-'
                                }
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Movements Tab - mismo diseño que la caja del Repartidor + dirección del cliente */}
              {activeTab === 'movements' && (
                <div className="detail-modal__movements">
                  {/* Resumen: Saldo Inicial · Ingresos · Gastos → Saldo Esperado */}
                  <div className="detail-modal__mv-summary">
                    <div className="detail-modal__mv-stats">
                      <div className="detail-modal__mv-stat">
                        <span>Saldo Inicial</span>
                        <strong>{formatCurrency(totalOpening)}</strong>
                      </div>
                      <div className="detail-modal__mv-stat">
                        <span>Ingresos</span>
                        <strong className="detail-modal__amount--positive">+{formatCurrency(totalIncome)}</strong>
                      </div>
                      <div className="detail-modal__mv-stat">
                        <span>Gastos</span>
                        <strong className="detail-modal__amount--negative">- {formatCurrency(totalExpense)}</strong>
                      </div>
                    </div>
                    <div className="detail-modal__mv-expected">
                      <span>Saldo Esperado</span>
                      <strong className={totalExpected >= 0 ? 'detail-modal__amount--positive' : 'detail-modal__amount--negative'}>
                        {formatCurrency(totalExpected)}
                      </strong>
                    </div>
                    {totalCreditSales > 0 && (
                      <p className="detail-modal__mv-credit">
                        Ventas a crédito (no suman a caja): <strong>{formatCurrency(totalCreditSales)}</strong>
                      </p>
                    )}
                  </div>

                  {/* Filtros: Todos · Ventas · Cobros · Gastos */}
                  <div className="detail-modal__movements-filters">
                    {MOVEMENT_FILTERS.filter(f => !f.optional || movementCounts[f.key] > 0).map(f => (
                      <button
                        key={f.key}
                        type="button"
                        className={`detail-modal__filter detail-modal__filter--${f.key} ${movementFilter === f.key ? 'detail-modal__filter--active' : ''}`}
                        onClick={() => setMovementFilter(f.key)}
                      >
                        {f.label} ({movementCounts[f.key]})
                      </button>
                    ))}
                  </div>

                  {/* Lista de movimientos */}
                  <div className="detail-modal__movements-list">
                    {filteredMovements.length === 0 ? (
                      <div className="detail-modal__empty">
                        {MOVEMENT_FILTERS.find(f => f.key === movementFilter)?.empty}
                      </div>
                    ) : (
                      filteredMovements.map(mov => (
                        <div
                          key={mov.id}
                          className={`detail-modal__movement-item detail-modal__movement-item--${mov.type}`}
                        >
                          <div className="detail-modal__movement-icon">
                            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={MOVEMENT_ICONS[mov.type]} />
                            </svg>
                          </div>
                          <div className="detail-modal__movement-info">
                            <div className="detail-modal__movement-header">
                              <strong className="detail-modal__movement-title">{mov.title}</strong>
                              <span className={`detail-modal__movement-amount detail-modal__movement-amount--${mov.type}`}>
                                {mov.type === 'expense' ? '-' : '+'}{formatCurrency(mov.amount)}
                              </span>
                            </div>
                            <span className="detail-modal__movement-date">
                              {formatDate(mov.date)} {formatTime(mov.date)}
                            </span>

                            {/* Cliente y, debajo, su dirección de domicilio */}
                            {mov.customer && (
                              <div className="detail-modal__movement-customer">
                                <svg className="detail-modal__movement-customer-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                <span className="detail-modal__movement-customer-name">
                                  {mov.customer}
                                  {mov.type === 'collection' && mov.origin && (
                                    <span className="detail-modal__movement-origin">
                                      {mov.origin === 'PAGO_TOTAL' ? ' (Pago Total)' : ' (Pago Parcial)'}
                                    </span>
                                  )}
                                </span>
                              </div>
                            )}
                            {mov.address && (
                              <CustomerAddress
                                address={mov.address}
                                size="sm"
                                className="detail-modal__movement-address"
                              />
                            )}

                            {mov.detail && (
                              <span className="detail-modal__movement-subtitle">{mov.detail}</span>
                            )}
                            <div className="detail-modal__movement-meta">
                              <span className="detail-modal__movement-method">
                                {PAYMENT_METHOD_LABELS[mov.method] || mov.method}
                              </span>
                              {mov.type === 'collection' && mov.newDebt != null && (
                                <span className="detail-modal__movement-debt">
                                  Deuda restante: {formatCurrency(mov.newDebt)}
                                </span>
                              )}
                              {mov.voucher && (
                                <button
                                  type="button"
                                  className="detail-modal__movement-voucher"
                                  onClick={() => setVoucherModal({
                                    open: true,
                                    url: getUploadUrl(mov.voucher),
                                    mov
                                  })}
                                >
                                  Ver comprobante
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Observations Tab */}
              {activeTab === 'observations' && (
                <div className="detail-modal__observations">
                  {register.observations?.map(obs => (
                    <div
                      key={obs.id}
                      className={`detail-modal__observation detail-modal__observation--${obs.observation_type.toLowerCase()}`}
                    >
                      <div className="detail-modal__observation-header">
                        <span className="detail-modal__observation-type">
                          {obs.observation_type === 'OBSERVACION' ? 'Observacion' : 'Justificacion'}
                        </span>
                        <span>{obs.created_by_name}</span>
                        <span>{new Date(obs.created_at).toLocaleString('es-PE')}</span>
                      </div>
                      <p>{obs.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            {(canApprove || canObserve) && (
              <div className="detail-modal__footer">
                {showObserveForm ? (
                  <div className="detail-modal__observe-form">
                    <textarea
                      value={observationText}
                      onChange={(e) => setObservationText(e.target.value)}
                      placeholder="Escriba el motivo de la observacion..."
                      rows={3}
                    />
                    <div className="detail-modal__observe-actions">
                      <button
                        className="detail-modal__btn detail-modal__btn--cancel"
                        onClick={() => {
                          setShowObserveForm(false);
                          setObservationText('');
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        className="detail-modal__btn detail-modal__btn--observe"
                        onClick={handleObserve}
                      >
                        Enviar Observacion
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="detail-modal__actions">
                    <div className="detail-modal__approval-notes">
                      <input
                        type="text"
                        value={approvalNotes}
                        onChange={(e) => setApprovalNotes(e.target.value)}
                        placeholder="Notas de aprobacion (opcional)"
                      />
                    </div>
                    {canObserve && (
                      <button
                        className="detail-modal__btn detail-modal__btn--observe"
                        onClick={() => setShowObserveForm(true)}
                      >
                        Observar
                      </button>
                    )}
                    {canApprove && (
                      <button
                        className="detail-modal__btn detail-modal__btn--approve"
                        onClick={handleApprove}
                      >
                        Aprobar
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="detail-modal__error">Error al cargar la caja</div>
        )}
      </div>

      {/* Modal de Voucher */}
      {voucherModal.open && (
        <div className="voucher-modal-overlay" onClick={closeVoucher}>
          <div className="voucher-modal" onClick={e => e.stopPropagation()}>
            <div className="voucher-modal__header">
              <h4>{voucherModal.mov?.type === 'collection' ? 'Comprobante de Cobro' : 'Comprobante de Gasto'}</h4>
              <button
                className="voucher-modal__close"
                onClick={closeVoucher}
              >
                X
              </button>
            </div>
            <div className="voucher-modal__content">
              {voucherModal.mov?.expense && (
                <div className="voucher-modal__info">
                  <p><strong>Categoria:</strong> {voucherModal.mov.expense.category_name}</p>
                  <p><strong>Monto:</strong> S/ {parseFloat(voucherModal.mov.expense.amount).toFixed(2)}</p>
                  <p><strong>Metodo:</strong> {PAYMENT_METHOD_LABELS[voucherModal.mov.expense.payment_method] || voucherModal.mov.expense.payment_method}</p>
                  {voucherModal.mov.expense.description && (
                    <p><strong>Descripcion:</strong> {voucherModal.mov.expense.description}</p>
                  )}
                </div>
              )}
              {voucherModal.mov?.type === 'collection' && (
                <div className="voucher-modal__info">
                  <p><strong>{voucherModal.mov.title}</strong></p>
                  <p><strong>Cliente:</strong> {voucherModal.mov.customer}</p>
                  <p><strong>Monto:</strong> {formatCurrency(voucherModal.mov.amount)}</p>
                  <p><strong>Metodo:</strong> {PAYMENT_METHOD_LABELS[voucherModal.mov.method] || voucherModal.mov.method}</p>
                </div>
              )}
              <div className="voucher-modal__image-container">
                <img
                  src={voucherModal.url}
                  alt="Comprobante de gasto"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = '';
                    e.target.alt = 'Error al cargar imagen';
                    e.target.parentNode.innerHTML = '<p class="voucher-modal__error">No se pudo cargar la imagen del comprobante</p>';
                  }}
                />
              </div>
            </div>
            <div className="voucher-modal__footer">
              <a
                href={voucherModal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="voucher-modal__btn voucher-modal__btn--download"
              >
                Abrir en nueva pestana
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CashRegisterDetailModal;
