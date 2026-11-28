import { useState, useEffect } from 'react';
import { useCustomerLoanApi } from '../../hooks/useApi/useCustomerLoanApi';
import { getContainerLabel } from '../../utils/constants';
import { CustomerAddress } from '../common/CustomerIdentity';
import { UiIcon } from '../ui/UiIcon';
import {
  BackArrowIcon,
  LoanBanner,
  LoanPanel,
  PendingChip,
  PendingTotal,
  PendingReturnRow,
  ContainerSummaryRow,
  PanelEmpty
} from './LoanManagementPanels';
import './CustomerLoanAccordion.css';

// Más reciente primero (como en el diseño); copia para no alterar el orden original
const byDateDesc = (list) =>
  [...list].sort((a, b) => new Date(b.loan_date) - new Date(a.loan_date));

export const CustomerLoanAccordion = ({ onRegisterReturn, onNewLoan, refreshTrigger }) => {
  const [expandedCustomer, setExpandedCustomer] = useState(null);
  const [filters, setFilters] = useState({ search: '', debt_type: '' });
  const [customers, setCustomers] = useState([]);
  const [localError, setLocalError] = useState(null);

  const { getGroupedByCustomer, loading } = useCustomerLoanApi();

  useEffect(() => {
    loadGroupedData();
  }, [refreshTrigger]);

  const loadGroupedData = async (searchFilters = filters) => {
    setLocalError(null);
    try {
      const data = await getGroupedByCustomer(searchFilters);
      setCustomers(data || []);
    } catch (err) {
      console.error('Error al cargar datos agrupados:', err);
      setLocalError(err.message || 'Error al cargar los préstamos');
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    loadGroupedData(filters);
  };

  const handleFilterChange = (field, value) => {
    const newFilters = { ...filters, [field]: value };
    setFilters(newFilters);
    if (field === 'debt_type') {
      loadGroupedData(newFilters);
    }
  };

  const handleClearFilters = () => {
    const cleared = { search: '', debt_type: '' };
    setFilters(cleared);
    loadGroupedData(cleared);
  };

  const toggleCustomer = (customerId) => {
    setExpandedCustomer(expandedCustomer === customerId ? null : customerId);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateShort = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="loan-accordion loan-accordion--customers">
        <div className="loan-accordion__loading">
          <div className="loan-accordion__spinner"></div>
          <p>Cargando préstamos de clientes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="loan-accordion loan-accordion--customers">
      <div className="loan-accordion__header">
        <form onSubmit={handleSearch} className="loan-accordion__filters">
          <div className="loan-accordion__search-group">
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              placeholder="Buscar cliente..."
              className="loan-accordion__search-input"
            />
            <button type="submit" className="loan-accordion__search-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/>
                <path d="m21 21-4.35-4.35"/>
              </svg>
            </button>
          </div>
          <select
            value={filters.debt_type}
            onChange={(e) => handleFilterChange('debt_type', e.target.value)}
            className="loan-accordion__filter-select"
          >
            <option value="">Todos los tipos</option>
            <option value="NOS_DEBEN">Nos deben</option>
            <option value="DEBEMOS">Les debemos</option>
          </select>
          {(filters.search || filters.debt_type) && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="loan-accordion__clear-btn"
            >
              Limpiar
            </button>
          )}
        </form>
        <button onClick={onNewLoan} className="loan-accordion__new-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Nuevo Préstamo
        </button>
      </div>

      {localError && (
        <div className="loan-accordion__error">
          <span className="loan-accordion__error-icon">⚠️</span>
          <span>{localError}</span>
        </div>
      )}

      {!loading && customers.length === 0 && !localError ? (
        <div className="loan-accordion__empty">
          <div className="loan-accordion__empty-icon">📋</div>
          <p>No hay registros de préstamos de clientes</p>
        </div>
      ) : customers.length === 0 ? null : (
        <div className="loan-accordion__list">
          {customers.map(customer => {
            const isExpanded = expandedCustomer === customer.customer_id;
            const isSettled = customer.total_pending === 0;
            return (
            <div
              key={customer.customer_id}
              className={`loan-accordion__item ${isExpanded ? 'loan-accordion__item--expanded' : ''}`}
            >
              {isExpanded && (
                <LoanBanner
                  onBack={() => toggleCustomer(customer.customer_id)}
                  backLabel="Cerrar detalle del cliente"
                />
              )}

              <div
                className="loan-accordion__customer-header"
                onClick={() => toggleCustomer(customer.customer_id)}
                aria-expanded={isExpanded}
              >
                <div className="loan-accordion__customer-info">
                  <div className="loan-accordion__expand-icon">
                    {isExpanded ? (
                      <BackArrowIcon size={22} />
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 6 15 12 9 18"/>
                      </svg>
                    )}
                  </div>
                  <div className={`loan-accordion__customer-avatar ${isSettled ? 'loan-accordion__customer-avatar--settled' : ''}`}>
                    {isSettled ? '✓' : customer.customer_name?.charAt(0)?.toUpperCase() || '?'}
                  </div>
                  <div className="loan-accordion__customer-details">
                    <CustomerAddress address={customer.customer_address} size="sm" />
                    <div className="loan-accordion__customer-name-row">
                      <span className="loan-accordion__customer-name">{customer.customer_name}</span>
                      {isSettled && (
                        <span className="loan-accordion__settled-badge">Al día</span>
                      )}
                    </div>
                    <span className="loan-accordion__customer-phone">
                      <UiIcon name="phone" size={15} />
                      {customer.customer_phone || 'Sin teléfono'}
                    </span>
                  </div>
                </div>

                <div className="loan-accordion__customer-summary">
                  {customer.summary_by_type.map((item, idx) => (
                    <PendingChip
                      key={idx}
                      containerType={item.container_type}
                      debtType={item.debt_type}
                      pending={item.pending}
                    />
                  ))}
                </div>

                <div className="loan-accordion__customer-total">
                  {customer.total_pending > 0 ? (
                    <PendingTotal label="Total pendiente:" value={`${customer.total_pending} unid.`} />
                  ) : (
                    <PendingTotal label="Total préstamos:" value={customer.total_loans || 0} settled />
                  )}
                </div>

                <div className="loan-accordion__customer-actions" onClick={e => e.stopPropagation()}>
                  {customer.pending_loans && customer.pending_loans.length > 0 && (
                    <button
                      onClick={() => {
                        const enrichedLoans = customer.pending_loans.map(loan => ({
                          ...loan,
                          customer_name: customer.customer_name
                        }));
                        const containerTypes = [...new Set(enrichedLoans.map(l => l.container_type))];
                        if (containerTypes.length > 1) {
                          onRegisterReturn({ pendingLoans: enrichedLoans, customer_name: customer.customer_name, selectType: true });
                        } else {
                          onRegisterReturn(enrichedLoans[0]);
                        }
                      }}
                      className="loan-accordion__action-btn loan-accordion__action-btn--return"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="1 4 1 10 7 10"/>
                        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
                      </svg>
                      Registrar Devolución
                    </button>
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="loan-accordion__content">
                  {/* 1. Devoluciones pendientes: un registro por préstamo con su botón Devolver */}
                  <LoanPanel
                    tone="pending"
                    icon={<UiIcon name="refresh" size={26} strokeWidth={2.6} />}
                    title="Devoluciones Pendientes"
                    count={customer.pending_loans.length}
                    hint="Registra la devolución de envases prestados"
                  >
                    {customer.pending_loans.length === 0 ? (
                      <PanelEmpty>No hay préstamos pendientes</PanelEmpty>
                    ) : (
                      byDateDesc(customer.pending_loans).map(loan => (
                        <PendingReturnRow
                          key={loan.id}
                          containerType={loan.container_type}
                          debtType={loan.debt_type}
                          dateLabel={formatDateShort(loan.loan_date)}
                          prestado={loan.quantity}
                          devuelto={loan.quantity_returned}
                          pendiente={loan.quantity - loan.quantity_returned}
                          onReturn={() => onRegisterReturn({ ...loan, customer_name: customer.customer_name })}
                        />
                      ))
                    )}
                  </LoanPanel>

                  {/* 2. Resumen por tipo de envase */}
                  <LoanPanel
                    icon={<UiIcon name="calendarFilled" size={24} />}
                    title="Resumen por Tipo de Envase"
                  >
                    {customer.summary_by_type.length === 0 ? (
                      <PanelEmpty>El cliente no tiene envases pendientes de devolución</PanelEmpty>
                    ) : (
                      customer.summary_by_type.map((item, idx) => (
                        <ContainerSummaryRow
                          key={idx}
                          containerType={item.container_type}
                          debtType={item.debt_type}
                          prestado={item.total_quantity}
                          devuelto={item.total_returned}
                          pendiente={item.pending}
                        />
                      ))
                    )}
                  </LoanPanel>

                  {/* 3. Historial de movimientos (préstamos y devoluciones) */}
                  <LoanPanel
                    icon={<UiIcon name="clock" size={26} strokeWidth={2.4} />}
                    title="Historial de Movimientos"
                    hint="Todos los préstamos y devoluciones del cliente"
                    hintPosition="end"
                  >
                    <div className="lm-table-wrap">
                      <table className="lm-table">
                        <thead>
                          <tr>
                            <th>Fecha</th>
                            <th>Tipo</th>
                            <th>Tipo Envase</th>
                            <th className="lm-num">Cantidad</th>
                            <th>Tipo Deuda</th>
                            <th>Responsable</th>
                          </tr>
                        </thead>
                        <tbody>
                          {customer.history.length === 0 && (
                            <tr><td colSpan={6} className="lm-table__empty">Sin movimientos registrados</td></tr>
                          )}
                          {customer.history.map((item, idx) => {
                            const isLoan = item.movement_type === 'PRESTAMO';
                            const nosDeben = item.debt_type === 'NOS_DEBEN';
                            return (
                              <tr key={idx} className={isLoan ? 'lm-row--red' : 'lm-row--green'}>
                                <td className="lm-table__date">{formatDate(item.date)}</td>
                                <td>
                                  <span className={`lm-move ${isLoan ? 'lm-move--prestamo' : 'lm-move--devolucion'}`}>
                                    {isLoan ? 'Préstamo' : 'Devolución'}
                                  </span>
                                </td>
                                <td>{getContainerLabel(item.container_type)}</td>
                                <td className="lm-num">
                                  <span className={`lm-qty ${isLoan ? 'lm-qty--out' : 'lm-qty--in'}`}>
                                    {isLoan ? '−' : '+'}{item.quantity}
                                  </span>
                                </td>
                                <td>
                                  <span className={`lm-debt ${nosDeben ? 'lm-debt--nos-deben' : 'lm-debt--debemos'}`}>
                                    {nosDeben ? 'Nos debe' : 'Le debemos'}
                                  </span>
                                </td>
                                <td>
                                  <span className="lm-table__user">
                                    {isLoan
                                      ? (item.registered_by_name || '-')
                                      : (item.returned_by_name || '-')}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </LoanPanel>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
