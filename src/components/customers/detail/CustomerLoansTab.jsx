import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { customerService } from '../../../services/customerService';
import { useCustomerLoanApi } from '../../../hooks/useApi/useCustomerLoanApi';
import { formatDate } from '../../../utils/customerProfile';
import { getContainerLabel } from '../../../utils/constants';
import { UiIcon } from '../../ui/UiIcon';
import { UiModal } from '../../ui/UiModal';
import { CustomerLoanReturnForm } from '../../customerLoans/CustomerLoanReturnForm';
import {
  LoanBanner,
  LoanPanel,
  PendingChip,
  PendingTotal,
  PendingReturnRow,
  ContainerSummaryRow,
  PanelEmpty
} from '../../customerLoans/LoanManagementPanels';
// Estilos del formulario de devolución (.return-form), el mismo de Inventario
import '../../../styles/components/inventory.css';

const LOAN_STATUS = {
  1: { label: 'Pendiente', tone: 'pending', row: 'red' },
  2: { label: 'Devolución parcial', tone: 'partial', row: 'amber' },
  3: { label: 'Devuelto', tone: 'returned', row: 'green' }
};

const CONTAINER_ORDER = { BALON_GAS: 0, BIDON_AGUA: 1 };
const DEBT_ORDER = { NOS_DEBEN: 0, DEBEMOS: 1 };

const toInt = (value) => parseInt(value, 10) || 0;

/** Agrupa por tipo de envase + tipo de deuda (solo para mostrar). */
const groupByType = (loans, pick) => {
  const groups = new Map();
  loans.forEach((loan) => {
    const key = `${loan.container_type}|${loan.debt_type}`;
    if (!groups.has(key)) {
      groups.set(key, { container_type: loan.container_type, debt_type: loan.debt_type, prestado: 0, devuelto: 0, pendiente: 0 });
    }
    pick(groups.get(key), loan);
  });
  return [...groups.values()].sort((a, b) =>
    ((CONTAINER_ORDER[a.container_type] ?? 9) - (CONTAINER_ORDER[b.container_type] ?? 9)) ||
    ((DEBT_ORDER[a.debt_type] ?? 9) - (DEBT_ORDER[b.debt_type] ?? 9))
  );
};

/**
 * Pestaña "Préstamos de envases" de la vista 360 (diseño de 3.png):
 * resumen de lo pendiente, devoluciones pendientes con su botón Devolver,
 * resumen por tipo de envase e historial completo de préstamos.
 */
export const CustomerLoansTab = ({ customerId, customerName }) => {
  const [loans, setLoans] = useState(null);
  const [error, setError] = useState(null);
  const [returnLoan, setReturnLoan] = useState(null);
  const [saving, setSaving] = useState(false);
  const { registerReturn } = useCustomerLoanApi();

  const loadLoans = useCallback(() => {
    customerService.getLoans(customerId)
      .then((response) => setLoans(response.data || []))
      .catch((err) => setError(err.message || 'No se pudo cargar los préstamos'));
  }, [customerId]);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  const view = useMemo(() => {
    if (!loans) return null;
    const notReturned = loans.filter((l) => l.status !== 3);
    return {
      pending: notReturned.reduce((sum, l) => sum + toInt(l.pending), 0),
      // Préstamos vigentes (pendiente o devolución parcial), como en Inventario
      openLoans: loans.filter((l) => l.status === 1 || l.status === 2),
      chips: groupByType(notReturned, (g, l) => { g.pendiente += toInt(l.pending); })
        .filter((g) => g.pendiente > 0),
      summary: groupByType(loans.filter((l) => l.status !== 0), (g, l) => {
        g.prestado += toInt(l.quantity);
        g.devuelto += toInt(l.quantity_returned);
        g.pendiente += toInt(l.pending);
      })
    };
  }, [loans]);

  // Mismo flujo que Inventario → Préstamos Clientes
  const handleReturnSubmit = async (loanId, cantidad, returnedBy, warehouseId) => {
    setSaving(true);
    try {
      await registerReturn(loanId, cantidad, returnedBy, warehouseId);
      setReturnLoan(null);
      loadLoans();
    } catch (err) {
      console.error('Error al registrar devolucion:', err);
      alert('Error al registrar la devolucion: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <div className="cp-alert cp-alert--danger">⚠️ {error}</div>;
  if (!loans) return <div className="cp-loading"><span className="cp-spinner" /> Cargando préstamos...</div>;

  const { pending, openLoans, chips, summary } = view;

  return (
    <div className="lm-stack">
      <LoanBanner />

      {/* Resumen rápido: pendiente por tipo y total */}
      <div className="lm-overview">
        <div className="lm-overview__lead">
          <span className="lm-overview__icon"><UiIcon name="cylinder" size={28} strokeWidth={2.1} /></span>
          <div className="lm-overview__text">
            <p className="lm-overview__title">Envases del cliente</p>
            <span className="lm-overview__sub">
              {loans.length} préstamo{loans.length !== 1 ? 's' : ''} registrado{loans.length !== 1 ? 's' : ''}
              {' · '}
              {openLoans.length} con devolución pendiente
            </span>
          </div>
        </div>
        <div className="lm-overview__chips">
          {chips.length > 0 ? (
            chips.map((chip) => (
              <PendingChip
                key={`${chip.container_type}-${chip.debt_type}`}
                containerType={chip.container_type}
                debtType={chip.debt_type}
                pending={chip.pendiente}
              />
            ))
          ) : (
            <span className="lm-ok-pill"><UiIcon name="checkCircle" size={16} /> Sin envases pendientes</span>
          )}
        </div>
        <PendingTotal label="Total pendiente:" value={`${pending} unid.`} settled={pending === 0} />
      </div>

      {/* 1. Devoluciones pendientes */}
      <LoanPanel
        tone="pending"
        icon={<UiIcon name="refresh" size={26} strokeWidth={2.6} />}
        title="Devoluciones Pendientes"
        count={openLoans.length}
        hint="Registra la devolución de envases prestados"
      >
        {openLoans.length === 0 ? (
          <PanelEmpty>Este cliente no tiene envases pendientes de devolución.</PanelEmpty>
        ) : (
          openLoans.map((loan) => {
            const status = LOAN_STATUS[loan.status];
            return (
              <PendingReturnRow
                key={loan.id}
                containerType={loan.container_type}
                debtType={loan.debt_type}
                dateLabel={formatDate(loan.loan_date)}
                prestado={loan.quantity}
                devuelto={loan.quantity_returned}
                pendiente={loan.pending}
                onReturn={() => setReturnLoan({ ...loan, customer_name: customerName })}
                extra={(
                  <>
                    {status && <span className={`lm-status lm-status--${status.tone}`}>{status.label}</span>}
                    {loan.order_id ? (
                      <Link to={`/orders/${loan.order_id}`} className="lm-link">🧾 {loan.order_number}</Link>
                    ) : (
                      <span className="lm-extra-item">Préstamo manual</span>
                    )}
                    {loan.product_name && <span className="lm-extra-item">{loan.product_name}</span>}
                    {loan.warehouse_name && (
                      <span className="lm-extra-item"><UiIcon name="warehouse" size={13} /> {loan.warehouse_name}</span>
                    )}
                  </>
                )}
              />
            );
          })
        )}
      </LoanPanel>

      {/* 2. Resumen por tipo de envase (todo el historial del cliente) */}
      <LoanPanel
        icon={<UiIcon name="calendarFilled" size={24} />}
        title="Resumen por Tipo de Envase"
        hint="Acumulado del cliente"
        hintPosition="end"
      >
        {summary.length === 0 ? (
          <PanelEmpty>Sin préstamos de envases registrados.</PanelEmpty>
        ) : (
          summary.map((item) => (
            <ContainerSummaryRow
              key={`${item.container_type}-${item.debt_type}`}
              containerType={item.container_type}
              debtType={item.debt_type}
              prestado={item.prestado}
              devuelto={item.devuelto}
              pendiente={item.pendiente}
            />
          ))
        )}
      </LoanPanel>

      {/* 3. Historial de préstamos */}
      <LoanPanel
        icon={<UiIcon name="clock" size={26} strokeWidth={2.4} />}
        title="Historial de Préstamos"
        hint="Todos los préstamos de envases del cliente"
        hintPosition="end"
      >
        <div className="lm-table-wrap">
          <table className="lm-table lm-table--wide">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Envase</th>
                <th>Pedido / Almacén</th>
                <th className="lm-num">Prestados</th>
                <th className="lm-num">Devueltos</th>
                <th className="lm-num">Pendientes</th>
                <th>Estado</th>
                <th>Registrado por</th>
              </tr>
            </thead>
            <tbody>
              {loans.length === 0 && (
                <tr><td colSpan={8} className="lm-table__empty">Este cliente no tiene préstamos de envases.</td></tr>
              )}
              {loans.map((loan) => {
                const status = LOAN_STATUS[loan.status];
                return (
                  <tr key={loan.id} className={`lm-row--${status ? status.row : 'neutral'}`}>
                    <td className="lm-table__date">
                      {formatDate(loan.loan_date)}
                      {loan.return_date && <span className="lm-table__sub">Devuelto {formatDate(loan.return_date)}</span>}
                    </td>
                    <td>
                      <strong className="lm-table__strong">{getContainerLabel(loan.container_type)}</strong>
                      {loan.product_name && <span className="lm-table__sub">{loan.product_name}</span>}
                    </td>
                    <td>
                      {loan.order_id
                        ? <Link to={`/orders/${loan.order_id}`} className="lm-link">🧾 {loan.order_number}</Link>
                        : <span className="lm-table__muted">Manual</span>}
                      {loan.warehouse_name && (
                        <span className="lm-table__sub lm-table__sub--icon"><UiIcon name="warehouse" size={12} /> {loan.warehouse_name}</span>
                      )}
                    </td>
                    <td className="lm-num"><span className="lm-qty">{loan.quantity}</span></td>
                    <td className="lm-num"><span className="lm-qty lm-qty--in">{loan.quantity_returned}</span></td>
                    <td className="lm-num"><span className={`lm-qty ${toInt(loan.pending) > 0 ? 'lm-qty--pending' : ''}`}>{loan.pending}</span></td>
                    <td>
                      <span className={`lm-status lm-status--${status ? status.tone : 'neutral'}`}>{status ? status.label : '—'}</span>
                    </td>
                    <td><span className="lm-table__user">{loan.registered_by_name || '—'}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </LoanPanel>

      <UiModal
        open={Boolean(returnLoan)}
        onClose={() => setReturnLoan(null)}
        title="Registrar Devolución"
        subtitle={customerName}
        icon="refresh"
        busy={saving}
      >
        {returnLoan && (
          <CustomerLoanReturnForm
            loan={returnLoan}
            onSubmit={handleReturnSubmit}
            onCancel={() => setReturnLoan(null)}
          />
        )}
      </UiModal>
    </div>
  );
};
